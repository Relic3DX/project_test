(function (Ashfall) {
  'use strict'

  const { sinkingBubbles, ix, iy, centerX, centerY, clamp, tracerColors, bloodTones, isRock, harvestStrike } = Ashfall

  function createRenderCombat(game, modules, env) {
    const { box, line } = modules.isoPrimitives

    function swing(){
     const phase=game.harvesting.progress*(isRock(game.harvesting.target)?3.75:3)%1
     if(phase<.43)return .86*(1+Math.cos(Math.PI*phase/.43))*.5
     if(phase<.75)return ((phase-.43)/.32)**2
     return 1-.14*Math.sin((phase-.75)*Math.PI*2)
    }

    function tool(x,y){
     const t=game.harvesting.target,k=swing(),mine=isRock(t)
     const {side,offset,height,direction}=harvestStrike(game.player,t)
     const depth=direction.y,forward=Math.abs(direction.x),arc=Math.sin(Math.PI*k)
     const reach=forward*(ix(t)-x)*side-offset*side
     const rise=depth?(iy(t)-y-height):-height
     // Keep the stroke cardinal and shift the grip towards the contact point.
     const shiftX=depth?(ix(t)-x)*k:0,shiftY=forward?(iy(t)-y)*k:0
     // Shoulder, wind-up and swing arc in each of the four mirrored poses.
     const up=depth<0,down=depth>0
     const verticalPick=mine&&!forward
     const ax=verticalPick?(up?3:10):up?9:down?5:4+3*k
     const ay=verticalPick?(-12*(1-k)+(rise-depth*8)*k):up?-15:down?-9:-12
     const windX=mine?(forward?3:14):(forward?7:23)
     const windY=mine?(down?-26:-34):up?-9:down?-14:3
     let hx=windX*(1-k)+reach*k+(mine?10:forward?13:5)*arc
     let hy=windY*(1-k)+rise*k+(mine?-10:up?-11:down?10:-4)*arc
     if(verticalPick){
      // Drive the point straight into the near face. The handle is transverse at contact.
      const strike=1-k
      hx=up?reach+5+strike*13:reach-5+strike*9
      hy=up?rise+8+strike*8:rise-8-strike*19
     }
     // Aim the working tip at the contact point, accounting for the curved pick head.
     const distance=Math.max(1,Math.hypot(hx-ax,hy-ay))
     const tip=mine&&forward?Math.min(8,distance*.85):0
     const shaft=Math.atan2(hy-ay,hx-ax)-Math.asin(tip/distance)
     const len=Math.max(4,Math.round(Math.sqrt(distance*distance-tip*tip)+(mine&&forward?5:0)))
     const ink='#111820',g=game.render.context
     const gripX=x+Math.round(shiftX)+side*Math.round(ax),gripY=y+Math.round(shiftY)+Math.round(ay)
     const shoulder=x+side*4
     const steps=Math.ceil(Math.hypot(gripX-shoulder,gripY-y+13))
     for(let i=0;i<steps;i++){
      const u=shoulder+(gripX-shoulder)*i/steps,v=y-13+(gripY-y+13)*i/steps
      box(u-2,v-2,4,4,ink);box(u-1,v-1,2,2,i<steps*.6?'#ad572b':'#78583e')
     }
     g.save();g.translate(x+Math.round(shiftX),y+Math.round(shiftY));g.scale(side,1)
     g.translate(Math.round(ax),Math.round(ay));g.rotate(shaft)
     box(-4,-2,len+5,4,ink);box(-3,-1,len+3,2,'#754128')
     box(-3,-1,len+2,1,'#c18647');box(-3,-1,2,1,'#e1ab64')
     for(let i=-2;i<4;i+=2)box(i,-1,1,2,'#46302a')
     for(const grip of [0,Math.round((len-4)*(.56-.29*k))]){
      box(grip-2,-2,5,4,ink);box(grip-1,-1,4,2,'#846343')
      box(grip,-1,3,1,'#c3a16a')
     }
     g.translate(len,0)
     if(mine){
      for(let i=-8;i<=8;i++){
       const edge=-Math.round(i*i*.07),w=Math.abs(i)>5?2:4
       box(edge-w,i,w+1,1,ink)
       box(edge-w+1,i,w-1,1,i<0?'#697d87':'#41515e')
       box(edge-1,i,1,1,Math.abs(i)>6?'#edf0d5':'#b0c1be')
      }
      box(-5,-2,4,5,ink);box(-4,-1,2,3,'#765139');box(-4,-1,2,1,'#d59b54')
     }else{
      const normal=depth*Math.PI/2
      g.rotate(Math.atan2(Math.sin(normal-shaft),Math.cos(normal-shaft))*k*k)
      box(-7,-3,5,6,ink);box(-6,-2,3,4,'#586571')
      box(-6,-2,3,1,'#93a5a9');box(-4,1,3,4,ink)
      for(let i=-4;i<=4;i++){
       const edge=Math.abs(i)>3?-1:0
       box(-4,i,5+edge,1,ink)
       box(-3,i,3+edge,1,i<0?'#8ba0a4':'#50616e')
       box(edge-1,i,1,1,i<2?'#e1e9d8':'#a0b7bc')
      }
      box(-5,-2,1,2,'#bd8b52')
     }
     g.restore()
    }

    function fragments(){
     for(const a of game.effects.chips){
      const age=game.mission.time-a.born
      const x=a.x+age*a.vx,y=a.y+age*a.vy+150*age*age
      game.render.context.globalAlpha=1-age/.48
      if(a.spark)line(x,y,x-a.vx*.05,y-(a.vy+300*age)*.05,a.color)
      else box(x,y,3,2,a.color)
     }
     game.render.context.globalAlpha=1
    }

    function drawHoles(object,x,y){
     drawStains(object,x,y)
     if(object.cuts){
      const n=object.cuts,d=object.cutSide
      if(isRock(object)){
       const u=x-object.cutOffset,v=y-Math.round(object.r*.86)
       for(let i=0;i<n;i++)for(let j=0;j<=4;j++){
        const dx=Math.round(j*Math.cos(i*2.4)),dy=Math.round(j*Math.sin(i*2.4))
        box(u+dx,v+dy+1,1,1,object.kind==='ore'?'#c88045':'#a39c90')
        box(u+dx,v+dy,1,1,'#202532')
       }
      }else{
       for(let j=0;j<n+1;j++){
        box(x-object.cutOffset+d*j,y-9,1,3,'#44291f')
        box(x-object.cutOffset+d*j,y-9,1,j<2?2:1,j<2?'#f5c27b':'#c38146')
       }
      }
     }
     if(!object.holes)return
     for(const hole of object.holes.values()){
      const left=x+hole.offset,top=y+hole.row
      box(left-1,top,3,1,hole.wood?'#e2af6c':'#101119')
      box(left,top-1,1,2,hole.wood?'#ae733d':'#06080b')
      if(object.kind==='supplyBarrel')continue
      box(left,top+1,1,1,hole.wood?'#ffcf85':'#aba7a080')
     }
    }

    function drawStains(object,x,y){
     if(!object.stains)return
     for(const spot of object.stains.values()){
      box(x+spot.x,y+spot.y,spot.size,1,spot.color)
      if(spot.size>1)box(x+spot.x,y+spot.y+1,1,2,'#580e1bc9')
     }
    }

    function drawFallenEnemies(cx,cy){
     for(const body of game.combat.fallenEnemies){
      const x=ix(body),y=iy(body)
      if(Math.abs(x-cx)>centerX+22||Math.abs(y-cy)>centerY+24)continue
      const age=game.mission.time-body.born
      const fall=Math.min(1,age/.19)
      const slide=1-(1-fall)**2
      const spread=Math.sqrt(clamp((age-.19)/5,0,1))
      game.render.context.save()
      game.render.context.translate(Math.round(x+body.slideX*slide),Math.round(y+body.slideY*slide))
      game.render.context.scale(body.side,1)
      if(spread>0){
       for(const lobe of body.pool){
        const r=Math.round(lobe.r*spread)
        const x=Math.round(lobe.x*spread),y=Math.round(lobe.y*spread)
        for(let row=-Math.floor(r/2);row<=r/2;row++){
         const half=Math.round(Math.sqrt(r*r-4*row*row))
         box(x-half,y+row,half*2,1,row>0?'#561021dc':'#731321d6')
        }
       }
      }
      box(-9,-1,18,3,'#15141c77')
      const lift=Math.max(0,1-Math.abs(age-.23)*25)*2
      const jolt=body.jolt===undefined?0:Math.sin(Math.min(1,(game.mission.time-body.jolt)/.15)*Math.PI)*2
      game.render.context.save()
      const pivot=body.frame.pose.crawl?7:15
      game.render.context.translate(-Math.round(pivot*fall),-Math.round(lift+jolt+fall))
      game.render.context.scale(1,1-.48*fall)
      game.render.context.rotate(fall*Math.PI/2)
      game.render.context.scale(body.side,1)
      modules.renderActors.drawZombie(body,body.frame)
      game.render.context.restore()
      drawStains(body,0,0)
      game.render.context.restore()
     }
    }

    function drawProjectile(shot){
     const dx=shot.dx-shot.dy,dy=(shot.dx+shot.dy)*.5
     const scale=Math.max(Math.abs(dx),Math.abs(dy))
     const muzzle=(shot.muzzle??(shot.volley?19:14))/Math.hypot(dx,dy)
     // Visibility follows the projectile, even when its shooter is hidden.
     const sight=modules.systemsVisibility
     if(shot.travel<muzzle||!sight.inSight(shot)||!sight.clearSight(shot))return
     for(let i=0;i<tracerColors.length&&shot.travel-i/scale>=muzzle;i++){
      const t=shot.aim?Math.min(1,(shot.travel-i/scale)/shot.range):0
      const x=Math.round(ix(shot)-i*dx/scale+(shot.aim?shot.aim.x*t:0))
      const drop=shot.target?9*shot.travel/shot.range:shot.aim?(shot.aim.y+11)*t:0
      const y=Math.round(iy(shot)-11+drop+(shot.startDepth||0)*(1-t)+(shot.endDepth||0)*t-i*dy/scale)
      box(x,y,1,1,tracerColors[i])
      if(i<3&&!shot.volley)box(x+(Math.abs(dy)>Math.abs(dx)?1:0),y+(Math.abs(dx)>=Math.abs(dy)?1:0),1,1,'#ffdb83ba')
     }
    }

    function drawCombatEffects(){
     for(const bit of game.effects.debris){
      const x=Math.round(bit.x),y=Math.round(bit.y-bit.h)
      if(bit.kind==='limb'){
       box(x-4,bit.y,8,2,'#18202b66')
       const c=Math.cos(bit.spin),s=Math.sin(bit.spin)
       for(const [u,v,color] of bit.pixels)box(x+u*c-v*s,y+u*s+v*c,1,1,color)
      }else if(bit.kind==='splash'){
       if(bit.bubbles){
        sinkingBubbles(box,x,y,bit.age)
        for(let i=0;i<5;i++){
         const life=(bit.age-i*.046)/.55
         if(life<0||life>=1)continue
         const u=x+Math.sin(i*17+life*3)*3+game.environment.flow.x*game.environment.wind*life*7
         const v=y-2-life*(10+i*2)
         game.render.context.globalAlpha=.6*(1-life)
         box(u,v,2,2,'#d7e3df');box(u+1,v-1,2,1,'#f3f5e9')
        }
       }
       game.render.context.globalAlpha=1
       if(bit.age>=.42)continue
       const t=bit.age/.42
       game.render.context.globalAlpha=1-t
       // The surface rings are drawn with the lake, below actors.
       for(let i=-2;i<=2;i++){
        const lift=bit.age*(90-13*Math.abs(i)-340*bit.age)
        if(lift>0)box(x+i*bit.age*14*bit.scale,y-lift*bit.scale,bit.scale,2,'#e1fbff')
       }
       game.render.context.globalAlpha=1
      }else if(bit.kind==='smoke'){
       const r=1+Math.floor(bit.age*8)
       game.render.context.globalAlpha=Math.min(1,bit.life*3)*.28
       box(x-r,y-r+1,r*2,r*2-1,'#859195')
       box(x-r+1,y-r,r+1,r,'#e3ddd0')
       game.render.context.globalAlpha=1
      }else if(bit.kind==='spark'){
       const cold=bit.born!==undefined&&game.mission.time-bit.born<.23
       box(x-bit.vx*.012,y-(bit.vy-bit.vz)*.012,1,1,cold?'#368bff':'#f57924')
       box(x,y,1,1,cold?'#b9ffff':bit.life>.06?'#fff5a2':'#ff9b37')
      }else if(bit.kind==='magazine'){
       box(x-3,bit.y,6,2,'#17202a66')
       game.render.context.save()
       game.render.context.translate(x,y)
       game.render.context.rotate(bit.spin)
       modules.renderActors.drawMagazine(bit,box)
       game.render.context.restore()
      }else if(bit.kind==='leaf'){
       box(x,y,2,1,bit.shade)
       box(x+Math.round(Math.cos(bit.spin)),y-1,2,1,bit.color)
      }else if(bit.pin){
       box(x-1,y,2,1,bit.color);box(x+1,y+Math.round(Math.sin(bit.spin)),1,1,'#eee2b8')
      }else if(bit.soil){
       const n=bit.soil
       if(bit.h<20)box(x-1,bit.y,n+1,1,'#21191466')
       box(x-1,y,n+1,n,'#30211b')
       box(x-1,y-1,n,n,bit.color)
       if(n>1)box(x+Math.round(Math.cos(bit.spin)),y-1,1,1,'#bc8657')
      }else if(bit.kind==='fragment'){
       box(x,y,1,1,bit.color)
       if(bit.wood)box(x+Math.round(Math.cos(bit.spin)),y+Math.round(Math.sin(bit.spin)),1,1,bit.color)
      }else if(bit.kind==='brass'){
       box(x-1,bit.y,3,1,'#17202a66')
       if(bit.casing==='shell'){
        game.render.context.save();game.render.context.translate(x,y);game.render.context.rotate(bit.spin)
        modules.renderActors.drawShell(0,0)
        game.render.context.restore()
        continue
       }
       const dx=Math.round(Math.cos(bit.spin)),dy=Math.round(Math.sin(bit.spin))
       if(bit.casing==='rifle'||bit.casing==='mosin')box(x-2*dx,y-2*dy,1,1,'#94622b')
       if(bit.casing==='mosin'){
        box(x-3*dx,y-3*dy,1,1,'#d59b48')
        box(x+2*dx,y+2*dy,1,1,'#ffe596')
        box(x+3*dx,y+3*dy,1,1,'#a96530')
       }
       box(x-dx,y-dy,1,1,'#74401d')
       box(x,y,1,1,'#e19735')
       box(x+dx,y+dy,1,1,'#fff8b6')
      }else{
       const trail=Math.min(bit.age,.035+bit.size*.016)
       const steps=Math.ceil(trail*Math.max(Math.abs(bit.vx),Math.abs(bit.vy-bit.vz)))
       for(let i=steps;i>0;i--){
        const t=trail*i/steps
        const tx=Math.round(bit.x-bit.vx*t)
        const ty=Math.round(bit.y-bit.h-(bit.vy-bit.vz)*t+185*t*t)
        box(tx,ty,1,1,bloodTones[bit.tone]+'bb')
       }
       box(x,y,bit.size,1,bloodTones[bit.tone])
      }
     }
    }

    return {
      swing,
      tool,
      fragments,
      drawHoles,
      drawStains,
      drawFallenEnemies,
      drawProjectile,
      drawCombatEffects
    }
  }

  Object.assign(Ashfall, { createRenderCombat })
})(window.Ashfall)
