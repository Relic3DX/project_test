(function (Ashfall) {
  'use strict'

  const { ix, createEntity, createRandom } = Ashfall

  function foliage(k,roll){
   return {
    spruce:['#112730','#163b37','#265449','#427357','#86a761'],
    fir:['#122536','#1d3c4a','#305d63','#50817a','#95b59a'],
    pine:['#102832','#1b403e','#29604c','#548051','#aabc62'],
    birch:['#293934','#53632f','#909138','#c0b746','#ffe28c'],
    oak:roll<.45?['#412b31','#733830','#a54c2c','#d47b37','#ffbc5a']:['#192f30','#30492c','#537533','#82a343','#c4ca69'],
    larch:['#482c32','#80382b','#b8552c','#e78432','#ffc35e']
   }[k]
  }

  function leafPalette(t){
    const rnd=createRandom(t.treeSeed)
    rnd()
    return foliage(t.species,rnd())
  }

  const shapes = {
      spruce:[.31,2,.9],fir:[.22,2,.78],pine:[.3,2,.85],oak:[.41,3,.52],
      birch:[.24,1,1.08],larch:[.26,2,1],snag:[.26,2,.34]
     }

  function createTree(point,r,game){
    return createEntity('tree',point,{r},game)
  }

  function createEntitiesTrees(game, modules, env) {
    // Bend the canopy more than the trunk. All trees share the same travelling gust.
    // Species selection varies by district and by grove within the same district.
    function assignTree(t,species){
     const mix=[
      ['spruce','spruce','fir','pine','oak','oak','birch','birch','larch','snag'],
      ['birch','birch','pine','fir','fir','spruce','oak','snag','snag','larch'],
      ['pine','pine','spruce','snag','snag','oak','birch','larch','larch','fir']
     ][game.world.region]
     const grove=Math.sin(t.x*.019)+Math.sin(t.y*.028)+Math.sin(ix(t)*.011)
     t.species=species??mix[modules.coreRandom.rnd()<.62?Math.floor(modules.coreRandom.rnd(mix.length)):Math.floor((grove+3)*1.66)]
     t.treeSeed=Math.floor(modules.coreRandom.rnd(4294967295))
     const shape=shapes[t.species]
     t.radius=Math.min(34,Math.round(t.height*shape[0]*(.87+modules.coreRandom.rnd(.22))))
     t.trunk=shape[1]+(t.height>74?1:0)
     t.flex=shape[2]
     t.leaves=leafPalette(t)
    }

    return {
      assignTree
    }
  }

  Object.assign(Ashfall, { createTree, createEntitiesTrees, foliage, leafPalette, treeSpecies:Object.freeze(Object.keys(shapes)) })
})(window.Ashfall)
