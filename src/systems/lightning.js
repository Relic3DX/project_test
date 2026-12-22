(function (Ashfall) {
  'use strict'

  const { clamp, centerX, viewW, centerY, viewH, near, ix, iy } = Ashfall

  function createSystemsLightning(game, modules, env) {
    function strikeAge(){
     return ((game.environment.weather.at??game.mission.time)-game.environment.weather.since)%8.7-3.28
    }

    function strikeCycle(){
     const weather=game.environment.weather
     return weather.since+':'+Math.floor(((weather.at??game.mission.time)-weather.since)/8.7)
    }

    function stormFlash(){
     const amount=modules.worldClimate.weatherAmount('wind',2)
     const age=strikeAge()
     if(amount<=.73||age<-.18||age>.48)return 0
     if(age<0)return amount*.18*(1+age/.18)
     return amount*flashIntensity(age)
    }

    function flashIntensity(age){
     return clamp(1-(age-.05)/.43,0,1)**3
    }

    function lightningFlash(){
     return Math.max(stormFlash(),game.environment.manualStrike?flashIntensity(game.mission.time-game.environment.manualStrike.born):0)
    }
    // Rasterize once per strike so every branch stays fixed while the camera moves.
    function boltPixels(points){
     const pixels=[]
     for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i]
      const steps=Math.max(Math.abs(u-x),Math.abs(v-y))
      for(let j=0;j<steps;j++){
       pixels.push([Math.round(x+(u-x)*j/steps),Math.round(y+(v-y)*j/steps)])
      }
     }
     return pixels
    }

    function strikePosition(){
     const {cx,cy}=modules.isoCamera.worldCamera()
     const recent=game.effects.scorchMarks.slice(-12)
     let best=null,bestGap=-1
     for(let i=0;i<160;i++){
      // Sample screen pixels, then invert the isometric projection.
      const u=cx-centerX+24+Math.floor(modules.coreRandom.weather()*(viewW-48))
      const v=cy-centerY+24+Math.floor(modules.coreRandom.weather()*(viewH-48))
      const point={x:v+u/2,y:v-u/2}
      if(point.x<12||point.y<12||point.x>game.world.width-12||point.y>game.world.height-12)continue
      if(near(point,game.player,50)||modules.worldLakes.byWater(point.x,point.y,12))continue
      if(game.world.obstacles.some(t=>near(point,t,t.r+8)))continue
      let gap=Infinity
      for(const mark of recent)gap=Math.min(gap,Math.hypot(u-mark.x,v-mark.y))
      if(gap>=64)return point
      if(gap>bestGap){
       best=point
       bestGap=gap
      }
     }
     return best
    }

    function createStrike(cycle){
     const random=modules.coreRandom.weather
     const point=strikePosition()
     if(!point)return null
     modules.systemsParticles.scorchGround(point)
     const spine=[[0,0]],branches=[]
     const lean=random()*.48-.24
     for(let y=9;y<420;y+=12+Math.floor(random()*16)){
      const x=Math.round(y*lean+random()*26-13)
      const side=random()<.5?-1:1
      const bend=[x,-y],tip=[x+side*(3+Math.floor(random()*6)),-y-2]
      spine.push(bend,tip)
      if(y>32&&random()<.52){
       const fork=x+side*(9+Math.floor(random()*12))
       const end=fork+side*(8+Math.floor(random()*15))
       branches.push(...boltPixels([[x,-y],[fork,9-y],[fork-side*4,11-y],[end,22-y],[end+side*3,29-y]]))
       branches.push(...boltPixels([[fork,9-y],[fork+side*8,8-y],[end+side*6,15-y]]))
      }
     }
     const sparks=Array.from({length:150},(_,i)=>{
      const angle=random()*Math.PI*2,speed=30+random()*125
      const color=i>=120?'#fff16a':i>=90?'#ffffff':'#f4ffff'
      const trail=i>=120?'#ffb32e':i>=90?'#ffffff':'#55eaff'
      return {color,trail,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.42-35-random()*95,
       delay:random()*.075,life:.25+random()*.41}
     })
     return {...point,cycle,born:game.mission.time,spine:boltPixels(spine),branches,sparks}
    }

    function update(){
     const age=strikeAge(),cycle=strikeCycle()
     if(age>=0&&stormFlash()>0&&game.environment.lastFlashCycle!==cycle){
      game.environment.lastFlashCycle=cycle
      game.environment.stormStrike=modules.coreRandom.weather()<.25?createStrike(cycle):null
     }
     if(game.environment.stormStrike&&(game.environment.stormStrike.cycle!==cycle||age>=.74))game.environment.stormStrike=null
     if(game.environment.manualStrike&&game.mission.time-game.environment.manualStrike.born>=.74)game.environment.manualStrike=null
    }

    return {strikeAge, strikeCycle, stormFlash, lightningFlash, createStrike, update}
  }

  Object.assign(Ashfall, { createSystemsLightning })
})(window.Ashfall)
