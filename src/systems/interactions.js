(function (Ashfall) {
  'use strict'

  const {interactionDefinitions,entityDefinition,crateLootTables,dist}=Ashfall
  const definitionOf=id=>Object.hasOwn(interactionDefinitions,id)?interactionDefinitions[id]:undefined

  function createSystemsInteractions(game,modules){
    // Reservations live on registered actors, so removal releases them automatically.
    function reviverOf(target){
      for(const id in game.world.players){
        const helper=game.world.players[id]
        if(helper.reviving?.target===target)return helper
      }
      return null
    }

    function reservedByOther(actor,target){
      for(const id in game.world.players){
        const other=game.world.players[id]
        if(other!==actor&&other.hp>0&&other.harvesting?.reserved===target)return true
      }
      return false
    }

    function stopWork(actor){
      actor.harvesting.reserved=null
      actor.harvesting.progress=0
      actor.aligning=false
    }

    const handlers={
      revive:{
        available:target=>Boolean(target.downed&&target.hp===0),
        condition:actor=>actor.med>0?null:'noMedicine',
        perform:(actor,target)=>modules.systemsHealth.revive(actor,target)
      },
      talk:{
        available:target=>target.hp>0&&Boolean(Ashfall.dialogueDefinition(target.dialogueId)),
        condition:()=>null,
        perform:(actor,target)=>modules.systemsDialogue.start(actor,target)
      },
      searchBody:{
        available:target=>target.hp===0&&!target.downed&&!target.expeditionResult&&
          target.inventory?.kind==='pack'&&target.inventory.ownerId===target.id&&target.inventory.mapId===game.world.id,
        condition:(actor,target)=>modules.systemsInventory.crateUser(target)?'reserved':null,
        perform:(actor,target)=>modules.systemsInventory.openBody(actor,target)
      },
      openCrate:{
        available:target=>(target.lootState==='sealed'||target.lootState==='opened')&&Object.hasOwn(crateLootTables,target.lootTableId)&&
          target.inventory?.kind==='crate'&&target.inventory.mapId===game.world.id&&target.inventory.ownerId===target.id,
        condition:(actor,target)=>actor.lootTarget||modules.systemsInventory.crateUser(target)?'reserved':null,
        perform:(actor,target)=>modules.systemsInventory.lootCrate(actor,target)
      },
      harvest:{
        available:target=>target.ignited===undefined,
        state:actor=>actor.harvesting,
        condition:(actor,target,moving)=>{
          const {keys,mouse}=actor.input,weapon=actor.weapon
          if(!keys.KeyV||keys.KeyG||!weapon||weapon.reload||weapon.pump||moving||mouse.down||mouse.pressed||actor===game.player&&game.navigation.mapOpen)return 'busy'
          if(!modules.systemsHealth.isAdminActor(actor)&&!modules.systemsContainers.room(actor.inventory,entityDefinition(target).harvestItem))return 'inventoryFull'
          return null
        },
        perform:(actor,target,dt)=>modules.systemsHarvesting.advanceHarvest(actor,target,dt)
      }
    }

    function registered(actor){return Boolean(actor&&!actor.expeditionResult&&modules.entitiesActors.get(actor.id)===actor)}
    function canAct(actor){
      return game.world.status==='active'&&modules.coreCommands.canAct(actor)
    }
    function distanceTo(definition,actor,target){
      return dist(actor,target)-(definition.rangeMode==='edge'?target.r:0)
    }

    function reachReason(actionId,actor,target,angle){
      const definition=definitionOf(actionId)
      if(!definition||!registered(actor)||actor.hp<=0)return 'invalidActor'
      if(!target||!entityDefinition(target)?.interactions?.includes(actionId)||!handlers[actionId].available(target))return 'invalidTarget'
      if(!(distanceTo(definition,actor,target)<definition.range))return 'outOfRange'
      if(actionId==='revive'&&!modules.systemsVisibility.clearSightFrom(actor,target))return 'blockedSight'
      if(definition.sight){
        const facing=angle??(actor===game.player?modules.systemsVisibility.facing():undefined)
        if(!Number.isFinite(facing)||!modules.systemsVisibility.inSightFrom(actor,target,facing))return 'notFacing'
        if(!modules.systemsVisibility.clearSightFrom(actor,target))return 'blockedSight'
      }
      return null
    }

    function canReach(actionId,actor,target,angle){
      const definition=definitionOf(actionId)
      if(!definition||!target)return false
      const present=definition.collection==='players'?game.world.players[target.id]===target:game.world[definition.collection].includes(target)
      return present&&reachReason(actionId,actor,target,angle)===null
    }

    // Discovery intentionally ignores the UI/busy condition so that the HUD can
    // show nearby targets even when an actor currently cannot use them.
    function findTarget(actionId,actor=game.player,{preferred=null,angle}={}){
      const definition=definitionOf(actionId)
      if(!definition||!registered(actor)||actor.hp<=0)return null
      const targets=definition.collection==='players'?Object.values(game.world.players):game.world[definition.collection]
      if(preferred&&targets.includes(preferred)&&reachReason(actionId,actor,preferred,angle)===null)return preferred
      if(definition.selection==='first')return targets.find(target=>reachReason(actionId,actor,target,angle)===null)??null
      let selected=null,range=definition.range
      for(const target of targets){
        if(reachReason(actionId,actor,target,angle)!==null)continue
        const distance=distanceTo(definition,actor,target)
        if(distance<range){selected=target;range=distance}
      }
      return selected
    }

    function byId(definition,targetId){
      if(definition.collection==='players')return Number.isSafeInteger(targetId)?game.world.players[targetId]:undefined
      return Number.isSafeInteger(targetId)?game.world[definition.collection].find(target=>target.id===targetId):undefined
    }

    function completed(actionId,actor,target){
      modules.coreEvents.emit('interactionCompleted',{actionId,actorId:actor.id,targetId:target.id,targetKind:target.kind})
    }

    function execute(request,actor=game.player){
      const {actorId,mapId,targetId}=request??{}
      let pressed=request?.pressed
      let actionId=request?.actionId,definition=definitionOf(actionId),target
      const fail=reason=>({ok:false,reason,actionId,actorId,targetId})
      if(actionId!==undefined&&!definition)return fail('unknownAction')
      if(mapId!==game.world.id)return fail('wrongMap')
      if(!actor||actor.id!==actorId||!modules.systemsInventory.ownsPack(actor))return fail('invalidActor')
      const local=actor===game.player
      if(!local&&actionId==='talk')return fail('blockedContext')

      if(definition?.trigger==='hold'&&pressed===false){
        actor.input.keys[definition.control]=false
        if(actionId==='revive'){
          actor.reviving=null
          return {ok:true,actionId,actorId,targetId}
        }
        handlers[actionId].state(actor).requestedTargetId=null
        stopWork(actor)
        return {ok:true,actionId,actorId,targetId}
      }
      if(actor.hp<=0)return fail('invalidActor')
      if(actor.lootTarget)return fail('reserved')
      if(!canAct(actor))return fail('blockedContext')
      modules.worldSpatial.sync()
      const angle=local?undefined:modules.systemsVisibility.facing(actor)
      if(actionId===undefined&&targetId===undefined&&game.world.cooperative){
        target=findTarget('revive',actor)
        if(target){
          actionId='revive'
          definition=definitionOf(actionId)
          if(pressed===undefined)pressed=true
        }
      }
      if(actionId===undefined){
        // The default interaction key selects the first available press action
        // in definition order. New action types need no input-handler changes.
        for(const [id,candidate] of Object.entries(interactionDefinitions)){
          if(candidate.trigger!=='press'||id==='searchBody'&&!game.world.cooperative||!local&&id==='talk')continue
          const found=targetId===undefined?findTarget(id,actor,{angle}):byId(candidate,targetId)
          if(!found||!entityDefinition(found)?.interactions?.includes(id))continue
          actionId=id;definition=candidate;target=found
          break
        }
        if(!target)return fail(targetId===undefined?'noTarget':'invalidTarget')
      }else if(!target)target=targetId===undefined?findTarget(actionId,actor,{angle}):byId(definition,targetId)
      if(definition.trigger==='hold'&&pressed!==true)return fail('invalidInput')
      if(definition.trigger==='press'&&pressed===false)return fail('invalidInput')
      if(targetId!==undefined){
        const reason=reachReason(actionId,actor,target,angle)
        if(reason)return fail(reason)
      }

      if(actionId==='revive'){
        if(!target)return fail('noTarget')
        const helper=reviverOf(target)
        if(helper&&helper!==actor)return fail('reserved')
        if(modules.systemsMovement.readMovement(actor).moving||modules.systemsMovement.readMovement(target).moving)return fail('busy')
        const reason=handlers.revive.condition(actor)
        if(reason)return fail(reason)
        if(actor.reviving?.target!==target){
          modules.coreCommands.resetInput(actor)
          actor.reviving={target,elapsed:0}
        }
        actor.input.keys.KeyE=true
        return {ok:true,actionId,actorId,targetId:target.id}
      }
      if(definition.trigger==='hold'){
        if(target&&reservedByOther(actor,target))return fail('reserved')
        const handler=handlers[actionId],state=handler.state(actor)
        if(state.reserved!==target)stopWork(actor)
        state.requestedTargetId=targetId??null
        actor.input.keys[definition.control]=true
        if(target&&!handler.condition(actor,target,modules.systemsMovement.readMovement(actor).moving)){
          state.reserved=target
        }
        return {ok:true,actionId,actorId,targetId:target?.id}
      }
      if(!target)return fail('noTarget')
      const reason=handlers[actionId].condition(actor,target)
      if(reason)return fail(reason)
      if(!handlers[actionId].perform(actor,target))return fail('actionFailed')
      completed(actionId,actor,target)
      return {ok:true,actionId,actorId,targetId:target.id}
    }

    function updateHeld(actionId,dt,moving,actor=game.player){
      const definition=definitionOf(actionId)
      if(definition?.trigger!=='hold'||!actor||!Number.isFinite(dt)||dt<=0)return
      if(actionId==='revive'){
        const work=actor.reviving
        if(!work)return
        const {target}=work
        if(moving||!actor.input.keys.KeyE||!canAct(actor)||actor.lootTarget||handlers.revive.condition(actor)||
           !canReach(actionId,actor,target)){
          actor.reviving=null
          actor.input.keys.KeyE=false
          return
        }
        work.elapsed+=dt
        if(work.elapsed+1e-9<definition.seconds)return
        const success=handlers.revive.perform(actor,target)
        actor.reviving=null
        actor.input.keys.KeyE=false
        if(success)completed(actionId,actor,target)
        return
      }
      const handler=handlers[actionId],state=handler.state(actor)
      // Only local HUD discovery needs idle scans of the whole map.
      if((!game.ui||actor!==game.player)&&!actor.input.keys[definition.control]){
        stopWork(actor)
        state.target=null
        return
      }
      const preferred=state.reserved??(actor.aligning||state.progress?state.target:null)
      const requested=state.requestedTargetId
      const pinned=requested==null?null:byId(definition,requested)
      const target=requested==null?findTarget(actionId,actor,{preferred}):canReach(actionId,actor,pinned)?pinned:null
      actor.aligning=false
      if(target!==state.target)state.progress=0
      state.target=target
      // The core loop already handles dialog/visibility pauses. Keep held
      // actions in its fixed step and revalidate the target on every update.
      if(!target||!modules.systemsInventory.ownsPack(actor)||game.world.status!=='active'||!game.mission.active||game.mission.loading||handler.condition(actor,target,moving)||reservedByOther(actor,target)){
        stopWork(actor)
        return
      }
      state.reserved=target
      if(handler.perform(actor,target,dt))completed(actionId,actor,target)
      else if(!actor.aligning&&!state.progress)stopWork(actor)
    }

    function invalidateTarget(target){
      for(const id in game.world.players){
        const actor=game.world.players[id],state=actor.harvesting
        if(actor.reviving?.target===target)resetHeld(actor)
        if(actor.lootTarget===target)modules.systemsInventory.closeCrate(actor)
        if(state?.target!==target&&state?.reserved!==target)continue
        state.target=null
        stopWork(actor)
      }
    }

    function resetHeld(actor=game.player){
      if(!actor)return
      stopWork(actor)
      if(actor.reviving)actor.input.keys.KeyE=false
      actor.reviving=null
      actor.harvesting.requestedTargetId=null
    }

    return {reviverOf,findTarget,canReach,execute,updateHeld,resetHeld,invalidateTarget}
  }

  Object.assign(Ashfall,{createSystemsInteractions})
})(window.Ashfall)
