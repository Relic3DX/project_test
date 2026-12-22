(function (Ashfall) {
  'use strict'

  const { createEnemy, createRock, createStation, createCrate, createSupply, createTree, near, legacyObjectSeedV1 } = Ashfall

  function createWorldGenerator(game, modules, env) {
    function placeExitSupplies(){
     // Pack the supplies beyond the flare, along the nearest world boundary.
     const {width,height,exit}=game.world
     const edgeX=Math.min(exit.x,width-exit.x)<Math.min(exit.y,height-exit.y)
     const sign=(edgeX?exit.x-width/2:exit.y-height/2)<0?-1:1
     // Keep the loose tarp in front and the barrel on the outer flank.
     const layout=sign>0
      ? [['wood',12,-20],['barrel',25,-21],['olive',23,-6]]
      : [['wood',14,-9],['barrel',28.5,6],['olive',14,6]]
     game.world.exitDecor=layout.map(([supply,depth,side])=>createSupply({
      x:game.world.exit.x+(edgeX?sign*depth:side),y:game.world.exit.y+(edgeX?side:sign*depth)
     },supply,game))
    }

    function* generateMap({collisionOnly=false}={}){
     const {width,height,region}=game.world
     if(game.world.type!=='expedition'||game.world.generatorVersion!==1||Math.min(width,height)<320)throw new Error('Unsupported procedural map definition')
     game.random.seed=game.world.seed
     modules.coreRandom.seedMission(game.world.seed)
     game.world.obstacles=[];game.world.crates=[];game.world.enemies=[];game.combat.shots=[];game.world.radiationZones=[];game.world.roads=[]
     const vertical=modules.coreRandom.rnd()<.5
     function road(axis,base){
      const phase=modules.coreRandom.rnd(7),bend=modules.coreRandom.rnd(7),waveLength=130+modules.coreRandom.rnd(135),amp=45+modules.coreRandom.rnd(62)
      const length=axis?height:width,scale=(axis?width:height)/1200
      const path=Array.from({length:length+1},(_,u)=>base+amp*scale*Math.sin(u/waveLength+phase)+18*scale*Math.cos(u/81+bend))
      game.world.roads.push({vertical:axis,path})
     }
     const across=vertical?width:height,along=vertical?height:width
     road(vertical,(375+modules.coreRandom.rnd(450))*(across/1200))
     const crossings=1+Math.floor(modules.coreRandom.rnd(3))
     for(let i=0;i<crossings;i++)road(!vertical,(260+(i+.15+modules.coreRandom.rnd(.7))*680/crossings)*(along/1200))
     const startU=modules.coreRandom.rnd()<.5?90:along-90
     game.world.spawn=modules.worldRoads.roadPoint(game.world.roads[0],startU)
     Object.assign(game.player,game.world.spawn)
     game.world.exit={...modules.worldRoads.roadPoint(game.world.roads[0],along-startU),id:'extraction',kind:'extraction',destination:'station'}
     const side=modules.coreRandom.rnd()<.5?1:-1
     game.world.obstacles.push(createStation(modules.worldRoads.roadPoint(game.world.roads[0],startU,side*66),23,game))
     game.world.crates.push(createCrate(modules.worldRoads.roadPoint(game.world.roads[0],startU+(startU===90?53:-53)),game))
     yield .05
     for(const progress of modules.worldLakes.makeLakes())yield .05+progress*.15
     placeExitSupplies()
     yield .20
     const patches=Array.from({length:16},()=>({x:100+modules.coreRandom.rnd(width-200),y:100+modules.coreRandom.rnd(height-200),rockPatch:modules.coreRandom.rnd()<.23+region*.2}))
     function* place(r,min,cluster=false,bank=r+22){
      for(let n=0;n<400;n++){
       if(n&&n%32===0)yield
       const patch=patches[Math.floor(modules.coreRandom.rnd(patches.length))]
       const a=cluster&&n<18?{x:patch.x+modules.coreRandom.rnd(224)-112,y:patch.y+modules.coreRandom.rnd(224)-112,rockPatch:patch.rockPatch}:{x:35+modules.coreRandom.rnd(width-70),y:35+modules.coreRandom.rnd(height-70)}
       if(a.x<32||a.y<32||a.x>width-32||a.y>height-32||near(game.player,a,min)||near(game.world.exit,a,69))continue
       if(r&&modules.worldRoads.onRoad(a.x,a.y,r+23))continue
       if(modules.worldLakes.byWater(a.x,a.y,bank))continue
       if(game.world.obstacles.some(t=>near(t,a,t.r+r+12))||game.world.crates.some(t=>near(t,a,24+r))||game.world.exitDecor.some(t=>near(t,a,24+r)))continue
       return a
      }
      return null
     }
     for(let i=0;i<4+crossings;i++){
      const a=yield* place(24,160)
      if(a)game.world.obstacles.push(createStation(a,24,game))
      yield .20+.05*(i+1)/(4+crossings)
     }
     const total=215+Math.floor(modules.coreRandom.rnd(80))
     for(let i=0;i<total;i++){
      const r=8+modules.coreRandom.rnd(7),a=yield* place(r,38,true)
      if(a){
       const rock=i===0?true:i===1?false:a.rockPatch??(modules.coreRandom.rnd()<.2+region*.2)
       const ore=rock&&(i===0||modules.coreRandom.rnd()<.33+region*.1)
       const container=rock&&!ore&&region===1&&modules.coreRandom.rnd()<.25
       game.world.obstacles.push(rock?createRock(a,r,ore,container,game):createTree(a,r,game))
      }
      yield .25+.55*(i+1)/total
     }
     // Movement replicas receive the live crates from the authority.
     if(collisionOnly)return
     for(let i=0;i<32;i++){
      const a=yield* place(0,100)
      if(a)game.world.crates.push(createCrate(a,game))
      yield .80+.06*(i+1)/32
     }
     for(let i=0;i<10+region*4;i++){
      const a=yield* place(0,150,false,115)
      if(a&&!modules.worldRoads.onRoad(a.x,a.y,86))game.world.radiationZones.push(modules.worldRadiation.radiationPatch(a,24+modules.coreRandom.rnd(26)))
      yield .86+.06*(i+1)/(10+region*4)
     }
     for(let i=0;i<24+region*9;i++){
      const a=yield* place(0,165)
      if(a)modules.entitiesActors.register(createEnemy(a,region,modules.coreRandom.rnd(7),game))
      yield .92+.08*(i+1)/(24+region*9)
     }
     game.world.terrainSeed=game.random.seed
    }

    // Keep the version-1 object sequence even when landscape is never rendered.
    function* finishObjects(){
     const seedWork=legacyObjectSeedV1(game,modules)
     let step=seedWork.next()
     while(!step.done){yield step.value*.5;step=seedWork.next()}
     game.random.seed=step.value
     for(let i=0;i<game.world.obstacles.length;i++){
      if(i%8===0)yield .5+.5*i/game.world.obstacles.length
      const t=game.world.obstacles[i]
      t.variant=Math.floor(modules.coreRandom.rnd(100));t.height=Math.floor(t.r*5+modules.coreRandom.rnd(24))
      if(t.kind==='tree')modules.entitiesTrees.assignTree(t)
     }
     game.world.detailSeed=game.random.seed
    }

    return {
      finishObjects,
      placeExitSupplies,
      generateMap
    }
  }

  Object.assign(Ashfall, { createWorldGenerator })
})(window.Ashfall)
