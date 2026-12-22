(function (Ashfall) {
  'use strict'

  function createWorldRoads(game, modules, env) {
    function roadPoint(road,u,offset=0){
     const v=road.path[Math.floor(u)]+offset
     return road.vertical?{x:v,y:u}:{x:u,y:v}
    }

    function onRoad(x,y,margin=18){
     return game.world.roads.some(r=>Math.abs((r.vertical?x:y)-r.path[Math.floor(r.vertical?y:x)])<margin)
    }

    return {
      roadPoint,
      onRoad
    }
  }

  Object.assign(Ashfall, { createWorldRoads })
})(window.Ashfall)
