(function (Ashfall) {
  'use strict'

  const { drawGrenade, drawBlast, grenade, ix, iy, flamePalettes, clamp, centerX, centerY } = Ashfall

  function createRenderFire(game, modules, env) {
    const { box, glow, oval } = modules.isoPrimitives

    function drawBottle(x,y,angle){
     game.render.context.save()
     game.render.context.translate(Math.round(x),Math.round(y));game.render.context.rotate(angle)
     box(-2,-10,4,7,'#102632');box(-4,-4,8,10,'#0d2028')
     box(-3,-5,6,12,'#102329');box(-3,-4,6,9,'#225447')
     box(-1,-9,2,6,'#388369');box(-2,-9,4,1,'#90c08b')
     box(-3,-1,6,6,'#8e3b1a');box(-3,-1,5,1,'#f7b348')
     box(-2,0,3,4,'#d7791e');box(-2,5,4,1,'#407d62')
     box(-2,-4,1,4,'#b1e3ba');box(-2,1,1,3,'#ffdda0')
     box(-3,0,6,2,'#d1a96c');box(0,0,2,2,'#923c24')
     box(-2,-10,5,2,'#754332');box(-1,-11,3,2,'#e1c298')
     box(1,-12,3,2,'#a26e47');box(3,-13,2,2,'#ffbb64')
     game.render.context.translate(4,-13);game.render.context.rotate(-angle)
     const phase=game.mission.time*23
     glow(0,-2,15+2*Math.sin(phase),'#ff732197')
     drawFlame(0,0,9+2*Math.sin(phase),phase)
     box(-1,0,3,1,'#83ecff')
     for(let i=0;i<5;i++){
      const t=(game.mission.time*2+i*.2)%1
      game.render.context.globalAlpha=1-t
      box(Math.sin(i*9+t*4)*3+game.environment.flow.x*game.environment.wind*t*6,-4-t*12,1,1,'#ffdb75')
     }
     game.render.context.restore()
    }

    function drawThrows(){
     if(game.input.keys.KeyG){
      const path=modules.systemsFire.throwPath()
      for(let i=1;i<20;i++){
       const point=modules.systemsFire.bottlePoint(path,i/20)
       box(point.x,point.y-point.h,2,2,'#ffeba0db')
      }
      const x=ix(path.target),y=iy(path.target)
      const radius=path.grenade?grenade.radius*Math.SQRT2:12,n=path.grenade?80:32
      for(let i=0;i<n;i++){
       const angle=i*Math.PI*2/n
       box(x+radius*Math.cos(angle),y+radius*.5*Math.sin(angle),2,1,'#ffca65')
      }
      box(x-2,y,5,1,'#fff6b8');box(x,y-2,1,5,'#fff6b8')
     }
     for(const path of game.combat.throwables){
      if(path.grenade){drawGrenade(game,modules,path);continue}
      const t=(game.mission.time-path.born)/path.duration
      const point=modules.systemsFire.bottlePoint(path,t)
      oval(point.x,point.y,4,2,'#15222d70')
      for(let i=1;i<=12;i++){
       const past=t-i*.013
       if(past<0)break
       const trail=modules.systemsFire.bottlePoint(path,past)
       game.render.context.globalAlpha=1-i/13
       box(trail.x+Math.sin(i*7)*2,trail.y-trail.h-i*.4,2,1,i%3?'#ff8b25':'#ffdc62')
      }
      game.render.context.globalAlpha=1
      drawBottle(point.x,point.y-point.h,t*8)
     }
     for(const blast of game.combat.blasts)drawBlast(game,modules,blast)
    }

    // On the integer pixel grid rows are disjoint. Paint a whole layer at
    // once, keeping the outer-to-inner order within each flame.
    const spans=Array.from({length:6},()=>[])
    function drawFlame(x,y,h,phase,palette=flamePalettes[4],batch=false){
     if(h<1)return
     const sway=game.environment.flow.x*game.environment.wind*h*.31+Math.sin(phase)*h*.15
     const width=Math.min(8,h*.29)
     let tipX=x
     for(let row=0;row<h;row++){
      const t=row/h
      const curl=Math.sin(phase-t*6)+.52*Math.cos(phase*1.7-t*10)
      const u=Math.round(x+t*(sway+curl*width*.73))
      const half=Math.max(1,Math.round(width*(1-t)*(.93+.19*curl)))
      const v=Math.round(y)-row
      paint(u-half,v,2*half,t>.74?0:1)
      if(half>1)paint(u-half+1,v,2*half-2,t>.52?2:3)
      if(t<.58)paint(Math.floor(u-half*.52),v,half,t<.23?5:4)
      if(t>.36&&t<.8&&curl>.35)paint(u-half-2,v,1,2)
      tipX=u
     }
     if(batch){
      const ctx=game.render.context
      for(let i=0;i<spans.length;i++){
       const rows=spans[i]
       if(!rows.length)continue
       ctx.fillStyle=palette[i]
       for(let j=0;j<rows.length;j+=4)ctx.fillRect(rows[j],rows[j+1],rows[j+2],rows[j+3])
       rows.length=0
      }
     }
     if(h>12&&Math.cos(phase)>.15)box(tipX,y-h-3,1,2,palette[2])
     function paint(left,top,w,color){
      if(!batch){box(left,top,w,1,palette[color]);return}
      const rows=spans[color],last=rows.length-4
      if(last>=0&&rows[last]===left&&rows[last+1]===top+1&&rows[last+2]===w){
       rows[last+1]=top
       rows[last+3]++
      }else rows.push(left,top,w,1)
     }
    }

    function drawIgnition(age,phase){
     if(age>=.94)return
     const t=age/.94
     const frame=Math.floor(age*36)
     const swell=1-Math.exp(-t*12)
     const fade=clamp((1-t)*2.1,0,1)
     game.render.context.save()
     // A low blue flame rolls out from the glass. The taller tongues heat up first.
     game.render.context.globalAlpha=fade
     glow(0,-12,28+52*swell,age<.27?'#1762ffb5':'#ff6117ab')
     for(let i=0;i<26;i++){
      const angle=i*2.4+phase
      const rise=Math.sin(angle*5.2)
      const reach=swell*(12+i%7*4.4)
      const u=Math.cos(angle)*reach+game.environment.flow.x*game.environment.wind*t*t*14
      const v=Math.sin(angle)*reach*.42
      const heat=clamp((age-.16)*3.9+rise*.2-v*.009,0,1)
      const palette=flamePalettes[Math.round(heat*4)]
      const lift=clamp((t-.37)*1.6,0,1)
      const h=(8+swell*(26+rise*12+Math.sin(frame*.52+i)*6))*(1-lift)
      const base=v-34*lift
      drawFlame(u,base,h,angle+frame*.38,palette,true)
      drawFlame(u+4,base+2,h*.64,angle-frame*.29,palette,true)
     }
     // Smaller detached curls break away from the rising front.
     for(let i=0;i<24;i++){
      const a=phase+i*2.4
      const distance=(16+i%6*7)*swell
      const x=Math.cos(a)*distance+t*game.environment.wind*game.environment.flow.x*18
      const y=Math.sin(a)*distance*.44-t*(18+i%7*8)
      const palette=flamePalettes[clamp(Math.floor((age-.12)*13+Math.sin(a)),0,4)]
      drawFlame(x,y,Math.sin(t*Math.PI)*(5+i%5*2),a+frame*.63,palette,true)
     }
     game.render.context.globalAlpha=fade*.72
     glow(0,-9,32*swell+8,age<.25?'#5adfffff':'#ffbf35ed')
     game.render.context.restore()
    }

    // The smoke uses a small fixed set of integer radii. Cache equal-width runs.
    const smokeShapes=new Map()
    function smokeOval(x,y,r,h,color){
     const ctx=game.render.context
     ctx.fillStyle=color
     const key=r*32+h
     let rows=smokeShapes.get(key)
     if(!rows){
      rows=[]
      let start=-h,b=0
      for(let i=1-h;i<=h;i++){
       const next=Math.round(r*Math.sqrt(1-i*i/(h*h)))
       if(next===b)continue
       rows.push(-b,start,2*b+1,i-start)
       b=next
       start=i
      }
      rows.push(-b,start,2*b+1,h+1-start)
      smokeShapes.set(key,rows)
     }
     for(let i=0;i<rows.length;i+=4)ctx.fillRect(x+rows[i],y+rows[i+1],rows[i+2],rows[i+3])
    }

    function drawFireSmoke(age,phase,heat){
     for(let i=0;i<38;i++){
      const t=(age*.48+i/38)%1
      if(t>age*.48)continue
      const curl=phase+i*2.4+t*5
      const r=Math.round((4+14*t)*(.8+.2*Math.cos(i*9)))
      const u=Math.round(Math.cos(curl)*(15+8*t)+game.environment.flow.x*game.environment.wind*t*(42+10*Math.sin(game.environment.windPhase-t*4)))
      const v=Math.round(-9-t*(87-19*game.environment.wind)+Math.sin(curl)*6+game.environment.flow.y*game.environment.wind*t*21)
      game.render.context.globalAlpha=heat*(1-t)**1.4
      smokeOval(u,v,r,Math.ceil(r*.82),'#24232ab5')
      smokeOval(u-2,v-3,Math.ceil(r*.82),Math.ceil(r*.65),'#62535778')
      if(t<.36)smokeOval(u,v+3,r,Math.ceil(r*.57),'#cc48112e')
     }
    }

    function drawFires(cx,cy){
     for(const fire of game.combat.fires){
      const x=ix(fire),y=iy(fire),age=game.mission.time-fire.born
      if(Math.abs(x-cx)>centerX+110||Math.abs(y-cy)>centerY+140)continue
      const frame=Math.floor(age*24)
      const pulse=.94+.05*Math.sin(frame*.84)+.04*Math.sin(frame*1.7)
      const heat=Math.min(1,fire.life)
      const warm=clamp((age-.18)/.28,0,1)
      game.render.context.save()
      game.render.context.translate(Math.round(x),Math.round(y))
      drawFireSmoke(age,fire.phase,heat)
      game.render.context.globalAlpha=heat
      game.render.context.save();game.render.context.scale(1,.52)
      game.render.context.globalAlpha=heat*(1-warm)
      glow(0,0,72*pulse,'#2064ffa9')
      game.render.context.globalAlpha=heat*warm
      glow(0,0,83*pulse,'#ff4909b9')
      glow(0,0,47*pulse,'#ffb431be')
      game.render.context.restore()
      for(const patch of fire.patches){
       const elapsed=age-patch.delay
       if(elapsed<0)continue
       const phase=patch.phase+frame*.42
       const u=ix(patch)-x,v=iy(patch)-y
       const h=Math.min(1,elapsed*9)*heat*(18+7*Math.sin(phase)+5*Math.cos(phase*1.65)-Math.abs(u)*.18)
       const palette=flamePalettes[Math.round(warm*4)]
       oval(u,v,6,2,palette[1]+'92')
       drawFlame(u,v,h,phase,palette,true)
       drawFlame(u+4,v+1,h*.65,phase+2,palette,true)
      }
      glow(0,-7,44*pulse,flamePalettes[Math.round(warm*4)][3]+'5c')
      drawIgnition(age,fire.phase)
      for(let i=0;i<46;i++){
       const t=(age*(.65+i%5*.1)+i*.618)%1
       const u=Math.sin(i*37)*26+Math.sin(t*7+i)*4+game.environment.flow.x*game.environment.wind*32*t*t
       const v=Math.cos(i*15)*10-t*(29+i%7*7)
       game.render.context.globalAlpha=heat*(1-t*t)
       const palette=flamePalettes[Math.round(warm*4)]
       box(u,v,1,t<.4?2:1,palette[i%3?3:5])
      }
      game.render.context.restore()
     }
    }

    function drawStrikeFire(mark,age){
     const heat=modules.systemsFire.fireHeat(age)
     const frame=Math.floor(age*16)
     game.render.context.save()
     game.render.context.translate(mark.x,mark.y)
     game.render.context.globalAlpha=heat
     glow(0,-4,23+Math.sin(frame)*2,'#ff621995')
     for(let i=-2;i<=2;i++){
      const phase=frame*.72+i*4+mark.x
      const height=Math.round(heat*(1-game.environment.flow.y*game.environment.wind*.18)*(13-3*Math.abs(i)+3*Math.sin(phase)))
      for(let j=0;j<height;j++){
       const t=j/height
       const x=i*3+Math.round(t*(2*Math.sin(phase-t*4)+game.environment.flow.x*game.environment.wind*4))
       const width=Math.ceil(3*(1-t))
       box(x-width,-j,2*width-1,1,'#f45c1c')
       if(t<.72)box(x-width+1,-j,2*width-2,1,'#ffb52e')
       if(t<.35)box(x-1,-j,2,1,'#fff6a1')
      }
     }
     game.render.context.globalAlpha=clamp((3.8-age)*1.3,0,1)
     for(let i=0;i<9;i++){
      if(Math.sin(i*13+age*7)>.1)box(Math.sin(i*5)*7,Math.cos(i*3)*3,1,1,'#ffac49')
     }
     game.render.context.restore()
    }

    return {
      drawBottle,
      drawThrows,
      drawFlame,
      drawIgnition,
      drawFireSmoke,
      drawFires,
      drawStrikeFire
    }
  }

  Object.assign(Ashfall, { createRenderFire })
})(window.Ashfall)
