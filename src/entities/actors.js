(function (Ashfall) {
  'use strict'

  const { createEntity, entityDefinition } = Ashfall

  function createPlayerInput(){
    return {keys:{},mouse:{x:360,y:135,down:false,pressed:false,aiming:false}}
  }

  function createActor(kind, point, state={}, game=Ashfall.session.game) {
    if(entityDefinition({kind})?.group!=='actor')throw new Error('Unknown actor kind: '+kind)
    const maxHp=state.maxHp??state.hp??100
    const hp=state.hp??maxHp
    if(!Number.isFinite(maxHp)||maxHp<=0||!Number.isFinite(hp))throw new Error('Invalid actor health')
    return createEntity(kind,point,{
      damageFlashUntil:0,meleeDamageUntil:0,...state,maxHp,hp:Math.max(0,Math.min(maxHp,hp))
    },game)
  }

  function createEntitiesActors(game,modules) {
    function get(id){
      if(!Number.isSafeInteger(id))return
      const world=game.world
      return world.players[id]??world.enemies.find(actor=>actor.id===id)??world.npcs.find(actor=>actor.id===id)
    }

    function all(){
      const world=game.world
      return [...Object.values(world.players),...world.enemies,...world.npcs]
    }

    function validate(actor){
      if(!actor||entityDefinition(actor)?.group!=='actor'||!Number.isSafeInteger(actor.id)||actor.id<1){
        throw new Error('Invalid actor identity')
      }
    }

    function register(actor){
      const world=game.world
      validate(actor)
      const existing=get(actor.id)
      if(existing===actor)return actor
      if(existing)throw new Error('Duplicate actor ID: '+actor.id)
      if(actor.kind==='player'){
        if(!world.cooperative&&Object.keys(world.players).length)world.cooperative=true
        world.players[actor.id]=actor
      }else if(actor.kind==='enemy')world.enemies.push(actor)
      else world.npcs.push(actor)
      world.nextEntityId=Math.max(world.nextEntityId,actor.id+1)
      return actor
    }

    function setLocalPlayer(actor){
      if(actor==null){
        remove(game.localPlayerId)
        return
      }
      validate(actor)
      if(actor.kind!=='player')throw new Error('Local actor must be a player')
      const existing=get(actor.id)
      if(existing&&existing.kind!=='player')throw new Error('Duplicate actor ID: '+actor.id)
      // Reassigning the console player alias can replace a player snapshot
      // with the same ID. Selecting another player keeps both actors registered.
      if(!existing)register(actor)
      else if(existing!==actor){
        modules.coreCommandQueue.remove(actor.id)
        game.world.players[actor.id]=actor
      }
      game.localPlayerId=actor.id
    }

    Object.defineProperty(game.mission,'extractionProgress',{
      enumerable:true,get:()=>game.player?.extractionProgress??0,
      set:value=>{if(game.player)game.player.extractionProgress=value}
    })
    const stationInput=game.input
    const stationHarvesting=game.harvesting
    Object.defineProperty(game,'harvesting',{
      enumerable:true,get:()=>game.player?.harvesting??stationHarvesting
    })
    Object.defineProperty(game,'input',{
      enumerable:true,get:()=>game.player?.input??stationInput
    })
    Object.defineProperty(game,'player',{
      enumerable:true,get:()=>game.world.players[game.localPlayerId],set:setLocalPlayer
    })

    function remove(id){
      const world=game.world
      const actor=get(id)
      if(!actor)return false
      if(actor.kind==='player'){
        modules.coreCommandQueue.remove(id)
        modules.systemsInteractions.invalidateTarget(actor)
        if(actor.lootTarget)modules.systemsInventory.closeCrate(actor)
        if(actor.harvesting){
          modules.systemsInteractions.resetHeld(actor)
          actor.harvesting.target=null
          actor.input.keys.KeyV=false
        }
        delete world.players[id]
        if(game.localPlayerId===id)game.localPlayerId=null
      }else{
        const collection=actor.kind==='enemy'?world.enemies:world.npcs
        collection.splice(collection.indexOf(actor),1)
      }
      return true
    }

    function resetForMission(){
      modules.coreCommandQueue.clear()
      const world=game.world
      world.cooperative=false
      world.players=Object.create(null)
      world.enemies=[]
      world.npcs=[]
      world.nextEntityId=1
      game.localPlayerId=null
    }

    function removeDeadEnemies(){
      const world=game.world
      for(let i=world.enemies.length-1;i>=0;i--){
        const actor=world.enemies[i]
        if(actor.hp<=0)remove(actor.id)
      }
    }

    return {get,all,register,remove,resetForMission,removeDeadEnemies}
  }

  Object.assign(Ashfall,{createActor,createEntitiesActors,createPlayerInput})
})(window.Ashfall)
