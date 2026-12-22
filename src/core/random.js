(function (Ashfall) {
  'use strict'

  const nextSeed=seed=>(Math.imul(seed,1664525)+1013904223)>>>0
  function createRandom(seed){
    const random=(n=1)=>{seed=nextSeed(seed);return seed/4294967296*n}
    random.getSeed=()=>seed
    return random
  }

  function createCoreRandom(game, modules, env) {
    const stream=key=>(n=1)=>{game.random[key]=nextSeed(game.random[key]);return game.random[key]/4294967296*n}
    const rnd=stream('seed'),gameplay=stream('gameplaySeed'),ai=stream('aiSeed')
    const effects=stream('effectsSeed'),weather=stream('weatherSeed'),audio=stream('audioSeed')

    function seedMission(seed){
      game.random.gameplaySeed=(seed^0x9e3779b9)>>>0
      game.random.aiSeed=(seed^0x243f6a88)>>>0
      game.random.effectsSeed=(seed^0x85ebca6b)>>>0
      game.random.weatherSeed=(seed^0xc2b2ae35)>>>0
      game.random.audioSeed=(seed^0x27d4eb2f)>>>0
    }
    return {rnd, gameplay, ai, effects, weather, audio, seedMission}
  }

  Object.assign(Ashfall, { createRandom, createCoreRandom })
})(window.Ashfall)
