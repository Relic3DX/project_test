(function (Ashfall) {
  'use strict'

  const { itemDefinitions, itemIds, professions } = Ashfall

  // Synchronous notifications of completed gameplay actions. Events carry
  // values and IDs, never live references to actors, DOM or audio elements.
  function createCoreEvents(game) {
    const listeners=new Map()
    let sequence=0

    function on(type,listener){
      if(!listeners.has(type))listeners.set(type,new Set())
      const subscriptions=listeners.get(type)
      subscriptions.add(listener)
      return ()=>subscriptions.delete(listener)
    }

    function emit(type,data={}){
      const mapId=game.world.status==='active'||game.world.status==='loading'?game.world.id:null
      const tick=(data.mapId??mapId)===game.world.id?game.world.tick:null
      const event=Object.freeze({mapId,...data,type,tick,time:game.mission.time,sequence:++sequence})
      const subscriptions=listeners.get(type)
      if(subscriptions)for(const listener of [...subscriptions])listener(event)
      return event
    }

    // Closing a map must notify gameplay subscribers even without a local session.
    let writeResult=null
    function setResultWriter(writer){writeResult=writer}
    function endExpedition(result){
      const stored=!result.admin&&Boolean(writeResult?.())
      return emit('expeditionEnded',{...result,stored})
    }

    function restoreSequence(value){
      if(!Number.isSafeInteger(value)||value<sequence)throw new Error('Invalid event sequence')
      sequence=value
    }

    return {on,emit,setResultWriter,endExpedition,restoreSequence,get sequence(){return sequence}}
  }

  // The local presentation and profile side effects stay at the session boundary.
  function bindGameEvents(game,modules){
    const {on}=modules.coreEvents
    const isLocal=event=>event.actorId===game.localPlayerId

    on('practiceGained',event=>{
      const actor=game.world.players[event.actorId]
      if(isLocal(event)){
        game.ui.tip=itemDefinitions[event.itemId].name+' +'+event.amount+(event.full?' · Batoh plný':'')
        if(event.promoted)game.ui.tip+=' · '+professions[event.skill]+' '+event.rank
        game.ui.tipUntil=event.time+2.5
      }
      if(actor?.harvesting.practice===game.save.profile.practice)modules.coreStorage.persist()
    })
    on('packReordered',event=>{
      if(!isLocal(event))return
      game.ui.selectedSlot=game.ui.dragSlot=-1
      modules.uiInventory.paintSlots()
    })
    on('extractionBlocked',event=>{
      if(!isLocal(event))return
      game.ui.tip='Sklad nemôže prijať korisť.'
      game.ui.tipUntil=event.time+2
    })
    on('clockMinuteChanged',event=>{
      modules.uiStation.stats()
      if(event.checkpoint)modules.coreStorage.persist()
    })
    on('questProgressChanged',event=>{if(isLocal(event))modules.coreStorage.persist()})
    on('playerReturned',event=>{
      if(isLocal(event)&&!event.admin)modules.coreStorage.persist()
    })
    on('harvestStrike',event=>{if(isLocal(event))modules.coreAudio.playHarvestImpact(event.rock)})
    on('weaponEmpty',event=>{if(isLocal(event))modules.coreAudio.playDryClick()})
    on('mosinAction',event=>{if(isLocal(event))modules.coreAudio.playMosinAction(event.action)})
    on('enemyImpact',()=>modules.coreAudio.playEnemyHit())
    on('fireIgnited',event=>modules.coreAudio.playMolotov(event.fireId,event.time,event.duration))
    on('fireExpired',event=>modules.coreAudio.stopMolotov(event.fireId))
    on('casingImpact',event=>modules.coreAudio.playCasingImpact(event.speed))
    let splashIndex=0
    on('surfaceImpact',({soil,scale})=>{
      const sound=soil?game.audio.soilSounds[splashIndex++%game.audio.soilSounds.length]:game.audio.splashSound
      sound.playbackRate=soil?1.65-scale*.55:scale>1?.76:1
      sound.volume=soil?.12*scale:scale>1?.42:.26
      sound.currentTime=0
      sound.play().catch(()=>{})
    })
    on('footstep',event=>{if(isLocal(event))modules.coreAudio.playFootstep()})
    on('weaponFired',event=>{if(isLocal(event)&&!event.feedbackPlayed)modules.coreAudio.playGunshot()})
    on('weaponModeChanged',event=>{
      if(!isLocal(event))return
      modules.coreStorage.rememberFireModes()
      modules.coreAudio.playSelector()
    })
    on('weaponReloadStarted',event=>{
      if(!isLocal(event))return
      if(event.reloadType==='magazine')modules.coreAudio.startPistolReload()
      else if(event.reloadType==='shell'){
        game.audio.shellInsert.currentTime=0
        game.audio.shellInsert.play().catch(()=>{})
      }
    })
    on('weaponReloadCancelled',event=>{if(isLocal(event))modules.coreAudio.stopPistolReload()})
    on('weaponAmmoLoaded',event=>{
      if(isLocal(event)&&event.reloadType==='magazine')modules.coreAudio.stopPistolReload()
    })
    on('lootAdded',event=>{
      if(!isLocal(event)||itemDefinitions[event.itemId].category!=='loot'||!game.audio.pickupSound)return
      game.audio.pickupSound.currentTime=0
      game.audio.pickupSound.play().catch(()=>{})
    })
    on('throwableReleased',event=>{
      if(!isLocal(event))return
      if(event.grenade)modules.coreAudio.playSelector()
      modules.coreAudio.playThrow()
    })
    modules.coreEvents.setResultWriter(()=>modules.coreStorage.persist())
    on('expeditionEnded',event=>{
      if(!isLocal(event)||event.mapId!==game.world.id)return
      const {admin,loot,stored}=event
      const message=admin?'Admin výprava ukončená · postup a korisť sa neuložili.':loot?
        'Návrat úspešný · '+itemIds.map(id=>itemDefinitions[id].name+' +'+loot[id]).join(' · '):
        'Výprava zlyhala. Nálezy zostali v pásme.'
      modules.coreAudio.syncMissionAmbience()
      modules.coreAudio.syncStationMusic()
      modules.coreAudio.resetMissionBackground()
      function returnHome(){
        if(game.ui.dialog.open)game.ui.dialog.close()
        modules.uiFullscreen.leaveExpedition()
        modules.uiStation.home(admin||stored?message:undefined)
        if(!admin&&event.outcome==='success')modules.uiInventory.toggleStorage()
      }
      if(!admin&&event.outcome==='failure'&&game.player?.hp===0){
        modules.coreLoop.drawFrame()
        modules.uiDialogs.death(returnHome)
      }
      else returnHome()
    })
    on('grenadeExploded',()=>modules.coreAudio.playBlast())
  }

  Object.assign(Ashfall,{createCoreEvents,bindGameEvents})
})(window.Ashfall)
