(function (Ashfall) {
  'use strict'

  const { bloodTones, createRandom } = Ashfall

  function createRenderDecals(game, modules, env) {
    const scorchTiles=new WeakMap()

    function drawDebris({bit,snow,wetness,seed}){
     const random=createRandom(seed)
     const u=bit.y+bit.x/2,v=bit.y-bit.x/2
     const water=modules.worldLakes.byWater(u,v),road=modules.worldRoads.onRoad(u,v)
     const x=Math.round(bit.x)+game.world.height,y=Math.round(bit.y)
     function stamp(dx,dy,w,h,color){
      game.render.combatFloorContext.fillStyle=color
      game.render.combatFloorContext.fillRect(x+dx,y+dy,w,h)
     }
     if(bit.kind==='limb'){
      const side=bit.vx<0?-1:1
      stamp(-5,0,10,2,'#531b28cc')
      for(const [u,v,c] of bit.pixels)stamp(-side*v,Math.round(u*.65)-1,1,1,c)
      return
     }
     if(bit.kind==='leaf'){
      if(!water){
       stamp(0,0,3,1,bit.shade)
       stamp(Math.round(Math.cos(bit.spin)),-1,2,1,bit.color)
      }
      return
     }
     if(bit.pin){
      stamp(-1,0,3,2,'#262424')
      stamp(-1,0,2,1,bit.color);stamp(1,1,1,1,'#928770')
      return
     }
     if(bit.soil){
      if(water||u<0||v<0||u>game.world.width||v>game.world.height)return
      const n=bit.soil
      stamp(-1,0,n+1,2,'#211914aa')
      stamp(-1,-1,n,2,bit.color)
      if(n>1)stamp(0,-1,1,1,'#bd926180')
      stamp(Math.sign(bit.vx)*(n+1),1,1,1,bit.color)
      return
     }
     if(bit.kind==='fragment'){
      stamp(0,1,2,1,'#211d2366')
      stamp(0,0,bit.wood?2:1,1,bit.color)
      return
     }
     if(bit.kind==='magazine'){
      modules.renderActors.drawMagazine(bit,stamp)
      return
     }
     if(bit.kind==='brass'){
      if(bit.casing==='shell'){
       const tilt=Math.sin(bit.spin)>0?1:-1
       stamp(-2,0,5,2,'#24151bd9')
       stamp(-2,0,3,1,'#db4430')
       stamp(0,tilt,2,1,'#9b251e')
       stamp(2,tilt,1,2,'#c39043')
       stamp(2,tilt,1,1,'#ffe493')
       return
      }
      const lean=Math.sin(bit.spin)>0?1:-1
      if(bit.casing==='rifle'||bit.casing==='mosin')stamp(-2,0,1,1,'#94622b')
      if(bit.casing==='mosin'){
       stamp(-3,0,1,2,'#d59b48')
       stamp(1,lean,2,1,'#ffe596')
       stamp(3,lean,1,1,'#a96530')
      }
      stamp(-1,0,3,2,'#241e1ac0')
      stamp(-1,0,2,1,'#b67a31')
      stamp(1,lean,1,1,'#f8ce70')
      stamp(0,0,1,1,'#ffe596')
      return
     }
     const wet=water?1:wetness*(1-snow)
     const r=bit.size
     if(water){
      stamp(-2*r,0,4*r,1,'#93253972')
      stamp(-r,1,2*r,1,'#73112958')
      return
     }
     if(snow>.2){
      stamp(-r-1,-1,2*r+2,3,'#b1294559')
      stamp(-r,-2,2*r,4,'#c322393b')
     }else if(wet>.2){
      stamp(-r-1,-1,2*r+2,3,'#9b182335')
      stamp(Math.sign(bit.vx)*r,1,2,1,'#720e1975')
     }
     const length=Math.round(Math.hypot(bit.vx,bit.vy)*(.018+random()*.047))
     const speed=Math.hypot(bit.vx,bit.vy)||1
     const color=bloodTones[Math.max(0,bit.tone-1)]
     for(let i=0;i<=length;i++){
      const dx=Math.round(i*bit.vx/speed),dy=Math.round(i*bit.vy/speed)
      const width=i<length*.5?r:1
      stamp(dx-width+1,dy,width,1,color+(road?'ed':'cc'))
     }
     if(r===2){
      stamp(-1,-1,3,1,color+'db')
      stamp(-1,1,2,1,'#380e18bb')
      if(!road&&snow<.2)stamp(2,-1,1,1,'#801423b5')
     }
     if(wet>.35)stamp(-1,0,1,1,'#ed827466')
    }

    function scorchTile(mark){
     if(scorchTiles.has(mark))return scorchTiles.get(mark)
     const {point,burnt,seed}=mark,random=createRandom(seed)
     const tile=env.document.createElement('canvas')
     tile.width=33
     tile.height=17
     const ctx=tile.getContext('2d')
     const phase=random()*Math.PI*2
     for(let y=-8;y<=8;y++)for(let x=-16;x<=16;x++){
      const angle=Math.atan2(y*2,x)
      const radius=Math.hypot(x,y*2)+Math.sin(angle*5+phase)*1.6+random()*4
      if(radius>14)continue
      const u=point.x+y+x/2,v=point.y+y-x/2
      if(burnt&&modules.worldLakes.byWater(u,v))continue
      const road=modules.worldRoads.onRoad(u,v,16)
      if(road)ctx.fillStyle=radius<8?'#19191bc0':radius<11?'#28252785':'#352f303b'
      else ctx.fillStyle=radius<8?'#171a1bea':radius<11?'#392925ce':'#472c2080'
      ctx.fillRect(x+16,y+8,1,1)
     }
     scorchTiles.set(mark,tile)
     return tile
    }

    function reset(){
     game.render.combatFloor.width=game.world.width+game.world.height
     game.render.combatFloor.height=Math.ceil((game.world.width+game.world.height)/2)
     game.render.pendingDecals.length=0
    }

    function flush(){
     for(const event of game.render.pendingDecals){
      if(event.type==='debris')drawDebris(event)
      else{const mark=event.mark;game.render.combatFloorContext.drawImage(scorchTile(mark),mark.x+game.world.height-16,mark.y-8)}
     }
     game.render.pendingDecals.length=0
    }

    return {reset, flush, scorchTile}
  }

  Object.assign(Ashfall, { createRenderDecals })
})(window.Ashfall)
