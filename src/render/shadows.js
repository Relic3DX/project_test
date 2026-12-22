(function (Ashfall) {
  'use strict'

  const { fallingTree, craterDepth, viewW, viewH, centerX, centerY, ix, iy, zombieFrame, parts, isObstacle, isRock } = Ashfall

  function createRenderShadows(game, modules, env) {
    const lightCaches=new Map()

    function shadowEllipse(x,y,r,b,s=game.render.shadowContext){
     s.beginPath();s.ellipse(x,y,r,b,0,0,Math.PI*2);s.fill()
    }

    function shadowLine(x,y,u,v,size,s=game.render.shadowContext){
     s.lineWidth=size;s.beginPath();s.moveTo(x,y);s.lineTo(u,v);s.stroke()
    }
    // Sweep an isometric footprint along the projected height.
    function castBlock(x,y,r,h,light,s=game.render.shadowContext){
     const dx=h*light.dx,dy=h*light.dy
     const corners=[[0,-r/2],[r,0],[0,r/2],[-r,0]]
     for(let i=0;i<4;i++){
      const [a,b]=corners[i],[u,v]=corners[(i+1)%4]
      s.beginPath();s.moveTo(x+a,y+b);s.lineTo(x+u,y+v)
      s.lineTo(x+u+dx,y+v+dy);s.lineTo(x+a+dx,y+b+dy);s.closePath();s.fill()
     }
     s.beginPath()
     for(const [a,b] of corners)s.lineTo(x+a+dx,y+b+dy)
     s.closePath();s.fill()
    }

    function resetCache(){lightCaches.clear()}

    // At 1/256 direction increments, even the 92-pixel tower shifts less than
    // a fifth of a pixel per axis. Keep the current sun and lightning caches only.
    function lightCache(sun){
     const dx=Math.round(sun.dx*256),dy=Math.round(sun.dy*256),key=dx+','+dy
     const cache=lightCaches.get(key)??{light:{dx:dx/256,dy:dy/256},tiles:new Map()}
     lightCaches.delete(key);lightCaches.set(key,cache)
     if(lightCaches.size>2)lightCaches.delete(lightCaches.keys().next().value)
     return cache
    }

    function staticShadow(a,cache){
     const kind=a.kind==='supplyWood'?'crate':a.kind
     const r=kind==='container'?a.r:Math.round(a.r??0)
     const key=kind+':'+r
     if(cache.tiles.has(key))return cache.tiles.get(key)
     const light=cache.light
     const radius=kind==='station'?35:kind==='container'?Math.round(r)+3:isRock(a)?r+3:kind==='supplyBarrel'?9:kind==='supplyOlive'?15:11
     const height=kind==='station'?92:kind==='container'?r+8:isRock(a)?Math.ceil(r*1.25)+3:kind==='supplyBarrel'?18:kind==='supplyOlive'?15:11
     const left=Math.floor(Math.min(0,height*light.dx)-radius-3),top=Math.floor(Math.min(0,height*light.dy)-radius-3)
     const right=Math.ceil(Math.max(0,height*light.dx)+radius+3),bottom=Math.ceil(Math.max(0,height*light.dy)+radius+3)
     const tile=env.document.createElement('canvas')
     tile.width=right-left+1;tile.height=bottom-top+1
     const ctx=tile.getContext('2d')
     ctx.translate(-left,-top)
     ctx.fillStyle=ctx.strokeStyle='#122139'
     const project=(x,y,h)=>[x+h*light.dx,y+h*light.dy]
     if(kind==='station'){
      castBlock(0,0,35,34,light,ctx)
      for(const side of [-1,1]){
       shadowLine(...project(-9+side*6,0,34),...project(-9,0,85),2,ctx)
       for(let i=0;i<5;i++)shadowLine(...project(-9+side*(6-i),0,37+i*8),...project(-9-side*(5-i),0,45+i*8),1,ctx)
      }
      shadowLine(...project(-19,0,74),...project(1,0,74),2,ctx)
      shadowLine(...project(-9,0,80),...project(-9,0,92),2,ctx)
     }else if(kind==='container')castBlock(0,0,Math.round(r)+3,r+8,light,ctx)
     else if(isRock(a)){
      const rockHeight=Math.ceil(r*1.25)
      for(let h=0;h<=rockHeight;h++){
       const taper=(h/rockHeight)**3
       shadowEllipse(...project(0,0,h),r*(1-.28*taper),r*(.58-.11*taper),ctx)
      }
      if(kind==='ore')shadowEllipse(...project(0,0,rockHeight+3),6,3,ctx)
      castBlock(r-3,4,5,4,light,ctx)
     }else if(kind==='supplyBarrel'){
      for(let h=0;h<=18;h+=2)shadowEllipse(...project(0,0,h),9,4.5,ctx)
     }else if(kind==='supplyOlive')castBlock(0,0,15,15,light,ctx)
     else castBlock(0,0,11,11,light,ctx)
     const result={tile,left,top}
     cache.tiles.set(key,result)
     return result
    }

    function solarShadows(sun,cx,cy,objects){
     const s=game.render.shadowContext
     if(game.render.shadowMap.width!==viewW){game.render.shadowMap.width=viewW;game.render.shadowMap.height=viewH}
     s.clearRect(0,0,viewW,viewH)
     const {dx,dy}=sun
     const cache=lightCache(sun)
     const project=(x,y,h)=>[x+h*dx,y+h*dy]
     s.fillStyle=s.strokeStyle='#122139'
     // Render a single mask so overlapping shadows do not stack.
     for(const a of objects){
      const x=Math.round(ix(a))-cx+centerX,y=Math.round(iy(a)+craterDepth(game,a))-cy+centerY
      const extent=isObstacle(a)?105:28
      if(x+Math.max(0,dx*extent)<-55||x+Math.min(0,dx*extent)>viewW+55||
         y+Math.max(0,dy*extent)<-55||y+Math.min(0,dy*extent)>viewH+55)continue
      if(a.kind==='player'){
       if(a.hp>0&&!a.expeditionResult)modules.renderActors.explorer(x,y,sun,a)
      }else if(a.kind==='enemy'){
       const pose=zombieFrame(a,game.mission.time).pose
       const joint=(u,v)=>project(x+pose.face*u,y,-v)
       const hip=joint(pose.hipX,pose.hipY),chest=joint(pose.chestX,pose.chestY)
       shadowLine(...hip,...chest,9)
       if(!(a.missing&parts.head))shadowEllipse(...joint(pose.headX,pose.headY),5,4)
       for(const limb of pose.limbs){
        if(!(a.missing&limb.leg))shadowLine(...hip,...joint(limb.footX,limb.footY),4)
        if(!(a.missing&limb.arm))shadowLine(...chest,...joint(limb.handX,limb.handY),4)
       }
      }else if(a.fallen!==undefined){
       if(a.kind==='tree'){
        shadowEllipse(x,y,6,3)
        fallingTree(s,a,x,y,(game.mission.time-a.fallen)/.65,0,sun,{sprite:modules.renderVegetation.shadowTree(a)})
       }
      }else if(a.kind==='tree'){
       const sprite=modules.renderVegetation.shadowTree(a)
       // Project the wind-bent silhouette onto the ground plane.
       const len=Math.hypot(dx,dy/.62)
       s.save();s.translate(x,y)
       s.transform(dy/(len*.62),-.5*dx/len,-dx-modules.renderVegetation.treeBend(a)/a.height,-dy-modules.renderVegetation.treeBend(a,true)/a.height,0,0)
       s.drawImage(sprite,-40,-112);s.restore()
      }else{
       const {tile,left,top}=staticShadow(a,cache)
       s.drawImage(tile,x+left,y+top)
      }
     }
     game.render.context.save()
     game.render.context.globalAlpha=sun.strength
     game.render.context.filter='blur('+sun.softness.toFixed(1)+'px)'
     game.render.context.drawImage(game.render.shadowMap,cx-centerX,cy-centerY)
     game.render.context.restore()
    }

    function shadowCasters(visibleEnemies=game.world.enemies.filter(modules.systemsVisibility.canSeeEnemy),visibleCrates=game.world.crates.filter(modules.systemsVisibility.canSeeCrate),teammates=[]){
     return [game.player,...teammates,...game.world.obstacles,...game.world.exitDecor,...visibleCrates,...visibleEnemies,...game.world.remains]
    }

    return {
      shadowEllipse,
      shadowLine,
      castBlock,
      resetCache,
      solarShadows,
      shadowCasters
    }
  }

  Object.assign(Ashfall, { createRenderShadows })
})(window.Ashfall)
