(function (Ashfall) {
  'use strict'

  const stepSeconds=1/60

  function createCoreSimulation(game,modules){
    function startMovement(player,dt,movement){
      if(player.weapon)modules.systemsWeapons.updateAim(dt,movement.moving,movement.running,player)
      modules.systemsSurvival.updateActorEnergy(player,dt,movement.running)
      return modules.systemsMovement.moveActor(player,dt,movement)
    }

    function finishMovement(player,dt,movement,previous){
      if(modules.systemsMovement.updateActorStride(player,dt,movement,previous)){
        modules.coreEvents.emit('footstep',{actorId:player.id,x:player.x,y:player.y})
      }
      modules.systemsSurvival.updateActorSurvival(player,dt,movement.running,player.filterLevel)
    }

    function movementFor(actor,inputs){
      const input=actor===game.player?actor.input:inputs?.[actor.id]??actor.input
      return modules.systemsMovement.readMovement(actor,input)
    }

    function crawl(actor,dt,inputs){
      const movement=movementFor(actor,inputs)
      const state=actor.downed
      state.crawling=false
      if(!movement.moving)return
      const previous=modules.systemsMovement.moveActor(actor,dt,movement)
      if(actor.x===previous.x&&actor.y===previous.y)return
      state.crawling=true
      actor.proneDirection=Math.atan2(movement.y,movement.x)
      actor.stride=(actor.stride||0)+dt*5
    }

    // Survey still uses the local player. Keep the order of local actions
    // around weather updates, then advance all weapons before moving shots.
    function tick(dt,inputs){
      modules.worldSpatial.sync()
      game.mission.time+=dt
      for(const id in game.world.players){
        const actor=game.world.players[id]
        if(actor.downed)crawl(actor,dt,inputs)
      }
      modules.systemsParticles?.updateCombatEffects(dt)
      modules.systemsFire.updateBottles(dt)

      const local=game.player
      const movement=local.expeditionResult||local.hp<=0?null:modules.systemsMovement.readMovement(local)
      const previous=movement&&startMovement(local,dt,movement)
      if(movement)modules.systemsNavigation?.survey()

      modules.worldWind.updateWind(dt)
      modules.worldClimate.syncFieldConditions()
      modules.systemsWeather?.stepRain(dt)
      modules.systemsWeather?.stepSnow(dt)

      if(movement){
        modules.systemsInteractions.updateHeld('harvest',dt,movement.moving)
        finishMovement(local,dt,movement,previous)
      }

      // Only registered actors participate, in numeric ID order.
      const players=game.world.players
      for(const id in players){
        const player=players[id]
        if(player===local||player.expeditionResult||player.hp<=0)continue
        const intent=movementFor(player,inputs)
        const origin=startMovement(player,dt,intent)
        if(player.input.keys.KeyV||player.harvesting.target||player.harvesting.reserved){
          modules.systemsInteractions.updateHeld('harvest',dt,intent.moving,player)
        }
        finishMovement(player,dt,intent,origin)
      }

      for(const id in players){
        const player=players[id]
        if(player.expeditionResult)continue
        if(player.lootTarget)modules.systemsInventory.checkCrate(player)
        if(player.weapon&&player.hp>0)modules.systemsWeapons.updateWeapon(dt,player)
      }
      modules.systemsCombat.updateShots(dt)
      modules.systemsAi.updateActors(dt)
      modules.systemsDialogue.update()
      modules.systemsLightning?.update()
      for(const id in players){
        const actor=players[id]
        if(!actor.downed)continue
        const helper=modules.systemsInteractions.reviverOf(actor)
        if(helper){
          const moving=movementFor(helper,inputs).moving||movementFor(actor,inputs).moving
          modules.systemsInteractions.updateHeld('revive',dt,moving,helper)
          if(helper.reviving||!actor.downed)continue
        }
        if(actor.downed.since!==game.mission.time){
          modules.systemsHealth.advanceBleeding(actor,dt*(actor.downed.crawling?1.5:1))
        }
      }
      modules.systemsExpedition.checkExit(dt)
    }

    // The frame is internal. It is not a network packet.
    function paused(){
      const dialog=game.ui?.dialog
      const actor=game.player
      if(!actor||game.world.coopStart||actor.disconnected||actor.expeditionResult)return false
      if(!(game.ui?dialog?.open&&dialog.classList?.contains('pauseMenu'):actor.menuOpen))return false
      // world.cooperative records the history of the map, even after removal.
      for(const id in game.world.players){
        const other=game.world.players[id]
        if(other!==actor&&!other.disconnected)return false
      }
      return true
    }

    let stepping=false
    function step(frame){
      if(stepping||!game.player||!game.mission.active||game.mission.loading||paused())return false
      if(frame&&(frame.mapId!==game.world.id||frame.tick!==game.world.tick+1))return false
      if(frame?.commands!==undefined&&!Array.isArray(frame.commands))return false
      const queue=modules.coreCommandQueue
      if(queue.active&&(frame?.inputs!==undefined||frame?.commands?.length))return false
      stepping=true
      try{
        game.world.tick++
        if(queue.active)queue.drain()
        if(frame?.commands)for(const command of frame.commands)modules.coreCommands.applyFrameCommand(command)
        modules.coreClock.advanceClock(stepSeconds)
        tick(stepSeconds,frame?.inputs)
        return true
      }finally{stepping=false}
    }

    return {stepSeconds,paused,step,tick,get stepping(){return stepping}}
  }

  Object.assign(Ashfall,{createCoreSimulation})
})(window.Ashfall)
