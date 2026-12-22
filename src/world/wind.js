(function (Ashfall) {
  'use strict'

  // Meteorological bearing is the source. Project the opposite vector onto the map.
  function windVector(degrees){
    const angle=degrees*Math.PI/180
    const dx=-Math.sin(angle),dy=Math.cos(angle)
    const x=dx-dy,y=(dx+dy)/2,len=Math.hypot(x,y)
    return {x:x/len,y:y/len}
  }

  function weatherFlow({air,type,at}){
    return air&&typeof type!=='number'?windVector(air.direction+air.turn*(at%1)):{x:-1,y:0}
  }

  function createWorldWind(game, modules, env) {
    function updateWind(dt){
     const target=modules.worldClimate.climateWind(game.environment.weather)
     const a=game.environment.weather.air
     game.environment.wind=a&&dt>0?game.environment.wind+(target-game.environment.wind)*(1-Math.exp(-dt*5)):target
     game.environment.flow=weatherFlow(game.environment.weather)
     const distance=dt*(.26+game.environment.wind*.96)
     game.environment.driftX+=game.environment.flow.x*distance
     game.environment.driftY+=game.environment.flow.y*distance
     game.environment.windPhase+=dt*(.85+game.environment.wind*3.4)
     game.environment.galeDrift+=dt*modules.worldClimate.weatherAmount('wind',4)
    }

    return {
      windVector,
      updateWind
    }
  }

  Object.assign(Ashfall, { createWorldWind, weatherFlow })
})(window.Ashfall)
