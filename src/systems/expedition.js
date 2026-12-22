(function (Ashfall) {
  'use strict'

  const { near, exitSeconds, viewW, viewH, cloneSaveState } = Ashfall

  function createSystemsExpedition(game, modules, env) {
    function inExitZone(actor){
     const {exit,exitRadius,players}=game.world
     return Boolean(actor&&(actor.hp>0||actor.downed)&&!actor.expeditionResult&&players[actor.id]===actor&&exit&&(exit.kind??'extraction')==='extraction'&&near(actor,exit,exitRadius))
    }

    function checkExit(dt){
     if(!game.mission.active||!Number.isFinite(dt)||dt<=0)return
     advanceExits(dt)
    }

    function advanceExits(dt,immediate){
     const players=game.world.players
     const alreadyOut=game.player.expeditionResult
     let remaining=false
     for(const id in players){
      const actor=players[id]
      if(actor.expeditionResult)continue
      if(modules.systemsHealth.checkActorDeath(actor)){
       actor.extractionProgress=0
       continue
      }
      if(!immediate)actor.extractionProgress=inExitZone(actor)?actor.extractionProgress+dt:0
      if(immediate?actor===immediate:actor.extractionProgress+1e-9>=exitSeconds)extract(actor)
      if(!actor.expeditionResult)remaining=true
     }
     if(!remaining)finish()
     else if(!alreadyOut&&game.player.expeditionResult)modules.coreEvents.emit('playerReturned',game.player.expeditionResult)
    }

    function nextPaint(){
      return new Promise(resolve=>env.requestAnimationFrame(()=>env.window.setTimeout(resolve,0)))
    }

    function showProgress(percent,stage){
      modules.uiStation.setMissionProgress(percent,stage)
      return nextPaint()
    }

    // Generators report completed work and yield at safe boundaries. Keep each batch short.
    async function runLoadingTask(work,from,to,stage){
      await showProgress(from,stage)
      let completed=0
      let deadline=env.performance.now()+10
      for(;;){
        const step=work.next()
        if(step.done){
          modules.uiStation.setMissionProgress(to,stage)
          return step.value
        }
        if(Number.isFinite(step.value))completed=Math.max(completed,step.value)
        if(env.performance.now()>=deadline){
          const percent=Math.floor(from+(to-from)*completed)
          await showProgress(percent,stage)
          deadline=env.performance.now()+10
        }
      }
    }

    // The browser yields between batches. An offline simulation drains the same work synchronously.
    function* prepareMap(){
      modules.entitiesPlayer.spawnPlayer()
      yield {work:modules.worldGenerator.generateMap(),from:15,to:40,stage:'Generovanie mapy…'}
      modules.entitiesPlayer.equipPlayer()
      modules.systemsNavigation?.resetSurvey()
      yield {work:modules.worldGenerator.finishObjects(),from:40,to:46,stage:'Príprava objektov…'}
    }

    function announceStart(admin){
      delete game.player.profile.pack
      delete game.player.profile.loadedAmmo
      const {id:mapId,definitionId,seed}=game.world
      modules.coreEvents.emit('expeditionStarted',{actorId:game.localPlayerId,region:game.mission.region,admin,mapId,definitionId,seed})
    }

    function startSimulation(region,seed){
      modules.worldMaps.beginExpedition(region,seed)
      for(const {work} of prepareMap()){
        while(!work.next().done){ /* drain this batch */ }
      }
      resetField()
      modules.worldMaps.activate()
      game.mission.active=true
      announceStart(false)
    }

    async function start(admin=false){
      if(game.mission.active||game.mission.loading||game.ui.dialog.open)return
      game.mission.loading=true
      modules.uiStation.showMissionLoading(admin)
      modules.coreAudio.syncStationMusic()

      try{
        const cursor=game.input.mouse
        modules.worldMaps.beginExpedition(game.mission.region)
        modules.coreCommands.pointCursor(cursor.x,cursor.y)
        // Request fullscreen in the original click handler, while the loader covers the layout change.
        await modules.uiFullscreen.enterExpedition()
        await showProgress(5,'Príprava výbavy…')

        if(admin){
          game.mission.adminProfile=game.save
          game.mission.adminOverrides=game.environment.overrides
          game.environment.overrides=structuredClone(game.environment.overrides)
          game.save=cloneSaveState(game.save)
          Object.assign(game.save.profile,{bag:5,filter:3,med:3,axe:3,pick:3})
        }
        game.environment.manualStrike=null
        game.navigation.mapOpen=false
        game.navigation.pins=[null,null,null]
        modules.coreInput.resetInput()
        game.mission.time=game.ui.tipUntil=0
        modules.uiStation.stats()
        modules.uiStation.showField(viewW,viewH)
        modules.renderShadows.resetCache()
        for(const {work,from,to,stage} of prepareMap())await runLoadingTask(work,from,to,stage)
        game.render.terrainCanvas=await runLoadingTask(modules.renderTerrain.landscape(),46,77,'Vykresľovanie terénu…')
        await runLoadingTask(modules.renderTerrain.groundDetails(),77,84,'Detaily prostredia…')
        await showProgress(84,'Počasie a efekty…')
        resetField()

        await showProgress(88,'Príprava prvého pohľadu…')
        modules.coreLoop.drawFrame()
        modules.worldMaps.activate()
        game.mission.active=true
        modules.coreAudio.syncMissionAmbience()

        await showProgress(100,'Výprava pripravená')
      }catch(error){
        console.error('Výpravu sa nepodarilo načítať.',error)
        end(false)
        game.ui.query('#note').textContent='Výpravu sa nepodarilo načítať. Skús to znova.'
      }finally{
        game.mission.loading=false
        game.loop.lastFrame=env.performance.now()
        game.loop.accumulator=0
        game.loop.fpsStart=null
        modules.uiStation.hideMissionLoading()
        modules.coreAudio.syncStationMusic()
        if(game.mission.active)announceStart(admin)
      }
    }

    function extract(actor){
     if(!game.mission.active||actor.expeditionResult||!modules.systemsInventory.ownsPack(actor,true))return false
     const admin=modules.systemsHealth.isAdminActor(actor)
     const loot=admin?null:Object.freeze(modules.systemsInventory.totals(actor.slots))
     const profile=actor.profile
     actor.extractionProgress=0
     if(loot){
      if(!Number.isSafeInteger(profile.wins+1)){
       modules.coreEvents.emit('extractionBlocked',{actorId:actor.id})
       return false
      }
      modules.systemsInventory.storePack(actor)
      profile.wins++
     }
     // Record completion before synchronous callbacks can attempt another transfer.
     actor.expeditionResult=Object.freeze({actorId:actor.id,outcome:'success',loot,admin})
     if(actor.downed){
      actor.downed=null
      modules.systemsInteractions.invalidateTarget(actor)
     }
     modules.systemsContainers.clear(actor.inventory)
     modules.coreCommands.resetInput(actor)
     actor.harvesting.target=null
     modules.systemsInventory.closeCrate(actor)
     modules.coreEvents.emit('playerExtracted',actor.expeditionResult)
     return true
    }

    function end(win){
     if(!game.mission.active&&(win||!game.mission.loading))return
     if(!win)return finish()
     // Compatibility path for an immediate local return. Use the same settlement as a timed exit.
     if(game.player.expeditionResult||game.player.hp<=0&&!game.player.downed)return false
     advanceExits(0,game.player)
     if(!game.player.expeditionResult)return false
    }

    function finish(){
     if(!game.mission.active&&!game.mission.loading)return
     const wasActive=game.mission.active
     const admin=Boolean(game.mission.adminProfile)
     const result=wasActive?game.player?.expeditionResult:null
     game.mission.active=false
     modules.worldMaps.close()
     if(admin){
      game.save=game.mission.adminProfile
      game.environment.overrides=game.mission.adminOverrides
      game.mission.adminOverrides=null
      game.mission.adminProfile=null
     }
     modules.systemsContainers.clear(game.player?.inventory)
     modules.coreEvents.endExpedition({actorId:game.localPlayerId,region:game.mission.region,admin,mapId:game.world.id,definitionId:game.world.definitionId,seed:game.world.seed,
       outcome:wasActive?(result?.outcome??'failure'):'loadingFailed',loot:result?.loot??null})
    }

    function useRegionWeather(){
     modules.worldClimate.selectRegionWeather()
     game.environment.stormStrike=null
     game.environment.lastFlashCycle=null
     modules.worldWind.updateWind(0)
     game.environment.rain=[]
     modules.systemsWeather?.stepRain(0)
    }

    function resetField(){
     modules.systemsCombat.resetCombat()
     modules.renderDecals?.reset()
     if(game.effects)game.effects.scorchMarks.length=0
     modules.systemsWeather?.resetPuddles()
     game.environment.windPhase=0;game.environment.galeDrift=0;game.environment.driftX=0;game.environment.driftY=0
     useRegionWeather()
     if(game.render)game.render.winterGround=null
     modules.systemsWeather?.resetSnow()
     game.world.remains=[]
     modules.systemsInteractions.resetHeld()
     game.harvesting.target=null
    }

    return {
      inExitZone,
      checkExit,
      start,startSimulation,
      end,
      useRegionWeather,
      resetField
    }
  }

  Object.assign(Ashfall, { createSystemsExpedition })
})(window.Ashfall)
