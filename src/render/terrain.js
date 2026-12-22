(function (Ashfall) {
  'use strict'

  const { pressure, centerX, centerY, viewW, createRandom, radiationColors, sampleGrassV1, grassSamples } = Ashfall

  function createRenderTerrain(game, modules, env) {
    const { line } = modules.isoPrimitives
    const radiationTiles=new WeakMap()

    function radiationTile(patch){
     if(radiationTiles.has(patch))return radiationTiles.get(patch)
     const tile=env.document.createElement('canvas')
     tile.width=patch.width;tile.height=patch.height
     const ctx=tile.getContext('2d')
     for(let i=0;i<patch.colors.length;i++){
      if(!patch.colors[i])continue
      ctx.fillStyle=radiationColors[patch.colors[i]]
      ctx.fillRect(i%patch.width,Math.floor(i/patch.width),1,1)
     }
     radiationTiles.set(patch,tile)
     return tile
    }

    function* plantGrass(a,rnd=createRandom(game.world.terrainSeed??game.random.seed)){
     yield* sampleGrassV1(game,modules,rnd,(color,x,y,w,h)=>{
      a.fillStyle=color;a.fillRect(x,y,w,h)
     },tip=>game.render.grassTips.push(tip))
    }

    function grassBend(t){
     const phase=game.environment.windPhase+t.phase
     const wave=.72*Math.sin(phase)+.28*Math.sin(phase*1.7+t.offset)
     return pressure(game,t.x,t.y)*4+(.21+.34*game.environment.wind)*wave+.45*game.environment.wind*game.environment.flow.x
    }

    function drawGrass(cx,cy,sun){
     for(const t of game.render.grassTips){
      if(Math.abs(t.x-cx)>centerX+6||Math.abs(t.y-cy)>centerY+6)continue
      const bend=grassBend(t)
      if(sun.strength>.06){
       game.render.context.globalAlpha=sun.strength*.64
       line(t.x,t.y,t.x+sun.dx*4+bend,t.y+sun.dy*4,'#132035',1.5)
       game.render.context.globalAlpha=1
      }
      game.render.context.fillStyle=t.color
      for(const blade of t.blades){
       // Fractional pixel positions let the tip ease between adjacent pixels.
       game.render.context.fillRect(blade.x+bend*blade.flex-(blade.width>>1),blade.y+1-blade.height,blade.width,blade.height)
      }
     }
    }

    const snowDetails=[]
    function exposedDetails(cx,cy){
     if(!game.environment.snow)return
     game.render.context.save()
     game.render.context.globalAlpha=game.environment.snow*.84
     for(const [x,y,w,h,color] of snowDetails){
      if(Math.abs(x-cx)>centerX+5||Math.abs(y-cy)>centerY+5)continue
      game.render.context.fillStyle=color
      game.render.context.fillRect(x,y,w,h)
     }
     game.render.context.restore()
    }

    function* groundDetails(){
     snowDetails.length=0
     let exposed=true
     const ctx=game.render.terrainCanvas.getContext('2d')
     const rnd=createRandom(game.world.detailSeed??game.random.seed)
     const total=2300+game.world.obstacles.length
     function pixel(x,y,w,h,color){
      ctx.fillStyle=color
      const u=Math.round(x-y),v=Math.round((x+y)*.5)
      ctx.fillRect(u,v,w,h)
      if(exposed)snowDetails.push([u,v,w,h,color])
     }
     function land(x,y){
      return x>9&&y>9&&x<game.world.width-9&&y<game.world.height-9&&!modules.worldLakes.byWater(x,y,2)
     }
     for(let i=0;i<2300;i++){
      if(i%32===0)yield i/total
      const x=rnd(game.world.width),y=rnd(game.world.height)
      if(!land(x,y))continue
      if(i%3){
       const count=i%7===0?3:i%5===0?2:1
       for(let j=0;j<count;j++){
       const u=x+j*3,v=y+(j===1?-2:0)
       const n=1+Math.floor(rnd(3))
       pixel(u,v,n+1,2,'#26282d96')
       pixel(u,v-1,n,1,['#777269','#938879','#585c55'][i%4%3])
       if(n===3)pixel(u,v-1,1,1,'#afa28b')
       }
      }else{
       if(i%4===0)continue
       const color=['#785434','#916b45','#60452f','#49372c'][Math.floor(rnd(4))]
       const a=rnd(6.28),n=3+Math.floor(rnd(4))
       for(let j=0;j<n;j++){
        const u=x+j*Math.cos(a),v=y+j*Math.sin(a)
        pixel(u+1,v+1,2,1,'#221b1d85')
        pixel(u,v,2,1,color)
        if(j===3&&i%2)pixel(u+1,v-1,2,1,color)
       }
      }
     }
     exposed=false
     for(let i=0;i<game.world.obstacles.length;i++){
      if(i%16===0)yield (2300+i)/total
      const t=game.world.obstacles[i]
      if(t.kind!=='tree'||!t.species||t.species==='snag')continue
      for(let i=0;i<7;i++){
       const a=rnd(6.28),d=4+rnd(t.radius)
       const x=t.x+Math.cos(a)*d,y=t.y+Math.sin(a)*d
       if(!land(x,y))continue
       pixel(x,y,2,1,t.leaves[1])
       pixel(x,y-1,i%2+1,1,t.leaves[2+i%2]+'bf')
      }
     }
    }

    function* landscape(rnd=createRandom(game.world.terrainSeed??game.random.seed)){
     game.render.grassTips=[]
     const {width,height}=game.world
     const backgroundSamples=18000,edgeSamples=width+height,coarseSamples=4200,smallSamples=22500,fineSamples=36000
     const total=backgroundSamples+edgeSamples+coarseSamples+smallSamples+game.world.roads.reduce((sum,road)=>sum+road.path.length-1,0)+fineSamples+grassSamples
     let completed=0
     const tile=env.document.createElement('canvas')
     tile.width=width+height+viewW;tile.height=Math.ceil((width+height)/2)+2*centerY
     const a=tile.getContext('2d')
     a.translate(height+centerX,centerY)
     a.fillStyle=['#244552','#213d50','#25273b'][game.world.region];a.fillRect(-height-centerX,-centerY,tile.width,tile.height)
     for(let i=0;i<backgroundSamples;i++){
      if(i%128===0)yield (completed+i)/total
      a.fillStyle=i%3?'#8aced322':'#0a1d2e33'
      a.fillRect(rnd(tile.width)-height-centerX,rnd(tile.height)-centerY,3+rnd(26),1)
     }
     completed+=backgroundSamples
     for(let x=-height;x<width;x++){
      if((x+height)%128===0)yield (completed+x+height)/total
      const h=Math.ceil(Math.min(width-x/2,height+x/2))
      a.fillStyle=x<0?'#523f40':'#302d39';a.fillRect(x,h,1,18+rnd(6))
      a.fillStyle='#131c3088';a.fillRect(x,h,1,rnd(18))
     }
     completed+=edgeSamples
     a.save();a.transform(1,.5,-1,.5,0,0)
     a.beginPath();a.rect(0,0,width,height);a.clip()
     a.fillStyle=['#516946','#495f5b','#775546'][game.world.region];a.fillRect(0,0,width,height)
     function* scatter(n,w,h,cols){
      for(let i=0;i<n;i++){
       if(i%128===0)yield (completed+i)/total
       a.fillStyle=cols[i%cols.length];a.fillRect(rnd(width),rnd(height),rnd(w),rnd(h))
      }
      completed+=n
     }
     yield* scatter(coarseSamples,69,55,['#132c342a','#bcb44f21','#172f3621'])
     yield* scatter(smallSamples,14,9,['#d2b36022','#111e2c29'])
     for(const road of game.world.roads){
      a.save();if(road.vertical)a.transform(0,1,1,0,0,0)
      for(let i=0;i<road.path.length-1;i++){
       if(i%64===0)yield (completed+i)/total
       let y=road.path[i]
       a.fillStyle='#342d2977';a.fillRect(i,y-17-rnd(4),1,38+rnd(5))
       a.fillStyle=['#947553','#737374','#ab7352'][game.world.region];a.fillRect(i,y-15-rnd(3),1,31+rnd(3))
       for(let j of [-9,7]){
        a.fillStyle='#372f3277';a.fillRect(i,y+j,1,3+rnd(2))
        a.fillStyle='#efd48955';a.fillRect(i,y+j+4,1,1)
       }
      }
      completed+=road.path.length-1
      a.restore()
     }
     yield* scatter(fineSamples,5,3,['#e2cb8e55','#23323855','#2326314a'])
     a.restore()
     for(const samples of plantGrass(a,rnd))yield (completed+samples)/total
     return tile
    }

    return {
      radiationTile,
      exposedDetails,
      groundDetails,
      plantGrass,
      grassBend,
      drawGrass,
      landscape
    }
  }

  Object.assign(Ashfall, { createRenderTerrain })
})(window.Ashfall)
