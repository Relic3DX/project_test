(function(Ashfall){
  'use strict'

  // Transport endpoints exchange strings only. Peer identity belongs to the
  // authenticated endpoint, never to a field chosen by a remote player.
  const version=13
  const heartbeatTicks=6,silentTicks=30
  const protocol=Ashfall.commandProtocol
  const validId=n=>Number.isSafeInteger(n)&&n>0
  function frame(value){
    const json=JSON.stringify(value)
    return Ashfall.stateChecksum(json)+'|'+json
  }

  function encode(ticket,body){
    return frame({...ticket,...body})
  }

  function commandRow(command){
    const row=[command.type,command.tick,command.sequence]
    const fields=protocol.actionFields[command.type]
    for(let i=0;i<fields.length;i++){
      const value=command[fields[i]]
      if(value!==undefined)row[3+i]=value
    }
    return row
  }

  // No batching or dependencies on earlier messages. A shot may carry a
  // second row with the original sequence of its unconfirmed cursor.
  function repeatableRelease(c){
    return c.pressed===false&&(c.type==='trigger'||c.type==='aim'||c.type==='control'||
      c.type==='interact'&&(c.actionId==='harvest'||c.actionId==='revive'))
  }

  function encodeInput(ticket,revision,command,cursor,view,click,releases){
    const row=[version,ticket.session,ticket.epoch,ticket.actorId,ticket.mapId,revision,command?commandRow(command):0]
    if(cursor)row[7]=commandRow(cursor)
    if(click)row[7]=click
    if(view)row[8]=view
    if(releases)row[9]=releases
    return frame(row)
  }

  function readCommand(ticket,row){
    if(!Array.isArray(row)||typeof row[0]!=='string')return
    const fields=protocol.actionFields[row[0]]
    if(!fields||row.length<3||row.length>3+fields.length)return
    const command={type:row[0],tick:row[1],sequence:row[2],actorId:ticket.actorId,mapId:ticket.mapId}
    for(let i=3;i<row.length;i++)if(row[i]!==null)command[fields[i-3]]=row[i]
    return command
  }

  function validView(view){
    return Number.isSafeInteger(view?.from)&&Number.isSafeInteger(view.to)&&Number.isFinite(view.tick)&&
      view.from<=view.tick&&view.tick<=view.to&&view.to-view.from<=12
  }

  function readInput(ticket,row){
    const [v,session,epoch,actorId,mapId,inputRevision,action,aim,view,releases]=row
    if(row.length<7||row.length>10||v!==version||session!==ticket.session||epoch!==ticket.epoch||
       actorId!==ticket.actorId||mapId!==ticket.mapId)return
    if(action===0){
      if(row.length===7)return {type:'heartbeat',inputRevision}
      if(row.length!==10||aim!==null||view!==null||!Array.isArray(releases)||!releases.length||releases.length>10)return
      return {type:'heartbeat',inputRevision,releases}
    }
    const command=readCommand(ticket,action)
    if(!command)return
    // On release the optional field identifies the original press and mode.
    // A bad copy must never swallow a valid button-up.
    if(command.type==='trigger'&&command.pressed===false){
      let click
      if((row.length===8||row.length===9)&&Array.isArray(aim)&&(aim.length===3||aim.length===5)&&
         validId(aim[0])&&aim[0]<=command.tick&&validId(aim[1])&&aim[1]<command.sequence&&
         command.sequence-aim[1]<protocol.historySize&&Number.isInteger(aim[2])&&
         aim[2]>=0&&aim[2]<protocol.triggerPairs.length&&aim.every(Number.isFinite)){
        const [weaponId,mode]=protocol.triggerPairs[aim[2]]
        if(weaponId==='mosin'?row.length!==9||!validView(view):row.length!==8)
          return {type:'input',inputRevision,command}
        click={tick:aim[0],sequence:aim[1],weaponId,mode,x:aim[3],y:aim[4]}
      }
      return {type:'input',inputRevision,command,click,view:click&&view}
    }
    const cursor=aim==null?undefined:readCommand(ticket,aim)
    if(aim!=null&&(!cursor||cursor.type!=='cursor'||!protocol.validCommand(cursor)))return
    return {type:'input',inputRevision,command,cursor,view,releases}
  }

  function decode(ticket,wire,limit){
    if(typeof wire!=='string'||wire.length>limit)return
    const split=wire.indexOf('|')
    if(split<1||split>10)return
    const json=wire.slice(split+1)
    if(String(Ashfall.stateChecksum(json))!==wire.slice(0,split))return
    let value
    try{value=JSON.parse(json)}catch{return}
    if(Array.isArray(value))return readInput(ticket,value)
    if(value?.type==='input'||value?.type==='heartbeat')return
    if(value&&value.version===version&&value.session===ticket.session&&value.epoch===ticket.epoch&&
       value.actorId===ticket.actorId&&value.mapId===ticket.mapId)return value
  }

  // Inclusive pairs, preserving holes in acknowledgements.
  function ranges(ids){
    const pairs=[]
    for(const id of ids){
      if(pairs.length&&pairs[pairs.length-1]===id-1)pairs[pairs.length-1]=id
      else pairs.push(id,id)
    }
    return pairs
  }

  function contains(pairs,id){
    for(let i=0;i<pairs.length;i+=2)if(id>=pairs[i]&&id<=pairs[i+1])return true
    return false
  }

  // Cache only data whose complete replacement fits in one update. Never
  // depend on a chain of deltas or the delivery of the preceding tick.
  function sceneData(w){
    return {
      map:{seed:w.seed,region:w.region,definitionId:w.definitionId,generatorVersion:w.generatorVersion,exit:w.exit,exitRadius:w.exitRadius},
      obstacleRanges:ranges(w.obstacles.map(o=>o.id)),remains:w.remains.map(o=>o.id),
      crates:w.crates.map(o=>[o.id,o.x,o.y,o.lootState])
    }
  }

  // Every row is independent of previous publications. Null in the optional
  // tail represents a property omitted by the original JSON object.
  const playerFields=['id','x','y','hp','weaponId','lamp','progress','extraction','extracted',
    'container','harvesting','bleeding','reviving','reviveTime']
  function playerRow(p){
    const row=[p.id,p.x,p.y,p.hp,p.weaponId,!!p.lamp,p.harvesting.progress,p.extractionProgress,!!p.expeditionResult]
    if(p.lootTarget)row[9]=p.lootTarget.id
    if(p.harvesting.reserved)row[10]=p.harvesting.reserved.id
    if(p.downed)row[11]=p.downed.remaining
    if(p.reviving){
      row[12]=p.reviving.target.id
      row[13]=p.reviving.elapsed
    }
    return row
  }

  function readPlayer(row){
    if(!Array.isArray(row)||row.length<9||row.length>playerFields.length||!validId(row[0]))return
    const player={}
    for(let i=0;i<row.length;i++)if(i<9||row[i]!==null)player[playerFields[i]]=row[i]
    return player
  }

  function publicState(game){
    const w=game.world,c=game.combat
    return {
      tick:w.tick,status:w.status,time:game.mission.time,day:game.save.world.day,minutes:game.save.world.minutes,
      players:Object.values(w.players).map(playerRow),
      enemies:w.enemies.map(e=>[e.id,e.x,e.y,e.hp,e.targetId,e.missing,e.attackUntil]),
      shots:c.shots.map(s=>[s.shooterId,s.x,s.y,s.dx,s.dy]),
      fires:c.fires.map(f=>[f.id,f.x,f.y,f.born,f.life]),bodies:c.fallenEnemies.map(b=>[b.id,b.x,b.y]),
      throwables:c.throwables,blasts:c.blasts
    }
  }

  // Canvas pixels, before optical magnification. Allow for camera travel,
  // moving targets and sprite edges. Drop a track farther out than it enters.
  const enemyMargin=224,exitMargin=32
  function nearbyEnemies(peer,world,rows){
    const actor=peer.actor,{cx,cy}=Ashfall.cameraForActor(actor)
    const x=Math.round(Ashfall.ix(actor)),y=Math.round(Ashfall.iy(actor))
    const shifted=cx!==x||cy!==y
    const next=new Set(),selected=[]
    for(let i=0;i<world.enemies.length;i++){
      const enemy=world.enemies[i],u=Ashfall.ix(enemy),v=Ashfall.iy(enemy)
      const margin=enemyMargin+(peer.tracked.has(enemy.id)?exitMargin:0)
      const width=Ashfall.centerX+margin,height=Ashfall.centerY+margin
      // Keep the normal camera ready for an instantaneous scope release.
      if(Math.abs(u-x)<=width&&Math.abs(v-y)<=height||
         shifted&&Math.abs(u-cx)<=width&&Math.abs(v-cy)<=height){
        next.add(enemy.id)
        selected.push(rows[i])
      }
    }
    peer.tracked=next
    return selected
  }

  // Numbers count empty slots. Keep unique records and any extra metadata intact.
  function slotRow(slots){
    const row=[]
    for(const entry of slots){
      if(entry===null){
        const last=row.length-1
        if(typeof row[last]==='number'&&row[last]<64)row[last]++
        else row.push(1)
      }else if(typeof entry==='object'&&entry.itemId&&entry.quantity>1&&Object.keys(entry).length===2){
        row.push([entry.itemId,entry.quantity])
      }else row.push(entry)
    }
    return row
  }

  function readSlots(row){
    if(!Array.isArray(row))return
    const slots=[]
    for(const entry of row){
      if(typeof entry==='number'){
        if(!validId(entry)||entry>64)return
        for(let i=0;i<entry;i++)slots.push(null)
      }else if(Array.isArray(entry)){
        if(entry.length!==2||typeof entry[0]!=='string'||!validId(entry[1])||entry[1]<2)return
        slots.push(Ashfall.stackEntry(entry[0],entry[1]))
      }else if(typeof entry==='string'||entry&&typeof entry==='object')slots.push(entry)
      else return
    }
    return slots
  }

  function personal(p){
    const target=p.lootTarget
    return {movement:{keys:p.input.keys,aiming:p.input.mouse.aiming,tired:!!p.tired},pack:slotRow(p.slots),medicine:p.med,meal:p.meal,energy:p.energy,food:p.food,
      weapon:p.weapon&&{ammo:p.weapon.ammo,mode:p.weapon.mode,reload:p.weapon.reload},
      container:target&&{id:target.id,slots:slotRow(target.slots??target.inventory.slots),medicine:target.med,meal:target.meal},
      result:p.expeditionResult}
  }

  // A client names two published times and the displayed instant between
  // them. Geometry, enemy poses and the result always come from the host.
  const historyTicks=15 // 250 ms, including interpolation, independent of input admission.
  function captureCover(w){
    const geometry=({kind,x,y,r})=>({kind,x,y,r})
    return {obstacles:w.obstacles.map(geometry),crates:w.crates.map(geometry),
      exitDecor:w.exitDecor.map(geometry),craters:w.craters.map(({x,y})=>({x,y}))}
  }

  function capturePoses(game,cover){
    const enemies=game.world.enemies.map(e=>({
      id:e.id,kind:e.kind,x:e.x,y:e.y,hp:e.hp,phase:e.phase,traits:e.traits,
      face:e.face,turn:e.turn,stride:e.stride,walking:e.walking,hit:e.hit,
      missing:e.missing,attackUntil:e.attackUntil
    }))
    return {tick:game.world.tick,time:game.mission.time,enemies,cover}
  }

  function resolveView(frames,view,due){
    const {from,to,tick}=view
    // Weapons fire before AI moves. The latest completed enemy pose is due - 1.
    if(!validView(view)||due-1-tick>historyTicks+1e-7||tick>due-1)return
    const a=frames.get(from),b=frames.get(to)
    if(!a||!b)return
    if(tick===to)return {world:{...b.cover,enemies:b.enemies},time:b.time}
    const t=(tick-from)/(to-from)
    const world={...a.cover}
    world.enemies=b.enemies.map(end=>{
      const start=a.enemies.find(e=>e.id===end.id)
      if(!start)return end
      const position=Ashfall.blendPosition(from,to,t,start.x,start.y,end.x,end.y)
      return {...(t<.5?start:end),...position}
    })
    return {world,time:a.time+(b.time-a.time)*t}
  }

  function createCoreCoop(game,modules){
    let started=false
    function host(session,participantIds){
      const world=game.world,queue=modules.coreCommandQueue
      // Bodies and extracted actors can remain in the world without occupying a place.
      const roster=new Map(),usedProfiles=new WeakSet(),participants=new Set()
      function checkIdentity(id){
        if(id===undefined&&participantIds===undefined)return
        if(typeof id!=='string'||!id.trim()||id.length>128||participants.has(id))
          throw new Error('Invalid participant identity')
      }
      for(const actor of Object.values(world.players)){
        const id=participantIds?.[actor.id]
        checkIdentity(id)
        if(id!==undefined)participants.add(id)
        usedProfiles.add(actor.profile)
        if(!actor.expeditionResult&&(actor.hp>0||actor.downed))roster.set(actor.id,actor)
      }
      if(started||game.ui||!game.mission.active||modules.coreSimulation.stepping||queue.active||!roster.size||roster.size>4||
          typeof session!=='string'||!session.length||session.length>128)throw new Error('Invalid COOP session')
      started=true
      const peers=new Map(),profiles=new Map()
      function settle(actor){
        const destination=profiles.get(actor.id)
        if(!destination)return
        Object.assign(destination,structuredClone(actor.profile))
        profiles.delete(actor.id)
      }
      function finishParticipant(actorId){
        const actor=roster.get(actorId)
        if(!actor)return
        roster.delete(actorId)
        settle(actor)
      }
      modules.coreEvents.on('playerExtracted',event=>finishParticipant(event.actorId))
      modules.coreEvents.on('actorDied',event=>{
        if(event.kind==='player')finishParticipant(event.actorId)
      })
      modules.coreEvents.on('expeditionEnded',()=>{
        for(const actor of roster.values()){
          if(actor.disconnected&&!world.players[actor.id]){
            modules.systemsInventory.storePack(actor)
            modules.systemsContainers.clear(actor.inventory)
          }
          settle(actor)
        }
      })
      let epoch=0,closed=false,previous,credit=0,stopTimer
      let scene,signature,revision=0,cover,poses
      let craterCount=0,lastCrater
      let weatherSignature,weatherRevision=0
      function shared(){
        const data=sceneData(world),next=JSON.stringify(data)
        // Detonations only append. A combat reset invalidates all prefixes,
        // including a reset followed by new explosions before publication.
        const pits=world.craters
        const reset=craterCount>0&&pits[craterCount-1]!==lastCrater
        if(reset)for(const peer of peers.values())peer.craterCount=0
        if(reset||next!==signature||pits.length!==craterCount)cover=poses=null
        craterCount=pits.length
        lastCrater=pits[craterCount-1]
        if(reset||next!==signature){
          scene=data
          signature=next
          revision++
        }
        // The clock already carries weather.at. Compare once per publication,
        // independently of map changes and of how many clients are connected.
        const key=JSON.stringify({...game.environment.weather,at:undefined})
        if(key!==weatherSignature){
          weatherSignature=key
          weatherRevision++
        }
        return publicState(game)
      }
      function publish(peer,state,stamp){
        if(peers.get(peer.actor.id)!==peer)return
        const ack=queue.acknowledgement(peer.handle,true)
        const enemies=nearbyEnemies(peer,world,state.enemies)
        if(ack&&peer.actor.weaponId==='mosin'){
          cover??=captureCover(world)
          if(poses?.tick!==world.tick)poses=capturePoses(game,cover)
          peer.frames.set(world.tick,{...poses,enemies:poses.enemies.filter(e=>peer.tracked.has(e.id))})
          for(const tick of peer.frames.keys()){
            if(tick>=world.tick-historyTicks-12)break
            peer.frames.delete(tick)
          }
        }else peer.frames.clear()
        const climate=[weatherRevision,game.environment.wind]
        if(peer.weatherRevision!==weatherRevision)climate.push(game.environment.weather)
        peer.port.send(encode(peer.ticket,{type:'state',state:{...state,climate,enemies},own:personal(peer.actor),
          inputRevision:peer.inputRevision,menu:!!peer.actor.menuOpen,
          revision:[revision,craterCount],scene:peer.revision===revision?undefined:scene,stamp,
          craters:peer.craterCount<craterCount?world.craters.slice(peer.craterCount):undefined,
          ack:ack&&{receivedRanges:ranges(ack.received),pending:ack.pending,highest:ack.highest,applied:ack.applied}}))
      }

      // Only trusted session management can add or remove a participant.
      function join(port,save=Ashfall.normalizeSave({}),participantId){
        if(closed||!game.mission.active||modules.coreSimulation.stepping||roster.size>=4)
          throw new Error('Invalid participant')
        checkIdentity(participantId)
        if(!save?.profile||save.version!==Ashfall.saveVersion||!Object.isExtensible(save.profile)||
           save.profile===game.save.profile||usedProfiles.has(save.profile))
          throw new Error('Invalid participant profile')
        const personal=Ashfall.normalizeSave(save)
        const actor=modules.entitiesPlayer.createPlayer(world.spawn,personal.profile)
        modules.entitiesPlayer.equipPlayer(actor,personal.settings.fireModes)
        const cooperative=world.cooperative
        modules.entitiesActors.register(actor)
        if(!game.player)game.player=actor
        roster.set(actor.id,actor)
        usedProfiles.add(save.profile)
        usedProfiles.add(actor.profile)
        if(participantId!==undefined)participants.add(participantId)
        try{
          const ticket=connect(actor.id,port)
          profiles.set(actor.id,save.profile)
          delete save.profile.pack
          delete save.profile.loadedAmmo
          return ticket
        }catch(error){
          if(peers.has(actor.id))disconnect(peers.get(actor.id),true)
          roster.delete(actor.id)
          usedProfiles.delete(save.profile)
          participants.delete(participantId)
          modules.entitiesActors.remove(actor.id)
          profiles.delete(actor.id)
          world.cooperative=cooperative
          throw error
        }
      }

      function leave(actorId){
        const peer=peers.get(actorId)
        if(closed||!game.mission.active||!peer||modules.coreSimulation.stepping)return false
        const actor=peer.actor
        if(actor.expeditionResult||actor.hp<=0&&!actor.downed)return false
        disconnect(peer,true)
        finishParticipant(actor.id)
        removeFromMap(actor)
        if(!Object.keys(world.players).length){
          modules.systemsExpedition.end(false)
          stopTimer?.()
        }
        return true
      }

      // A paused map can open and close its menu without advancing a single tick.
      // Invalidate both queued inputs and packets still in transit.
      function resetControls(peer){
        peer.inputRevision++
        peer.lastInput=null
        queue.cancelPending(peer.handle)
        modules.coreCommands.resetInput(peer.actor)
      }

      function setMenu(actorId,open){
        const peer=peers.get(actorId)
        if(!peer||!roster.has(actorId)||!game.mission.active||modules.coreSimulation.stepping||typeof open!=='boolean')return false
        if(!!peer.actor.menuOpen===open)return true
        resetControls(peer)
        if(open)peer.actor.menuOpen=true
        else delete peer.actor.menuOpen
        if(modules.coreSimulation.paused())credit=0
        publish(peer,shared())
        return true
      }

      function removeFromMap(actor){
        modules.entitiesActors.remove(actor.id)
        if(!game.player){
          const next=Object.values(world.players).find(p=>!p.expeditionResult&&(p.hp>0||p.downed))??Object.values(world.players)[0]
          if(next)game.player=next
        }
      }

      function disconnect(peer,voluntary=false){
        if(peers.get(peer.actor.id)!==peer)return
        peers.delete(peer.actor.id)
        queue.unbind(peer.handle)
        delete peer.actor.menuOpen
        const actor=peer.actor
        if(!voluntary&&game.mission.active){
          modules.systemsWeapons.cancelBurst(actor)
          actor.disconnected=true
          if(!actor.expeditionResult&&(actor.hp>0||actor.downed))removeFromMap(actor)
        }
        peer.port.close()
      }

      // Called by trusted session setup, once for each fresh point-to-point link.
      function connect(actorId,port){
        const actor=roster.get(actorId)
        if(closed||!game.mission.active||!actor||(!actor.disconnected&&world.players[actorId]!==actor)||peers.has(actorId)||modules.coreSimulation.stepping)
          throw new Error('Invalid participant')
        const ticket=Object.freeze({version,session,epoch:++epoch,actorId,mapId:world.id})
        if(actor.disconnected&&!world.players[actorId]){
          modules.entitiesActors.register(actor)
          if(!game.player)game.player=actor
        }
        const handle=queue.bind(actorId)
        const peer={actor,port,ticket,handle,frames:new Map(),tracked:new Set(),inputRevision:0,lastInput:null,craterCount:0}
        peers.set(actorId,peer)
        delete actor.disconnected
        try{
          port.open(wire=>{
            if(peers.get(actorId)!==peer)return
            const message=decode(ticket,wire,2048)
            if(!message)return
            if(message.type==='refresh'){
              peer.revision=0
              peer.craterCount=0
              peer.weatherRevision=0
              publish(peer,shared(),Number.isFinite(message.stamp)?message.stamp:undefined)
            }
            if(message.type==='ping'&&Number.isFinite(message.stamp)){
              port.send(encode(ticket,{type:'pong',stamp:message.stamp,tick:world.tick}))
            }
            if(message.type==='scene'&&Array.isArray(message.revision)&&message.revision.length===2){
              const [id,count]=message.revision
              if(id===revision&&Number.isSafeInteger(count)&&count>=peer.craterCount&&count<=craterCount){
                peer.revision=id
                peer.craterCount=count
              }
            }
            if(message.type==='weather'&&message.revision===weatherRevision)peer.weatherRevision=weatherRevision
            if(!handle||actor.menuOpen||message.inputRevision!==peer.inputRevision)return
            if(message.type==='heartbeat'&&peer.lastInput!==null)peer.lastInput=world.tick
            if(message.type==='input'){
              const {command,cursor}=message
              if(cursor!==undefined){
                if(command?.type!=='trigger'||!command.pressed||command.actorId!==actorId||
                   command.mapId!==world.id||!protocol.validCommand(command)||cursor?.type!=='cursor'||
                   cursor.sequence>=command.sequence||cursor.tick>command.tick)return
                // The original may already be queued. Both copies use the same sequence.
                queue.submit(handle,cursor)
              }
              const readView=message.view&&actor.weaponId==='mosin'?
                due=>resolveView(peer.frames,message.view,due):undefined
              if(queue.submit(handle,command,readView,message.click))peer.lastInput=world.tick
            }
            // Copies have no press, cursor or historical shot attached. Use
            // the same binding, replay protection and channel as the original.
            if(Array.isArray(message.releases)&&message.releases.length<=10&&
               (message.type==='heartbeat'||message.type==='input'&&protocol.validCommand(message.command))){
              for(const row of message.releases){
                const up=readCommand(ticket,row)
                if(!up||!repeatableRelease(up)||!protocol.validCommand(up))continue
                if(message.command&&up.sequence>=message.command.sequence)continue
                if(queue.submit(handle,up))peer.lastInput=world.tick
              }
            }
          },()=>disconnect(peer))
          if(!peers.has(actorId))throw new Error('Connection closed')
        }catch(error){
          disconnect(peer)
          throw error
        }
        return ticket
      }

      function step(){
        if(closed||!game.player||!game.mission.active||modules.coreSimulation.paused())return false
        for(const peer of peers.values()){
          if(peer.lastInput!==null&&world.tick+1-peer.lastInput>=silentTicks&&roster.has(peer.actor.id))
            resetControls(peer)
        }
        if(!modules.coreSimulation.step())return false
        if(peers.size&&(world.tick%3===0||!game.mission.active)){
          const state=shared()
          for(const peer of peers.values())publish(peer,state)
        }
        if(!game.mission.active)stopTimer?.()
        return true
      }

      // Monotonic milliseconds. Keep fractional time and outstanding work on
      // stalls, but yield after eight steps so incoming messages get a turn.
      function advance(now){
        if(closed||!Number.isFinite(now)||now<previous)return 0
        credit+=(now-(previous??now))*60
        previous=now
        if(!game.player||modules.coreSimulation.paused()){credit=0;return 0}
        let count=0
        while(count<8&&credit>=1000-1e-7&&step()){
          credit-=1000
          count++
        }
        return count
      }

      function start(clock){
        if(closed||stopTimer||!game.mission.active)throw new Error('Clock unavailable')
        previous=clock.now()
        const timer=clock.setInterval(()=>advance(clock.now()),1000/60)
        stopTimer=()=>{clock.clearInterval(timer);stopTimer=null}
      }

      function close(){
        closed=true
        stopTimer?.()
        for(const peer of peers.values())disconnect(peer)
        if(game.mission.active)modules.systemsExpedition.end(false)
      }

      return {connect,join,leave,setMenu,step,advance,start,close}
    }
    return {host}
  }

  function createCoopClient(ticket,port,clock){
    if(ticket?.version!==version||!validId(ticket.actorId)||!validId(ticket.epoch))throw new Error('Invalid COOP ticket')
    ticket=Object.freeze({...ticket})
    let latest=null,sequence=0,connected=true,inputRevision=0,menu=false,lastInputTick=null
    const waiting=new Map()
    // One extra full-auto release, independent of snapshots and render frames.
    // A test clock may supply its own timer pair instead of the platform's.
    const timers=clock?.setTimeout&&clock.clearTimeout?clock:globalThis
    let releaseTimer=null
    function cancelRelease(){
      if(!releaseTimer)return
      timers.clearTimeout(releaseTimer.handle)
      releaseTimer=null
    }
    function scheduleRelease(id){
      const task=releaseTimer={id}
      task.handle=timers.setTimeout(()=>{
        if(releaseTimer!==task)return
        releaseTimer=null
        const entry=waiting.get(id)
        if(connected&&!menu&&entry)port.send(entry.wire)
      },2000/60)
    }
    let earlyTick=null,lastCursor,triggerPress,triggerView,lastBackup=-Infinity
    let hasReleases=false
    function releaseCopies(exclude){
      if(!hasReleases)return
      let copies
      for(const entry of waiting.values()){
        if(entry.key===exclude)continue
        // A later press supersedes the earlier release on that channel.
        // A release-only copy must not beat an unconfirmed paired press.
        if(entry.backup&&(!entry.press||!waiting.has(entry.press))){
          copies??=new Map()
          copies.set(entry.key,entry.command)
        }else copies?.delete(entry.key)
      }
      if(copies?.size)return Array.from(copies.values(),commandRow)
    }
    const time=Ashfall.createCoopTime(clock)
    let scene,revision=0,motion
    let weatherBase,weatherRevision=0
    function enableMotion(){
      if(!latest||!connected||!clock?.now)throw new Error('Movement requires a state and a monotonic clock')
      if(motion)return
      motion=Ashfall.createCoopMotion(ticket.actorId,time,latest.state.map)
      motion.accept(latest)
      for(const entry of waiting.values())motion.record(entry.command)
    }
    let watchdog=null,lastProgress
    function stopWatching(){
      cancelRelease()
      if(watchdog!==null)clock.clearInterval(watchdog)
      watchdog=null
    }
    function close(){
      if(!connected)return
      stopWatching()
      connected=false
      waiting.clear()
      port.close()
    }
    function refresh(){
      if(connected)port.send(encode(ticket,{type:'refresh',stamp:time.now()}))
    }
    function send(action,tick=time.commandTick()){
      if(!connected||menu||!latest?.ack||!validId(tick)||!action||typeof action.type!=='string')return false
      const command={...action,mapId:ticket.mapId,actorId:ticket.actorId,tick,sequence:sequence+1}
      const release=command.pressed===false
      // Keep outstanding releases inside the authority's replay window.
      const oldest=waiting.keys().next().value
      if(oldest!==undefined&&command.sequence-oldest>=protocol.historySize-(release?0:protocol.releaseReserve))return false
      if(!protocol.validCommand(command)||tick>latest.state.tick+protocol.leadTicks||
         waiting.size>=protocol.maxPending+(release?protocol.releaseReserve:0))return false
      // A lost cursor update must not turn a valid shot in the opposite direction.
      let cursor
      if(command.type==='trigger'&&command.pressed){
        for(const entry of waiting.values()){
          if(entry.command.type==='cursor'&&entry.tick<=tick)cursor=entry.command
        }
      }
      let view
      if(command.type==='trigger'&&command.pressed&&latest.state.players.some(p=>p.id===ticket.actorId&&p.weaponId==='mosin')){
        const tick=latest.state.tick
        view=motion?.view??{from:tick,to:tick,tick}
      }
      const weaponId=command.type==='trigger'&&latest.state.players.find(p=>p.id===ticket.actorId)?.weaponId
      const mode=latest.own.weapon?.mode
      const pair=weaponId?protocol.pairIndex(weaponId,mode):-1
      const click=release&&triggerPress&&pair===triggerPress[2]&&
        waiting.has(triggerPress[1])&&tick>=triggerPress[0]&&tick-triggerPress[0]<=protocol.lateTicks&&triggerPress
      if(click)view=triggerView
      const key=protocol.channel(command)
      // Limit additional payload on high-frequency cursor updates.
      const copies=!release&&tick-lastBackup>=3&&releaseCopies(key)
      let wire=encodeInput(ticket,inputRevision,command,cursor,view,click,copies)
      if(copies&&wire.length>2048)wire=encodeInput(ticket,inputRevision,command,cursor,view,click)
      else if(copies)lastBackup=tick
      if(wire.length>2048)return false
      if(command.type==='trigger')cancelRelease()
      if(command.type==='cursor')lastCursor=command
      if(command.type==='trigger'||command.type==='selectWeapon'||command.type==='previousOrCancelThrow'||
         command.type==='changeFireMode'||command.type==='reload')triggerPress=undefined
      if(command.pressed&&pair>=0){
        triggerView=view
        triggerPress=[tick,command.sequence,pair]
        const aim=cursor??lastCursor
        if(aim&&aim.tick<=tick)triggerPress.push(aim.x,aim.y)
      }
      // When a round trip plus another one-way trip would exhaust the
      // allowance, use the next active input tick even if a state is late.
      if(earlyTick!==null&&time.commandTick()>earlyTick){
        earlyTick=null
        for(const entry of waiting.values())if(entry.early){
          entry.early=false
          port.send(entry.wire)
        }
      }
      // One early copy for actions that could expire during a full round trip.
      // Continuous movement and aiming keep their normal retry cadence.
      const early=command.type!=='cursor'&&command.type!=='control'&&command.type!=='aim'
      if(early&&time.delay*3>=protocol.lateTicks)earlyTick=time.commandTick()
      const backup=(!click||mode!=='single')&&repeatableRelease(command)
      if(backup)hasReleases=true
      waiting.set(++sequence,{wire,tick,release,key,command,early,backup,press:click&&click[1]})
      if(release&&mode==='full'&&pair>=0&&timers.setTimeout&&timers.clearTimeout)scheduleRelease(sequence)
      lastInputTick=latest.state.tick
      motion?.record(command)
      port.send(wire)
      return command.sequence
    }
    port.open(wire=>{
      if(!connected)return
      const message=decode(ticket,wire,1024*1024)
      if(message?.type==='pong')return time.sync(message.tick,message.stamp)
      if(message?.type!=='state')return
      const {state,own,ack}=message
      if(!Number.isSafeInteger(message.inputRevision)||message.inputRevision<inputRevision||typeof message.menu!=='boolean')return
      if(!Number.isSafeInteger(state?.tick)||state.tick<0||state.tick<(latest?.state.tick??-1)||
         !Array.isArray(state.players)||!own||typeof own!=='object'||
         (ack!==null&&(!Array.isArray(ack?.receivedRanges)||!Array.isArray(ack.pending)||!ack.applied)))return
      if(!Array.isArray(message.revision)||message.revision.length!==2)return
      const [sceneId,count]=message.revision
      if(!validId(sceneId)||sceneId<revision||!Number.isSafeInteger(count)||count<0)return
      state.players=state.players.map(readPlayer)
      if(state.players.includes(undefined)||!state.players.some(p=>p.id===ticket.actorId))return
      own.pack=readSlots(own.pack)
      if(!own.pack)return
      if(own.container){
        if(typeof own.container!=='object')return
        own.container.slots=readSlots(own.container.slots)
        if(!own.container.slots)return
      }
      if(!Array.isArray(state.climate))return
      const [weatherId,wind,base]=state.climate
      if(!validId(weatherId)||weatherId<weatherRevision||!Number.isFinite(wind)||
         !Number.isFinite(state.day)||!Number.isFinite(state.minutes))return
      if(base!==undefined){
        if(!base||typeof base!=='object'||Array.isArray(base)||base.type===undefined||!Number.isFinite(base.at))return
        weatherBase=base
        weatherRevision=weatherId
        port.send(encode(ticket,{type:'weather',revision:weatherId}))
      }
      if(weatherId!==weatherRevision){refresh();return}
      const weather={...weatherBase,at:Ashfall.worldSecondsAt(state)}
      state.climate={weather,wind,flow:Ashfall.weatherFlow(weather),snow:weather.snow,wetness:weather.wetness}
      const map=message.scene,tail=message.craters
      if(map&&(!map.map||!Array.isArray(map.crates)||!Array.isArray(map.obstacleRanges)))return
      if(!map&&(!scene||sceneId!==revision)){refresh();return}
      if(tail!==undefined&&(!Array.isArray(tail)||!tail.length||tail.length>count||
         tail.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p.y))))return
      const known=scene?.craters.length??0
      const start=count-(tail?.length??0)
      if(start>known||count<known&&(!map||start!==0)){refresh();return}
      if(map||tail){
        // Lost receipts can cause overlapping tails. Never append duplicates
        // or mutate a previous state held by prediction or presentation.
        let craters=scene?.craters
        if(start===0&&(map||count!==known))craters=tail??[]
        else if(count>known)craters=craters.concat(tail.slice(known-start))
        if(map||craters!==scene.craters)scene={...(map??scene),craters}
        revision=sceneId
        port.send(encode(ticket,{type:'scene',revision:message.revision}))
      }
      time.observe(state.tick,message.stamp)
      const reset=message.inputRevision!==inputRevision
      if(state.tick===latest?.state.tick&&!reset)return
      inputRevision=message.inputRevision
      menu=message.menu
      if(reset){
        cancelRelease()
        waiting.clear()
        lastBackup=-Infinity
        triggerPress=undefined
        lastInputTick=null
      }
      Object.assign(state,scene)
      latest={state,own,ack}
      motion?.accept(latest,reset)
      if(state.status==='closed')stopWatching()
      else{
        const stamp=time.probe()
        if(stamp!==undefined)port.send(encode(ticket,{type:'ping',stamp}))
      }
      if(!ack){
        cancelRelease()
        waiting.clear()
      }
      earlyTick=null
      hasReleases=false
      for(const [id,entry] of waiting){
        if(contains(ack.receivedRanges,id)||ack.pending.includes(id)||
           id<=ack.applied[entry.key]||id<=ack.highest-protocol.historySize||
           !entry.release&&state.tick+1-entry.tick>protocol.lateTicks){
          waiting.delete(id)
          if(releaseTimer?.id===id)cancelRelease()
          continue
        }
        if(entry.backup)hasReleases=true
        if(entry.early||state.tick>=entry.tick+Math.floor(time.delay)){
          entry.early=false
          port.send(entry.wire)
        }
      }
      // Remove acknowledged entries before building the heartbeat.
      if(ack&&lastInputTick!==null&&state.tick-lastInputTick>=heartbeatTicks){
        lastInputTick=state.tick
        port.send(encodeInput(ticket,inputRevision,undefined,undefined,undefined,undefined,releaseCopies()))
      }
    },close)
    // Recover a missing first or last update even when the host clock has stopped.
    if(clock?.setInterval&&connected)watchdog=clock.setInterval(()=>{
      if(lastProgress===latest?.state.tick)refresh()
      lastProgress=latest?.state.tick
    },250)
    refresh()
    return {send,refresh,close,enableMotion,sample:options=>connected?motion?.sample(options):undefined,
      get motionStats(){return motion?.stats()},get connected(){return connected},get latest(){return latest}}
  }

  Object.assign(Ashfall,{createCoreCoop,createCoopClient})
})(window.Ashfall)
