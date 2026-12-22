(function(Ashfall){
  'use strict'

  const {commandControls,weaponDefinitions}=Ashfall
  const index=n=>Number.isSafeInteger(n)&&n>=0
  const positive=n=>Number.isSafeInteger(n)&&n>0
  const identifier=(table,id)=>typeof id==='string'&&Object.hasOwn(table,id)
  const button=c=>typeof c.pressed==='boolean'
  const action=()=>true
  // Only scalar fields from a known command can enter a future tick.
  const schema={
    control:['control pressed',c=>button(c)&&identifier(commandControls,c.control)],
    cursor:['x y',c=>Number.isFinite(c.x)&&Number.isFinite(c.y)],
    trigger:['pressed',button],aim:['pressed',button],reload:['pressed',button],throw:['pressed',button],
    interact:['actionId targetId pressed',c=>{
      if(c.actionId==='revive'||c.actionId==='harvest'){
        return button(c)&&(positive(c.targetId)||!c.pressed&&c.targetId===undefined)
      }
      return (c.actionId==='openCrate'||c.actionId==='searchBody')&&positive(c.targetId)&&
        (c.pressed===undefined||c.pressed===true)
    }],
    closeCrate:['targetId',c=>positive(c.targetId)],
    transferCrate:['targetId side slot itemId targetSlot targetItemId sameSide',c=>positive(c.targetId)&&
      (c.side==='pack'||c.side==='crate'||c.side==='body')&&
      index(c.slot)&&Ashfall.isPackItem(c.itemId)&&
      (c.sameSide===undefined||c.sameSide===true&&index(c.targetSlot))&&
      (c.targetItemId===undefined||index(c.targetSlot)&&Ashfall.isPackItem(c.targetItemId))&&
      (c.targetSlot===undefined||index(c.targetSlot))],
    sortPack:['byPrice',c=>typeof c.byPrice==='boolean'],
    swapSlots:['from to',c=>index(c.from)&&index(c.to)],
    selectWeapon:['weaponId',c=>identifier(weaponDefinitions,c.weaponId)],
    changeFireMode:['',action],previousOrCancelThrow:['',action],toggleLamp:['',action],
    toggleThrowable:['',action],heal:['',action],eat:['',action]
  }
  // Field order is part of the COOP wire version. Keep one schema for both directions.
  const actionFields=Object.create(null)
  for(const [type,entry] of Object.entries(schema)){
    actionFields[type]=Object.freeze(entry[0].split(' ').filter(Boolean))
    entry[0]=new Set(['mapId','actorId','tick','sequence','type',...actionFields[type]])
  }

  function validCommand(command){
    if(!identifier(schema,command.type))return false
    const [fields,valid]=schema[command.type]
    for(const key in command)if(!Object.hasOwn(command,key)||!fields.has(key))return false
    return positive(command.sequence)&&positive(command.tick)&&valid(command)
  }

  function channel(command){
    if(command.type==='control')return command.control
    if(command.type==='interact')return command.actionId==='harvest'||command.actionId==='revive'?command.actionId:'inventory'
    switch(command.type){
      case 'closeCrate':case 'transferCrate':case 'sortPack':case 'swapSlots':return 'inventory'
      case 'selectWeapon':case 'previousOrCancelThrow':return 'weapon'
      default:return command.type
    }
  }

  const lateTicks=15,leadTicks=60,maxPending=256,historySize=512
  // Stable wire indexes. New weapons and modes need explicit coverage.
  const triggerPairs=Object.freeze([
    ['pistol','single'],['pistol','burst'],['mp5','burst'],['m4a1','full'],['mp5','full'],['mosin','single']
  ].map(Object.freeze))
  function pairIndex(id,mode){
    return triggerPairs.findIndex(pair=>pair[0]===id&&pair[1]===mode)
  }
  // Keep capacity for releasing held controls even during an input burst.
  const releaseReserve=16

  function createCoreCommandQueue(game,modules){
    const sources=new Map()
    const batches=new Map()
    let dispatching=null

    function current(source){
      return source&&sources.get(source.actor.id)===source&&game.world===source.world&&
        game.world.players[source.actor.id]===source.actor&&!source.actor.expeditionResult&&
        (source.actor.hp>0||source.actor.downed)&&game.mission.active&&!game.mission.loading&&game.world.status==='active'
    }

    // The authority retains this handle. A packet cannot grant itself control by naming an actor.
    function bind(actorId){
      if(!positive(actorId))return null
      const actor=game.world.players[actorId]
      if(!actor||sources.has(actorId)||actor.expeditionResult||
         !(actor.hp>0||actor.downed)||!game.mission.active||game.mission.loading||game.world.status!=='active')return null
      const handle=Object.freeze({mapId:game.world.id,actorId})
      sources.set(actorId,{actor,handle,world:game.world,pending:0,highest:0,
        seen:new Float64Array(historySize),applied:Object.create(null)})
      return handle
    }

    function remove(actorId){
      const source=sources.get(actorId)
      if(!source)return false
      cancelPending(source.handle)
      return sources.delete(actorId)
    }

    function cancelPending(handle){
      const source=sources.get(handle?.actorId)
      if(!source||source.handle!==handle)return false
      if(source.pending)for(const [tick,batch] of batches){
        const kept=batch.filter(entry=>entry.source!==source)
        if(kept.length)batches.set(tick,kept)
        else batches.delete(tick)
      }
      source.pending=0
      return true
    }

    function unbind(handle){
      const source=sources.get(handle?.actorId)
      if(!source||source.handle!==handle)return false
      remove(handle.actorId)
      modules.coreCommands.resetInput(source.actor)
      modules.systemsInventory.closeCrate(source.actor)
      return true
    }

    function submit(handle,input,readView,click){
      const source=sources.get(handle?.actorId)
      if(!current(source)||source.handle!==handle||!input||typeof input!=='object'||Array.isArray(input))return false
      const command={...input}
      if(command.actorId!==handle.actorId||command.mapId!==handle.mapId||!validCommand(command))return false
      const {tick,sequence}=command
      const next=game.world.tick+1
      const release=command.pressed===false
      if(tick>game.world.tick+leadTicks||next-tick>lateTicks&&!release)return false
      const key=channel(command)
      const slot=sequence%historySize
      if(sequence<=source.highest-historySize||source.seen[slot]===sequence||
         sequence<=(source.applied[key]??0)||source.pending>=maxPending+(release?releaseReserve:0))return false

      // Network input stays flat. Only the authority can attach a historical view.
      const due=Math.max(next,tick)
      // Reserve the validated release first. A press goes through the normal
      // pending limit, replay window and age check, never the release reserve.
      if(click&&key==='trigger'&&release&&click.tick<=tick&&click.sequence<sequence&&
         source.actor.weaponId===click.weaponId&&source.actor.weapon?.mode===click.mode&&
         pairIndex(click.weaponId,click.mode)>=0){
        const press={...command,pressed:true,tick:click.tick,sequence:click.sequence}
        const {weaponId,mode,x,y}=click
        submit(handle,press,due=>({...readView?.(due),click:{weaponId,mode,x,y}}))
      }
      const view=command.type==='trigger'&&command.pressed?readView?.(due):undefined
      if(!source.actor.menuOpen)schedule(source,key,command,due,view)
      source.highest=Math.max(source.highest,sequence)
      source.seen[slot]=sequence
      return true
    }

    function schedule(source,key,command,due,view){
      let batch=batches.get(due)
      if(!batch)batches.set(due,batch=[])
      command.tick=due
      batch.push({source,key,command,view})
      source.pending++
    }

    function received(source){
      return Array.from(source.seen).filter(n=>n>0&&n>source.highest-historySize).sort((a,b)=>a-b)
    }

    function acknowledgement(handle,withChannels=false){
      const source=sources.get(handle?.actorId)
      if(!current(source)||source.handle!==handle||modules.coreSimulation.stepping)return null
      const pending=[]
      for(const batch of batches.values())for(const entry of batch){
        if(entry.source===source)pending.push(entry.command.sequence)
      }
      const ack={...handle,tick:game.world.tick,highest:source.highest,received:received(source),pending}
      if(withChannels)ack.applied={...source.applied}
      return ack
    }

    function snapshot(){
      return {
        sources:Array.from(sources.values(),s=>({actorId:s.actor.id,highest:s.highest,received:received(s),applied:{...s.applied}})),
        commands:Array.from(batches.values()).flatMap(batch=>batch.map(({command,view})=>view?{...command,view:structuredClone(view)}:{...command}))
      }
    }

    // Only hydrate a fresh authority. Handles never cross the serialization boundary.
    function restore(state){
      if(sources.size||batches.size)throw new Error('Queue already bound')
      const handles=new Map(),pending=new Map()
      for(const {actorId,highest,received,applied} of state.sources){
        const handle=bind(actorId)
        if(!handle||!index(highest)||(received.at(-1)??0)!==highest)throw new Error('Invalid command source')
        handles.set(actorId,handle)
        pending.set(actorId,new Set())
        const source=sources.get(actorId)
        source.highest=highest
        for(const n of received){
          if(!positive(n)||n<=highest-historySize||n>highest||source.seen[n%historySize])throw new Error('Invalid command history')
          source.seen[n%historySize]=n
        }
        for(const [key,n] of Object.entries(applied)){
          if(!positive(n)||n>highest)throw new Error('Invalid command sequence')
          source.applied[key]=n
        }
      }
      for(const {view:savedView,...command} of state.commands){
        let view=savedView
        const {actorId,mapId,tick,sequence}=command
        const source=sources.get(actorId)
        if(view!==undefined){
          if(command.type!=='trigger'||!command.pressed||!view||typeof view!=='object')throw new Error('Invalid shot view')
          // Pending simulation snapshots from v10/v11 used a pistol-only marker.
          if(view.pistol===true||Array.isArray(view.pistol)&&view.pistol.length===2&&view.pistol.every(Number.isFinite)){
            view={click:{weaponId:'pistol',mode:'single',x:view.pistol[0],y:view.pistol[1]}}
          }
          if(view.click){
            const {weaponId,mode,x,y}=view.click
            if(pairIndex(weaponId,mode)<0||!((x===undefined&&y===undefined)||(Number.isFinite(x)&&Number.isFinite(y))))
              throw new Error('Invalid click')
          }
          if((!view.click||view.world!==undefined||view.time!==undefined)&&(!Number.isFinite(view.time)||
            !['obstacles','crates','craters','exitDecor','enemies'].every(key=>Array.isArray(view.world?.[key]))))
            throw new Error('Invalid shot view')
        }
        if(!source||mapId!==game.world.id||!validCommand(command)||tick<=game.world.tick||tick>game.world.tick+leadTicks||
           source.pending>=maxPending+releaseReserve||sequence>source.highest||pending.get(actorId).has(sequence)||
           sequence>source.highest-historySize&&source.seen[sequence%historySize]!==sequence)throw new Error('Invalid pending command')
        pending.get(actorId).add(sequence)
        schedule(source,channel(command),command,tick,view)
      }
      return handles
    }

    function drain(){
      const tick=game.world.tick
      const batch=batches.get(tick)
      if(!batch)return
      batches.delete(tick)
      // Arrival order breaks contention between players, never actor ID.
      for(const {source,key,command,view} of batch){
        source.pending--
        if(!current(source)||command.sequence<=(source.applied[key]??0))continue
        source.applied[key]=command.sequence
        if(view?.click&&(source.actor.weaponId!==view.click.weaponId||source.actor.weapon?.mode!==view.click.mode||
           source.actor.weapon.reload||source.actor.weapon.drawTime>0||
           ['weapon','changeFireMode','reload'].some(k=>source.applied[k]>command.sequence)))continue
        dispatching=command
        try{
          if(modules.coreCommands.applyFrameCommand(command)&&key==='trigger'&&command.pressed){
            // Multiple edges in one tick latch one press. Associate feedback
            // with its first edge while preserving the existing aim sample.
            if(source.triggerTick!==tick){
              source.triggerSequence=command.sequence
              source.triggerView=view
            }else if(!view?.click&&!source.triggerView?.click)source.triggerView=view
            source.triggerTick=tick
          }
        }
        finally{dispatching=null}
      }
    }

    // A release can follow the press in this same batch. The channel's latest
    // acknowledgement then names the release, not the click that fired.
    function triggerSequence(actor){
      const source=sources.get(actor.id)
      if(source?.actor===actor&&source.triggerTick===game.world.tick)return source.triggerSequence
    }

    function takeTriggerView(actor){
      const source=sources.get(actor.id)
      if(!source||source.actor!==actor||source.triggerTick!==game.world.tick)return
      const view=source.triggerView
      source.triggerView=undefined
      return view
    }

    function clear(){
      sources.clear()
      batches.clear()
    }

    modules.coreEvents.on('playerExtracted',e=>remove(e.actorId))
    modules.coreEvents.on('actorDied',e=>{if(e.kind==='player')remove(e.actorId)})

    function accepts(command){
      if(sources.size)return dispatching===command
      // Trusted local frames may omit the network envelope and discover a target in the simulation.
      if(!identifier(schema,command.type))return false
      if(command.type==='control')return identifier(commandControls,command.control)
      if(command.type==='interact')return ['harvest','revive','openCrate','searchBody'].includes(command.actionId)
      return true
    }
    return {cancelPending,acknowledgement,snapshot,restore,takeTriggerView,triggerSequence,bind,unbind,submit,drain,remove,clear,accepts,get active(){return sources.size>0}}
  }

  Object.assign(Ashfall,{createCoreCommandQueue,commandProtocol:Object.freeze({
    channel,validCommand,triggerPairs,pairIndex,lateTicks,leadTicks,historySize,maxPending,releaseReserve,actionFields:Object.freeze(actionFields)
  })})
})(window.Ashfall)
