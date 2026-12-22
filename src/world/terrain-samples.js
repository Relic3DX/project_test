(function (Ashfall) {
  'use strict'

  const {grasses,createRandom}=Ashfall
  const grassSamples=13500

  // Frozen generation-version-1 sampling order. Both headless map generation
  // and the terrain painter use the same samples.
  function* sampleGrassV1(game,modules,rnd,drawRect=()=>{},addGrass=()=>{}){
   const {width:mapWidth,height:mapHeight,region}=game.world
   const phase=rnd(6.28),offset=rnd(6.28)
   const flowers=[['#ffdda0','#fff3d4','#c9adf5'],['#e3ceff','#bde3f7','#ffe3aa'],['#f7bc70','#ff9362','#f8ddad']][region]
   for(let i=0;i<grassSamples;i++){
    if(i%64===0)yield i
    const u=rnd(mapWidth),v=rnd(mapHeight)
    if(modules.worldRoads.onRoad(u,v,20)||modules.worldLakes.byWater(u,v,5))continue
    const x=Math.floor(u-v),y=Math.floor((u+v)/2)
    const patch=Math.sin(u*.045+phase)+Math.sin(v*.063+offset)+Math.cos(x*.023+y*.04)
    if(rnd()>.58+.18*patch-.06*region)continue
    const dry=Math.cos(u*.028+offset)+Math.sin(v*.038+phase)+rnd(1.3)+region*.34
    const kind=dry>1.92?2:patch<-.35?0:rnd()<.16?3:1
    const [stem,tip]=grasses[region][kind]
    const lush=kind===1,seedHead=kind===2,broad=kind===3
    const height=Math.floor((kind===0?2:seedHead?5:3)+rnd(lush?5:3))
    const count=2+Math.floor(rnd(lush?6:4))
    const radius=1+Math.floor(rnd(2+count*.42))
    const bloom=lush&&rnd()<.09
    const color=bloom?flowers[Math.floor(rnd(3))]:tip
    const blades=[]
    drawRect('#182a3055',x-radius,y,2*radius+2,1+Number(height>4))
    for(let j=0;j<count;j++){
     const side=2*j/(count-1)-1
     const root=x+Math.round(side*radius*.65)
     const base=y-Math.floor(rnd(2))
     const h=Math.max(2,Math.round(height*(1-.38*Math.abs(side))* (.68+rnd(.5))))
     const lean=Math.round(side*Math.min(3,h*.52)+rnd(1.2)-.6)
     const split=Math.ceil(h*.45),top=root+lean
     drawRect(stem,root,base-split,1,split)
     for(let k=split;k<h;k++){
      const shift=Math.round(lean*(k-split+1)/(h-split))
      drawRect(stem,root+shift,base-k,broad?2:1,1)
     }
     const head=seedHead&&h>=5&&j%2===0
     const flower=bloom&&j===Math.floor(count/2)
     if(h>=3&&(flower||!bloom)){
      blades.push({x:top,y:base-h,flex:Math.min(1,h/7),width:flower?3:broad?2:1,height:head||flower?2:1})
     }else{
      drawRect(tip,top,base-h,1,1)
     }
    }
    if(blades.length)addGrass({x,y,blades,color,phase:x*.011+y*.006+.32*Math.sin(i),offset:i*.73})
   }
  }

  function* legacyObjectSeedV1(game,modules){
    const {width,height,roads,terrainSeed}=game.world
    const rnd=createRandom(terrainSeed)
    // Version 1 used the RNG after these terrain samples to size objects.
    // Preserve that sequence independently of Canvas and renderer execution.
    const roadSamples=roads.reduce((sum,road)=>sum+road.path.length-1,0)
    const draws=18000*3+(width+height)*2+(4200+22500+36000)*4+roadSamples*6
    for(let i=0;i<draws;i++){
      if(i%4096===0)yield .5*i/draws
      rnd()
    }
    for(const samples of sampleGrassV1(game,modules,rnd))yield .5+.5*samples/grassSamples
    return rnd.getSeed()
  }

  Object.assign(Ashfall,{sampleGrassV1,legacyObjectSeedV1,grassSamples})
})(window.Ashfall)
