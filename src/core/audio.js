(function (Ashfall) {
  'use strict'

  const { weaponDefinition } = Ashfall

  const pistolSamples=[
    'audio/weapons/pistol/gunshot.wav',
    'audio/weapons/pistol/gunshot2.wav',
    'audio/weapons/pistol/gunshot3.wav',
    'audio/weapons/pistol/gunshot4.wav'
  ]
  const voicesPerSample=7
  const shotgunRotationPeriod=14
  const missionAmbienceVolume=.55
  const missionAmbienceOverlap=1.25
  const footstepSamples=[
    'audio/moving/step.mp3',
    'audio/moving/step2.mp3',
    'audio/moving/step3.mp3'
  ]
  const harvestSamples={
    wood:[
     'audio/gathering/choping/chop.wav',
     'audio/gathering/choping/chop2.wav',
     'audio/gathering/choping/chop3.wav',
     'audio/gathering/choping/chop4.wav'
    ],
    mineral:[
     'audio/gathering/mining/mining.wav',
     'audio/gathering/mining/mining2.wav',
     'audio/gathering/mining/mining3.wav',
     'audio/gathering/mining/mining4.wav'
    ]
  }
  // WAV durations in seconds. Use these while the browser is loading metadata.
  const pistolReloadSamples=[
    ['audio/weapons/pistol/reload.wav',1.575941],
    ['audio/weapons/pistol/reload2.wav',1.695420],
    ['audio/weapons/pistol/reload3.wav',1.645442],
    ['audio/weapons/pistol/reload4.wav',1.535102]
  ]

  function createCoreAudio(game, modules, env) {
    const audioRandom=env.audioRandom ?? (()=>modules.coreRandom.audio())
    const nextSampleVoice=pistolSamples.map(()=>0)
    let casingVoices=[]
    let dryClick,selectorClick,blastSound,throwSound
    const mosinActions={}
    let nextCasingVoice=0
    let reloadSamples=[]
    let selectedReload,mp5Magazine
    const harvestVoices={wood:[],mineral:[]}
    let footstepVoices=[]
    let ambienceStandby
    let ambienceFade=null
    let ambiencePlaying=false
    let ambienceFadeFailed=false
    function bindMusic(){
      env.window.addEventListener?.('pointerdown',enableStationMusic)
      env.window.addEventListener?.('keydown',enableStationMusic)
    }

    function syncStationMusic(){
     if(!game.audio.stationMusicStarted)return
     if(game.save.settings.stationMusicMuted===true||game.mission.loading||game.mission.active||env.document.hidden)game.audio.stationMusic.pause()
     else if(game.audio.stationMusic.paused)game.audio.stationMusic.play().catch(()=>{})
    }

    function enableStationMusic(){
     if(game.save.settings.stationMusicMuted===true)return
     if(!game.audio.stationMusicStarted){
      game.audio.stationMusicStarted=true
      game.audio.stationMusic=new env.Audio('audio/Ashes in the Loop.mp3')
      game.audio.stationMusic.loop=true
      game.audio.stationMusic.volume=.4
     }
     syncStationMusic()
    }

    function toggleStationMusic(){
     game.save.settings.stationMusicMuted=game.save.settings.stationMusicMuted!==true
     if(game.save.settings.stationMusicMuted)syncStationMusic()
     else enableStationMusic()
     modules.coreStorage.persist()
    }

    function prepareMissionBackground(){
      game.audio.missionAmbience=new env.Audio('audio/wind-loop.wav')
      ambienceStandby=new env.Audio('audio/wind-loop.wav')
      game.audio.missionAmbience.volume=missionAmbienceVolume
      ambienceStandby.volume=0
      for(const voice of [game.audio.missionAmbience,ambienceStandby]){
        voice.preload='auto'
        // Native looping is a fallback if the other voice cannot start in time.
        voice.loop=true
        voice.load()
      }
    }

    function cancelAmbienceFade(){
      ambienceFade=null
      ambienceStandby.pause()
      ambienceStandby.currentTime=0
      ambienceStandby.volume=0
      game.audio.missionAmbience.volume=missionAmbienceVolume
    }

    function syncMissionBackground(playing){
      if(!game.audio.missionAmbience)return
      const audible=playing&&game.save.settings.missionAmbienceMuted!==true
      if(audible===ambiencePlaying)return
      ambiencePlaying=audible
      if(audible){
        ambienceFadeFailed=false
        game.audio.missionAmbience.play().catch(()=>{})
        if(ambienceFade){
          const fade=ambienceFade
          ambienceStandby.play().catch(()=>{
            if(ambienceFade===fade){cancelAmbienceFade();ambienceFadeFailed=true}
          })
        }
      }else{
        game.audio.missionAmbience.pause()
        ambienceStandby.pause()
      }
    }

    function startAmbienceFade(overlap){
      const outgoing=game.audio.missionAmbience,incoming=ambienceStandby
      const fade={requestedAt:outgoing.currentTime,start:null,duration:overlap}
      ambienceFade=fade
      incoming.currentTime=0
      incoming.volume=0
      incoming.play().then(()=>{
        if(ambienceFade!==fade)return
        if(!ambiencePlaying)incoming.pause()
        fade.start=outgoing.currentTime
        fade.duration=Math.min(overlap,Math.max(.02,outgoing.duration-fade.start))
      }).catch(()=>{
        if(ambienceFade!==fade)return
        cancelAmbienceFade()
        ambienceFadeFailed=true
      })
    }

    function finishAmbienceFade(){
      const outgoing=game.audio.missionAmbience
      game.audio.missionAmbience=ambienceStandby
      ambienceStandby=outgoing
      game.audio.missionAmbience.volume=missionAmbienceVolume
      cancelAmbienceFade()
    }

    function updateMissionBackground(){
      if(!ambiencePlaying)return
      const outgoing=game.audio.missionAmbience
      if(outgoing.paused||!Number.isFinite(outgoing.duration)||outgoing.duration<=0)return
      const overlap=Math.min(missionAmbienceOverlap,outgoing.duration/3)
      if(!ambienceFade){
        if(outgoing.duration-outgoing.currentTime>overlap){ambienceFadeFailed=false;return}
        if(!ambienceFadeFailed)startAmbienceFade(overlap)
        return
      }
      const fade=ambienceFade
      if(fade.start===null)return
      // Use the media clock rather than frame timing so both volumes follow actual playback.
      const wrapped=outgoing.currentTime<fade.start||fade.start<fade.requestedAt
      const progress=wrapped?1:Math.max(0,Math.min(1,(outgoing.currentTime-fade.start)/fade.duration))
      outgoing.volume=missionAmbienceVolume*Math.cos(progress*Math.PI/2)
      ambienceStandby.volume=missionAmbienceVolume*Math.sin(progress*Math.PI/2)
      if(progress>=1)finishAmbienceFade()
    }

    function resetMissionBackground(){
      if(!game.audio.missionAmbience)return
      ambiencePlaying=false
      ambienceFadeFailed=false
      game.audio.missionAmbience.pause()
      game.audio.missionAmbience.currentTime=0
      cancelAmbienceFade()
    }

    function toggleMissionAmbience(){
     game.save.settings.missionAmbienceMuted=game.save.settings.missionAmbienceMuted!==true
     syncMissionAmbience()
     modules.coreStorage.persist()
    }

    const fireVoices=new Map()

    function syncMissionAmbience(){
     const playing=game.mission.active&&!modules.coreSimulation.paused()&&!env.document.hidden
     if(playing&&fireVoices.size){
      for(const {sound,until} of fireVoices.values()){
       sound.volume=.48*Ashfall.clamp((until-game.mission.time)/1.5,0,1)**2
      }
     }
     if(playing===game.audio.missionAmbiencePlaying){
      syncMissionBackground(playing)
      updateMissionBackground()
      return
     }
     game.audio.missionAmbiencePlaying=playing
     if(playing){
      if(!game.audio.missionAmbience){
       prepareMissionBackground()
       game.audio.shotgunVoices=Array.from({length:4},()=>new env.Audio('audio/shotgun.mp3'))
       throwSound=new env.Audio('audio/weapons/throw.wav')
       throwSound.volume=.52
       dryClick=new env.Audio('audio/weapons/dry-click.wav')
       dryClick.preload='auto'
       dryClick.volume=.48
       blastSound=new env.Audio("audio/weapons/grenade-blast.wav")
       blastSound.preload="auto"
       blastSound.volume=.72
       selectorClick=new env.Audio('audio/weapons/dry-click.wav')
       selectorClick.preload='auto'
       selectorClick.volume=.24
       selectorClick.preservesPitch=false
       selectorClick.playbackRate=1.65
       for(const name of ['open','close','clip','empty']){
        const sound=new env.Audio('audio/weapons/mosin.wav')
        sound.preload='auto'
        sound.volume=name==='empty'?.43:.64
        mosinActions[name]=sound
       }
       game.audio.shellInsert=new env.Audio('audio/pickup-impact.wav')
       game.audio.shellInsert.volume=.4
       game.audio.shellInsert.playbackRate=.85
       game.audio.splashSound=new env.Audio('audio/casing-splash.wav')
       game.audio.splashSound.volume=.26
       game.audio.soilSounds=Array.from({length:8},()=>new env.Audio('audio/casing-splash.wav'))
       casingVoices=Array.from({length:6},()=>{
        const voice=new env.Audio('audio/weapons/pistol/casing.wav')
        voice.preload='auto'
        return voice
       })
       reloadSamples=pistolReloadSamples.map(([path,duration])=>{
        const sound=new env.Audio(path)
        sound.preload='auto'
        sound.volume=.45
        return {sound,duration}
       })
       const magazine=new env.Audio('audio/weapons/mp5-mag.wav')
       magazine.preload='auto'
       magazine.volume=.45
       mp5Magazine={sound:magazine,duration:1.218}
       harvestVoices.wood=prepareEffectVoices(harvestSamples.wood,1,.75)
       // Pickaxe hits can arrive before a longer sample finishes at high tool levels.
       harvestVoices.mineral=prepareEffectVoices(harvestSamples.mineral,3,.75)
       footstepVoices=prepareEffectVoices(footstepSamples,3,.35)
       game.audio.pickupSound=new env.Audio('audio/pickup-impact.wav')
       game.audio.pickupSound.preload='auto'
       game.audio.pickupSound.volume=.75
       game.audio.pickupSound.load()
       game.audio.hitVoices=prepareEffectVoices(['audio/damage/hit.wav'],4,.5)[0].voices
       // Keep enough voices for the full tail during sustained fire.
       game.audio.pistolVoices=pistolSamples.flatMap(sample=>Array.from({length:voicesPerSample},()=>{
        const voice=new env.Audio(sample)
        voice.preload='auto'
        voice.volume=.34
        return voice
       }))
      }
      syncMissionBackground(true)
      for(const {sound,born} of fireVoices.values()){
       sound.currentTime=game.mission.time-born
       sound.play().catch(()=>{})
      }
      if(game.player.weapon.reload&&weaponDefinition(game.player).reloadType==='magazine')playPistolReload()
     }else{
      syncMissionBackground(false)
      game.audio.splashSound.pause()
      for(const voice of game.audio.soilSounds)voice.pause()
      for(const voice of casingVoices)voice.pause()
      if(game.audio.reloadSound)game.audio.reloadSound.pause()
      for(const variants of [...Object.values(harvestVoices),footstepVoices]){
       for(const {voices} of variants)for(const voice of voices)voice.pause()
      }
      if(game.audio.pickupSound)game.audio.pickupSound.pause()
      for(const voice of game.audio.pistolVoices)voice.pause()
      for(const voice of game.audio.shotgunVoices)voice.pause()
      game.audio.shellInsert.pause()
      throwSound.pause()
      for(const {sound} of fireVoices.values())sound.pause()
      dryClick.pause()
      blastSound.pause()
      selectorClick.pause()
      for(const sound of Object.values(mosinActions))sound.pause()
      for(const voice of game.audio.hitVoices)voice.pause()
     }
    }

    function prepareEffectVoices(samples,voiceCount,volume){
     return samples.map(path=>({
      next:0,
      voices:Array.from({length:voiceCount},()=>{
       const voice=new env.Audio(path)
       voice.preload='auto'
       voice.volume=volume
       return voice
      })
     }))
    }

    function playEffectVariant(variants){
     if(!variants.length)return
     const variant=variants[Math.floor(audioRandom()*variants.length)]
     const voice=variant.voices[variant.next]
     variant.next=(variant.next+1)%variant.voices.length
     voice.currentTime=0
     voice.play().catch(()=>{})
    }

    function playHarvestImpact(rock){
     playEffectVariant(rock?harvestVoices.mineral:harvestVoices.wood)
    }

    function playFootstep(){
     playEffectVariant(footstepVoices)
    }

    function playEnemyHit(){
     if(!game.audio.hitVoices.length)return
     const voice=game.audio.hitVoices[game.audio.nextHitVoice]
     game.audio.nextHitVoice=(game.audio.nextHitVoice+1)%game.audio.hitVoices.length
     voice.currentTime=0
     voice.play().catch(()=>{})
    }

    function playCasingImpact(speed){
     if(!casingVoices.length)return
     const voice=casingVoices[nextCasingVoice]
     nextCasingVoice=(nextCasingVoice+1)%casingVoices.length
     voice.volume=Math.min(.32,.08+speed*.004)
     voice.currentTime=0
     voice.play().catch(()=>{})
    }

    function playPistolReload(){
     if(!selectedReload)return
     const {sound,duration}=selectedReload
     const length=Number.isFinite(sound.duration)&&sound.duration>0?sound.duration:duration
     const rate=length/game.player.weapon.reloadDuration
     sound.currentTime=(game.player.weapon.reloadDuration-game.player.weapon.reload)*rate
     sound.playbackRate=rate
     sound.play().catch(()=>{})
    }

    function startPistolReload(){
     if(!reloadSamples.length)return
     stopPistolReload()
     selectedReload=weaponDefinition(game.player).partialReloadSound==='mp5'&&game.player.weapon.ammo>0?mp5Magazine:reloadSamples[Math.floor(audioRandom()*reloadSamples.length)]
     game.audio.reloadSound=selectedReload.sound
     playPistolReload()
    }

    function stopPistolReload(){
     game.audio.reloadSound?.pause()
     selectedReload=undefined
    }

    function playMosinAction(name){
     const sound=mosinActions[name]
     sound.currentTime=0
     sound.play().catch(()=>{})
    }

    function playThrow(){
     throwSound.currentTime=0
     throwSound.play().catch(()=>{})
    }

    function stopMolotov(id){
     fireVoices.get(id)?.sound.pause()
     fireVoices.delete(id)
    }

    function playMolotov(id,born,duration){
     const sound=new env.Audio('audio/weapons/molotov/molotov.wav')
     fireVoices.set(id,{sound,born,until:born+duration})
     sound.volume=.48
     sound.play().catch(()=>{})
    }

    function playBlast(){
     blastSound.currentTime=0
     blastSound.play().catch(()=>{})
    }

    function playSelector(){
     selectorClick.currentTime=0
     selectorClick.play().catch(()=>{})
    }

    function playDryClick(){
     const definition=weaponDefinition(game.player)
     if(definition.action==='bolt')return playMosinAction('empty')
     dryClick.currentTime=0
     dryClick.playbackRate=definition.dryPitch??1
     dryClick.preservesPitch=false
     dryClick.play().catch(()=>{})
    }

    function playGunshot(){
     const definition=weaponDefinition(game.player)
     let voice
     if(definition.shotSound==='shotgun'){
      voice=game.audio.shotgunVoices[game.audio.nextPistolVoice%game.audio.shotgunVoices.length]
      voice.preservesPitch=true
      voice.playbackRate=1
      voice.volume=.45
     }else{
      const sample=Math.floor(audioRandom()*pistolSamples.length)
      const next=nextSampleVoice[sample]
      voice=game.audio.pistolVoices[sample*voicesPerSample+next]
      voice.preservesPitch=definition.shotPitch===1
      voice.playbackRate=definition.shotPitch
      nextSampleVoice[sample]=(next+1)%voicesPerSample
     }
     game.audio.nextPistolVoice=(game.audio.nextPistolVoice+1)%shotgunRotationPeriod
     voice.currentTime=0
     voice.play().catch(()=>{})
    }

    return {
      bindMusic,
      syncStationMusic,
      enableStationMusic,
      toggleStationMusic,
      toggleMissionAmbience,
      syncMissionAmbience,
      resetMissionBackground,
      playGunshot,
      playSelector,
      playBlast,
      playThrow,
      playMolotov,stopMolotov,
      playMosinAction,
      playDryClick,
      playHarvestImpact,
      playFootstep,
      playEnemyHit,
      playCasingImpact,
      startPistolReload,
      stopPistolReload
    }
  }

  Object.assign(Ashfall, { createCoreAudio })
})(window.Ashfall)
