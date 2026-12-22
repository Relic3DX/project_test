(function (Ashfall) {
  'use strict'

  const { zones, createModules, createMapInstance, expeditionMaps } = Ashfall

  function createSimulationState(){
    const game={
      localPlayerId:null,
      save:null,
      mission:{
        region:0,
        active:false,
        loading:false,
        time:0,
        get exitRadius(){return game.world.exitRadius},
        set exitRadius(value){game.world.exitRadius=value},
        adminProfile:null,
        adminOverrides:null
      },
      world:createMapInstance(expeditionMaps[0],0,0),
      environment:{
        weather:undefined,
        overrides:zones.map(()=>null),
        wetness:0,
        snow:0,
        wind:0,
        windPhase:0,
        galeDrift:0,
        flow:{x:-1,y:0},
        driftX:0,
        driftY:0,
        rain:[],
        hailstones:[],
        flakes:[],
        windLeaves:[],
        gusts:[],
        tracks:[],
        lastStep:undefined,
        footSide:undefined,
        puddles:[],
        manualStrike:null,
        stormStrike:null,
        lastFlashCycle:null
      },
      combat:{
        shots:[],
        throwables:[],
        blasts:[],
        fires:[],
        fallenEnemies:[]
      },
      input:Ashfall.createPlayerInput(),
      navigation:{
        mapOpen:false,
        pins:[],
        surveyPoints:[],
        lastSurvey:null
      },
      harvesting:{target:undefined,progress:0,requestedTargetId:null},
      random:{seed:21,gameplaySeed:1,effectsSeed:2,weatherSeed:3,audioSeed:4,aiSeed:5},
      settings:{get fireModes(){return game.save.settings.fireModes}}
    }

    return game
  }

  function initializeClimate(game,modules){
    game.random.weatherSeed=game.save.world.skySeed
    modules.systemsWeather?.initialize()
    const worldTime=modules.coreClock.worldSeconds()
    game.save.world.climates=zones.map((_,i)=>modules.worldClimate.loadClimate(game.save.world.climates?.[i],i,worldTime))
  }

  // A fresh offline expedition using the same map, player and 60 Hz rules.
  function createSimulation({region=0,seed,save,cooperative=false}){
    if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Expected a 32-bit map seed')
    const game=createSimulationState()
    game.save=save?Ashfall.cloneSaveState(save):Ashfall.normalizeSave({})
    game.save.world.skySeed??=seed
    const modules=Ashfall.createSimulationModules(game)
    initializeClimate(game,modules)
    modules.systemsExpedition.startSimulation(region,seed)
    if(cooperative)game.world.coopStart=true
    return {game,modules}
  }

  function createGameState(env) {
    const query=selector=>env.document.querySelector(selector)
    const createCanvas=()=>env.document.createElement('canvas')
    const canvas=query('canvas')
    const hudCanvas=query('#overlay')
    const combatFloor=createCanvas()
    const shadowMap=createCanvas()
    const lightCanvas=createCanvas()
    const lampCanvas=createCanvas()
    const fogCanvas=createCanvas()

    const game=createSimulationState()
    Object.assign(game,{
      effects:{
        debris:[],
        chips:[],
        muzzleFlash:0,
        scorchMarks:[]
      },
      render:{
        canvas,
        context:canvas.getContext('2d'),
        hudCanvas,
        hudContext:hudCanvas.getContext('2d'),
        hudScale:1,
        terrainCanvas:undefined,
        grassTips:[],
        combatFloor,
        combatFloorContext:combatFloor.getContext('2d'),
        pendingDecals:[],
        fogCanvas,
        fogContext:fogCanvas.getContext('2d'),
        shadowMap,
        shadowContext:shadowMap.getContext('2d'),
        lightCanvas,
        lightContext:lightCanvas.getContext('2d'),
        lampCanvas,
        lampContext:lampCanvas.getContext('2d'),
        sightMask:createCanvas(),
        sightMaskUsesLamp:undefined,
        landingPaint:undefined,
        exitRing:[],
        winterGround:undefined,
        mistTiles:undefined,
        cloudTile:undefined,
        showOcclusionBounds:false
      },
      audio:{
        missionAmbience:undefined,
        missionAmbiencePlaying:false,
        stationMusic:undefined,
        stationMusicStarted:false,
        splashSound:undefined,
        soilSounds:[],
        pistolVoices:[],
        nextPistolVoice:0,
        reloadSound:undefined,
        hitVoices:[],
        nextHitVoice:0,
        pickupSound:undefined,
        shotgunVoices:[],
        shellInsert:undefined
      },
      ui:{
        query,
        dialog:query('dialog'),
        fpsDisplay:query('#fps'),
        tip:undefined,
        tipUntil:0,
        selectedSlot:-1,
        dragSlot:-1
      },
      loop:{lastFrame:0,accumulator:0,fpsStart:null,fpsFrames:0}
    })

    // Keep the existing console helpers for player state and mission loading functional.
    Object.defineProperties(game,{
      p:{get:()=>game.player,set:value=>{game.player=value}},
      active:{get:()=>game.mission.active,set:value=>{game.mission.active=value}},
      loading:{get:()=>game.mission.loading,set:value=>{game.mission.loading=value}},
      time:{get:()=>game.mission.time,set:value=>{game.mission.time=value}}
    })

    const modules=createModules(game,env)
    modules.coreStorage.load()
    game.mission.region=Math.min(2,game.save.profile.task)

    for(let y=-11;y<11;y++)for(let x=-11;x<11;x++){
      const r=Math.hypot(x+.5,y+.5)
      if(r>11)continue
      const turn=Math.atan2(x+.5,-y-.5)/(2*Math.PI)
      game.render.exitRing.push({x:x*3,y:y*3,r,phase:turn<0?turn+1:turn})
    }
    game.save.world.skySeed??=Math.floor(env.random()*4294967296)
    initializeClimate(game,modules)
    return {game,modules}
  }

  Object.assign(Ashfall, { createGameState, createSimulation, createSimulationState })
})(window.Ashfall)
