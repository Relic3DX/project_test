(function (Ashfall) {
  'use strict'

  const { clamp, centerX, centerY, W, H, ix, iy } = Ashfall

  function createRenderLightning(game, modules, env) {
    const { glow, box } = modules.isoPrimitives

    function drawStrike(strike,age){
     const {cx,cy}=modules.isoCamera.worldCamera()
     game.render.context.save()
     game.render.context.resetTransform()
     game.render.context.translate(centerX+Math.round(ix(strike))-cx,centerY+Math.round(iy(strike))-cy)
     const heat=Math.exp(-age*6)
     game.render.context.save()
     game.render.context.globalAlpha=heat
     game.render.context.scale(1,.5)
     glow(0,0,88*heat+25,'#30dcff99')
     game.render.context.restore()
     if(age<.14){
      game.render.context.globalAlpha=clamp((.14-age)/.07,0,1)
      for(const [x,y] of strike.branches)box(x,y,1,1,'#a6faffbb')
      for(const [x,y] of strike.spine)box(x-4,y-2,9,5,'#328bff12')
      for(const [x,y] of strike.spine)box(x-2,y-1,5,3,'#45deff43')
      for(const [x,y] of strike.spine)box(x-1,y,3,1,'#8efaff')
      for(const [x,y] of strike.spine)box(x,y,1,1,'#ffffff')
     }
     // Broken wave spreading across the isometric ground.
     if(age<.32){
      const progress=age/.32,radius=5+46*progress*(2-progress)
      game.render.context.globalAlpha=(1-progress)**2
      for(let i=0;i<144;i++){
       const angle=i*Math.PI/72
       if(Math.sin(angle*7)+Math.cos(angle*11)<-.55)continue
       const r=radius+Math.sin(angle*13)*1.5
       box(Math.cos(angle)*r,Math.sin(angle)*r*.5,2,2,'#baffff')
      }
     }
     game.render.context.globalAlpha=heat
     glow(0,0,38,'#4de9ffff')
     glow(0,0,18,'#d7ffffff')
     for(let i=-5;i<=5;i++){
      const reach=Math.round(heat*36/(1+i*i))
      box(-reach,i,2*reach+1,1,'#f1ffff')
      box(i,-reach,1,reach+2,'#ffffff')
     }
     for(const spark of strike.sparks){
      const t=age-spark.delay
      if(t<0||t>=spark.life)continue
      const x=t*(spark.vx+game.environment.flow.x*32*game.environment.wind*t),y=t*(spark.vy+(174+game.environment.flow.y*32*game.environment.wind)*t)
      game.render.context.globalAlpha=1-(t/spark.life)**2
      box(x,y,1,t<.12?3:1,spark.color)
      game.render.context.globalAlpha*=.55
      box(x-spark.vx*.015,y-(spark.vy+348*t)*.015,2,2,spark.trail)
     }
     game.render.context.restore()
    }

    function drawLightning(){
     const age=modules.systemsLightning.strikeAge(),flash=modules.systemsLightning.lightningFlash()
     const cycle=modules.systemsLightning.strikeCycle()
     if(flash>0){
      game.render.context.globalAlpha=.25*flash
      box(0,0,W,H,'#affaff')
      game.render.context.globalAlpha=1
     }
     if(game.environment.stormStrike?.cycle===cycle&&age>=0&&age<.74)drawStrike(game.environment.stormStrike,age)
     if(game.environment.manualStrike){
      const elapsed=game.mission.time-game.environment.manualStrike.born
      if(elapsed<.74)drawStrike(game.environment.manualStrike,elapsed)
     }
    }

    return {
      drawStrike,
      drawLightning
    }
  }

  Object.assign(Ashfall, { createRenderLightning })
})(window.Ashfall)
