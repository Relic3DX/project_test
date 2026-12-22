(function (Ashfall) {
  'use strict'

  const entityDefinitions={
    player:{group:'actor',interactions:['revive','searchBody']},
    enemy:{group:'actor'},
    npc:{group:'actor',interactions:['talk']},
    corpse:{group:'remains'},
    tree:{group:'obstacle',harvestItem:'wood',interactions:['harvest']},
    rock:{group:'obstacle',family:'rock',harvestItem:'stone',interactions:['harvest']},
    ore:{group:'obstacle',family:'rock',harvestItem:'ore',interactions:['harvest']},
    container:{group:'obstacle',family:'rock'},
    station:{group:'obstacle'},
    crate:{group:'crate',capacity:4,footprint:{shape:'box',half:5.5},shotRadius:6,sightRadius:6,interactions:['openCrate']},
    supplyWood:{group:'supply',footprint:{shape:'box',half:6},shotRadius:6},
    supplyBarrel:{group:'supply',footprint:{shape:'circle',radius:9/Math.SQRT2},shotRadius:6},
    supplyOlive:{group:'supply',footprint:{shape:'box',half:7.5},shotRadius:7.5}
  }

  const entityDefinition=entity=>entityDefinitions[entity.kind]
  const isObstacle=entity=>entityDefinition(entity)?.group==='obstacle'
  const isRock=entity=>entityDefinition(entity)?.family==='rock'
  const isSupply=entity=>entityDefinition(entity)?.group==='supply'

  // IDs belong to a mission and never consume the generation random stream.
  // The default session also keeps the existing console factories usable.
  function createEntity(kind,point,state={},game=Ashfall.session.game){
    if(!Object.hasOwn(entityDefinitions,kind))throw new Error('Unknown entity kind: '+kind)
    return {...state,id:game.world.nextEntityId++,kind,x:point.x,y:point.y}
  }

  Object.assign(Ashfall, { entityDefinitions, entityDefinition, isObstacle, isRock, isSupply, createEntity })
})(window.Ashfall)
