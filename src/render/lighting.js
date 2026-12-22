(function (Ashfall) {
  'use strict'

  const { viewW, viewH, clamp, aimY, centerX, centerY, W, H, halfView, viewScale, weaponDefinitions, ix, iy, isObstacle, isRock, isSupply } = Ashfall
  const mosin=weaponDefinitions.mosin

  function createRenderLighting(game, modules, env) {
    const { box } = modules.isoPrimitives

    function drawMotes(){
     const {cx,cy}=modules.isoCamera.worldCamera()
     for(let i=0;i<48;i++){
      const x=modules.renderWeather.wrapWorld(i*137+game.mission.time*9-cx,viewW),y=modules.renderWeather.wrapWorld(i*29+Math.sin(game.mission.time+i)*6-cy,viewH)
      box(x,y,1+i%2,1,'#ffdf8699')
     }
    }

    function sunLight(){
     const direct=modules.worldClimate.daylightFactor(game.environment.weather)
     const phase=clamp((game.save.world.minutes/60-5)/15,0,1)*Math.PI
     const altitude=Math.sin(phase)*1.13
     const length=Math.min(2.35,1/Math.tan(Math.max(.01,altitude)))
     const east=Math.cos(phase),south=Math.sin(phase)
     const flash=modules.systemsLightning.lightningFlash()
     return {
      dx:east*length,dy:south*length*.62,
      // Weather still changes the sky glow, while shadows follow the sun alone.
      strength:.42*clamp(altitude*3,0,1),
      softness:.42+.22*length,
      direct,flash
     }
    }

    function lampPosition(){
     const angle=game.player.weaponId==='mosin'?modules.systemsVisibility.facing():Math.atan2(game.input.mouse.y-aimY,game.input.mouse.x-240)
     return {angle,x:centerX+13*Math.cos(angle),y:centerY-11+13*Math.sin(angle)}
    }

    function castShadow(t,source){
     const {angle}=source
     const prop=!isObstacle(t)
     const height=prop?(t.kind==='supplyBarrel'?18:isSupply(t)?15:10):t.kind==='station'?36:t.kind==='container'?22:isRock(t)?t.r:t.height
     const width=prop?(isSupply(t)&&t.kind!=='supplyBarrel'?13:9):t.kind==='station'?30:t.kind==='container'?t.r:isRock(t)?t.r*.87:t.trunk+1.5
     const x=centerX+ix(t)-ix(game.player)-source.x,y=centerY+iy(t)-iy(game.player)-source.y-Math.min(11,height*.55)
     const d=Math.hypot(x,y)
     if(d>208||d<3)return
     const dir=Math.atan2(y,x)
     if(Math.cos(dir-angle)*d<.72*d-width-18)return
     // Project the contact edge away from the light. Low objects have a finite shadow.
     const reach=height<15?Math.min(240,d*16/(16-height)):240
     const ctx=game.render.lampContext
     ctx.save();ctx.translate(source.x,source.y);ctx.rotate(dir)
     const start=d+width*.24
     if(reach>start){
      const fade=ctx.createLinearGradient(start,0,reach,0)
      fade.addColorStop(0,'rgba(0,0,0,.14)')
      fade.addColorStop(.055,'rgba(0,0,0,.44)')
      fade.addColorStop(.2,'rgba(0,0,0,.65)')
      fade.addColorStop(.65,'rgba(0,0,0,.49)')
      fade.addColorStop(1,'rgba(0,0,0,0)')
      ctx.fillStyle=fade
      // Sample a finite light source for a widening penumbra.
      ctx.globalAlpha=.32
      for(const offset of [-4,-2,0,2,4]){
       const edge=reach/start
       ctx.beginPath();ctx.moveTo(start,-width)
       ctx.lineTo(reach,-width*edge+offset*(edge-1))
       ctx.lineTo(reach,width*edge+offset*(edge-1))
       ctx.lineTo(start,width);ctx.closePath();ctx.fill()
      }
     }
     ctx.restore()
    }

    function flashlight(dx,dy,visibleCrates){
     if(game.render.lampCanvas.width!==viewW){game.render.lampCanvas.width=viewW;game.render.lampCanvas.height=viewH}
     const ctx=game.render.lampContext,source=lampPosition()
     ctx.clearRect(0,0,viewW,viewH)
     ctx.save();ctx.translate(-dx,-dy)
     ctx.save();ctx.translate(source.x,source.y);ctx.rotate(source.angle)
     for(let j=0;j<10;j++){
      const x=3+j*16,r=16+j*5.7
      const grad=ctx.createRadialGradient(x,0,0,x,0,r)
      grad.addColorStop(0,'rgba(255,244,197,'+(.97-j*.055)+')')
      grad.addColorStop(1,'rgba(255,244,197,0)')
      ctx.fillStyle=grad;ctx.fillRect(x-r,-r,2*r,2*r)
     }
     ctx.restore()
     ctx.save();ctx.globalCompositeOperation='destination-out'
     for(const t of game.world.obstacles)castShadow(t,source)
     for(const t of visibleCrates)castShadow(t,source)
     for(const t of game.world.exitDecor)castShadow(t,source)
     ctx.restore()
     ctx.restore()
    }

    function lighting(visibleCrates=game.world.crates.filter(modules.systemsVisibility.canSeeCrate)){
     const {cx,cy}=modules.isoCamera.worldCamera()
     const dx=cx-Math.round(ix(game.player)),dy=cy-Math.round(iy(game.player))
     if(game.player.lamp)flashlight(dx,dy,visibleCrates)
     const dark=modules.coreClock.darkness()
     if(dark>0&&dark<.81){
      game.render.context.globalAlpha=.18*Math.sin(Math.PI*dark/.81)*sunLight().direct
      box(0,0,viewW,viewH,'#ff9348');game.render.context.globalAlpha=1
     }
     if(game.render.lightCanvas.width!==viewW){game.render.lightCanvas.width=viewW;game.render.lightCanvas.height=viewH}
     if(dark>0){
      game.render.lightContext.clearRect(0,0,viewW,viewH)
      game.render.lightContext.fillStyle='#06102a';game.render.lightContext.fillRect(0,0,viewW,viewH)
      game.render.lightContext.save();game.render.lightContext.globalCompositeOperation='destination-out'
      function pool(x,y,r,intensity){
       x-=dx;y-=dy
       const grad=game.render.lightContext.createRadialGradient(x,y,0,x,y,r)
       grad.addColorStop(0,'rgba(0,0,0,'+intensity+')');grad.addColorStop(1,'rgba(0,0,0,0)')
       game.render.lightContext.fillStyle=grad;game.render.lightContext.fillRect(x-r,y-r,2*r,2*r)
      }
      for(const blast of game.combat.blasts){
       const flash=1-(game.mission.time-blast.born)/.55
       if(flash>0)pool(centerX+ix(blast)-ix(game.player),centerY+iy(blast)-iy(game.player),145,flash)
      }
      if(game.player.lamp)pool(centerX,centerY-11,52,.48)
      if(game.effects.muzzleFlash>0)pool(centerX,centerY-11,68,game.effects.muzzleFlash/.09)
      for(const fire of game.combat.fires){
       const flash=Math.max(0,1-(game.mission.time-fire.born)*2)
       pool(centerX+ix(fire)-ix(game.player),centerY+iy(fire)-iy(game.player)-9,98+95*flash,Math.min(1,fire.life))
      }
      for(const mark of game.effects.scorchMarks){
       const heat=modules.systemsFire.fireHeat(game.mission.time-mark.born)
       if(heat>0)pool(centerX+mark.x-Math.round(ix(game.player)),centerY+mark.y-Math.round(iy(game.player))-5,46,.86*heat)
      }
      for(const t of game.world.obstacles)if(t.kind==='station')pool(centerX+ix(t)-ix(game.player),centerY-9+iy(t)-iy(game.player),59,.86)
      const flare=modules.renderExit.flarePosition()
      pool(centerX+flare.x-Math.round(ix(game.player)),centerY+flare.y-Math.round(iy(game.player)),82,.65+.25*modules.renderExit.flarePower())
      if(game.player.lamp)game.render.lightContext.drawImage(game.render.lampCanvas,0,0)
      game.render.lightContext.restore()
      game.render.context.globalAlpha=dark;game.render.context.drawImage(game.render.lightCanvas,0,0);game.render.context.globalAlpha=1
     }
     if(game.player.lamp){
      game.render.context.globalAlpha=.13;game.render.context.drawImage(game.render.lampCanvas,0,0);game.render.context.globalAlpha=1
     }
    }

    function drawPeripheralShade(){
     const {cx:u,cy:v}=modules.isoCamera.worldCamera()
     const cx=W/2-(u-Math.round(ix(game.player)))/viewScale,cy=aimY-(v-Math.round(iy(game.player)))/viewScale
     const reach=game.player.weaponId==='mosin'?Math.hypot(mosin.panWidth,mosin.panHeight)/viewScale:0
     const radius=Math.ceil(Math.hypot(W/2,H-aimY)+reach)+2
     if(game.render.sightMask.width!==radius*2||game.render.sightMaskUsesLamp!==!!game.player.lamp){
      game.render.sightMaskUsesLamp=!!game.player.lamp
      game.render.sightMask.width=game.render.sightMask.height=radius*2
      const ctx=game.render.sightMask.getContext('2d')
      const cone=ctx.createConicGradient(0,radius,radius)
      // Smooth the transition on both sides of the actual visibility threshold.
      for(let i=0;i<=120;i++){
       const angle=Math.min(i,120-i)*Math.PI/60
       const t=clamp((angle-halfView+Math.PI/12)/(Math.PI/5),0,1)
       cone.addColorStop(i/120,'rgba(3,9,22,'+t*t*(3-2*t)+')')
      }
      ctx.fillStyle=cone
      ctx.fillRect(0,0,radius*2,radius*2)
      // Only the active lamp lights the area behind the field of view.
      if(game.render.sightMaskUsesLamp){
       ctx.globalCompositeOperation='destination-out'
       const center=ctx.createRadialGradient(radius,radius,13,radius,radius,33)
       center.addColorStop(0,'black')
       center.addColorStop(1,'transparent')
       ctx.fillStyle=center
       ctx.fillRect(0,0,radius*2,radius*2)
      }
     }
     game.render.context.save()
     game.render.context.translate(cx,cy)
     game.render.context.rotate(modules.systemsVisibility.facing())
     game.render.context.imageSmoothingEnabled=true
     game.render.context.globalAlpha=.28-.07*modules.coreClock.darkness()
     game.render.context.drawImage(game.render.sightMask,-radius,-radius)
     game.render.context.restore()
    }

    return {
      drawMotes,
      sunLight,
      lampPosition,
      castShadow,
      flashlight,
      lighting,
      drawPeripheralShade
    }
  }

  Object.assign(Ashfall, { createRenderLighting })
})(window.Ashfall)
