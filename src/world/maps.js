(function (Ashfall) {
  'use strict'

  const {expeditionMaps,zones,validLocationId}=Ashfall

  function createMapInstance(definition,id,seed){
    if(!definition||typeof definition.id!=='string'||!definition.id||typeof definition.type!=='string'||!definition.type||
      !Number.isInteger(definition.region)||definition.region<0||definition.region>=zones.length||!Number.isInteger(definition.generatorVersion)||definition.generatorVersion<1||
      !Number.isInteger(definition.width)||!Number.isInteger(definition.height)||definition.width<32||definition.height<32||
      !Number.isFinite(definition.exitRadius??0)||(definition.exitRadius??0)<0)throw new Error('Invalid map definition')
    if(!Number.isSafeInteger(id)||id<0||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error('Invalid map identity or seed')
    return {
      id,definitionId:definition.id,type:definition.type,region:definition.region,
      width:definition.width,height:definition.height,generatorVersion:definition.generatorVersion,exitRadius:definition.exitRadius??0,
      seed,terrainSeed:null,detailSeed:null,status:'idle',tick:0,spawn:null,exit:null,nextEntityId:1,
      cooperative:false,players:Object.create(null),npcs:[],enemies:[],obstacles:[],crates:[],roads:[],lakes:[],
      radiationZones:[],exitDecor:[],craters:[],remains:[]
    }
  }

  function createWorldMaps(game,modules,env){
    let nextId=game.world.id+1
    function begin(definition,seed){
      if(game.mission.active||game.world.status==='active'||game.world.status==='loading')throw new Error('Close the current map before opening another')
      const mapSeed=seed===undefined?(game.world.seed+1+Math.floor(env.random()*4294967294))>>>0:seed
      const world=createMapInstance(definition,nextId,mapSeed)
      nextId++
      world.status='loading'
      game.world=world
      game.mission.region=world.region
      game.localPlayerId=null
      modules.worldSpatial.reset()
      return world
    }

    function beginExpedition(region,seed){
      const definition=expeditionMaps[region]
      if(!definition)throw new Error('Unknown expedition region: '+region)
      return begin(definition,seed)
    }

    // Only locations explicitly opened by a persistent ID receive checkpoints.
    // Existing expeditions continue to create a fresh ephemeral map every time.
    function beginPersistent(definition,persistentId,{seed,stateVersion=1}={}){
      if(!validLocationId(persistentId)||!Number.isSafeInteger(stateVersion)||stateVersion<1)throw new Error('Invalid persistent location')
      const saved=modules.coreStorage.readLocation(persistentId)
      if(saved&&(saved.definitionId!==definition?.id||saved.generatorVersion!==definition.generatorVersion||
        saved.stateVersion!==stateVersion||(seed!==undefined&&seed!==saved.seed)))throw new Error('Persistent location requires an explicit migration')
      const world=begin(definition,saved?.seed??seed)
      world.persistentId=persistentId
      world.locationStateVersion=stateVersion
      world.locationRevision=saved?.revision??0
      world.locationState=saved?.state??{}
      return world
    }

    function checkpointLocation(){
      const world=game.world
      if(world.status!=='active'||!world.persistentId)return false
      const revision=modules.coreStorage.commitLocation({id:world.persistentId,definitionId:world.definitionId,
        seed:world.seed,generatorVersion:world.generatorVersion,stateVersion:world.locationStateVersion,state:world.locationState},world.locationRevision)
      if(revision===null)return false
      world.locationRevision=revision
      return true
    }

    function activate(){
      if(game.world.status!=='loading')throw new Error('Map is not loading')
      game.world.status='active'
    }
    function close(){
      modules.coreCommandQueue.clear()
      game.world.status='closed'
    }
    return {begin,beginExpedition,beginPersistent,checkpointLocation,activate,close}
  }

  Object.assign(Ashfall,{createMapInstance,createWorldMaps})
})(window.Ashfall)
