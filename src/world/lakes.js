(function (Ashfall) {
  'use strict'

  const { near } = Ashfall

  function createWorldLakes(game, modules, env) {
    // Sample a closed coastline. Integrate its area before scaling to the water budget.
    function* makeLakes(){
     game.world.lakes=[]
     const {width,height}=game.world
     const target=width*height*(.04+modules.coreRandom.rnd(.03))
     let remaining=target
     while(remaining>1&&game.world.lakes.length<10){
      const phases=Array.from({length:6},()=>modules.coreRandom.rnd(2*Math.PI))
      const profile=Array.from({length:256},(_,i)=>{
       const a=i*Math.PI/128
       return 1+.17*Math.sin(2*a+phases[0])+.13*Math.cos(3*a+phases[1])
        +.08*Math.sin(5*a+phases[2])+.047*Math.sin(9*a+phases[3])
        +.023*Math.cos(17*a+phases[4])+.012*Math.sin(31*a+phases[5])
      })
      const unitArea=profile.reduce((sum,r,i)=>{
       const next=profile[(i+1)%256]
       return sum+(r*r+r*next+next*next)*Math.PI/768
      },0)
      let area=Math.min(remaining,18000+modules.coreRandom.rnd(17500))
      if(remaining-area<10000)area=remaining>35000?remaining/2:remaining
      let placed=false
      for(let n=0;n<600;n++){
       if(n&&n%32===0)yield (target-remaining)/target
       if(n&&n%100===0)area*=.72
       const scale=Math.sqrt(area/unitArea),r=scale*Math.max(...profile)
       if(2*r+72>Math.min(width,height))continue
       const x=r+36+modules.coreRandom.rnd(width-2*r-72),y=r+36+modules.coreRandom.rnd(height-2*r-72),a={x,y}
       if(near(a,game.player,r+65)||near(a,game.world.exit,r+80)||near(a,game.world.obstacles[0],r+58))continue
       if(game.world.lakes.some(b=>near(a,b,r+b.r+48)))continue
       if(game.world.roads.some(road=>{
        const u=road.vertical?y:x,v=road.vertical?x:y
        for(let i=Math.max(0,Math.floor(u-r-44));i<=Math.min(road.path.length-1,u+r+44);i+=4)
         if((u-i)**2+(v-road.path[i])**2<(r+42)**2)return true
        return false
       }))continue
       game.world.lakes.push({x,y,r,area,shore:profile.map(v=>v*scale)})
       remaining-=area;placed=true;break
      }
      if(!placed)break
      yield (target-remaining)/target
     }
    }

    function lakeDepth(lake,dx,dy){
     const t=Math.atan2(dy,dx)*(128/Math.PI)+128,i=Math.floor(t)
     const a=lake.shore[i&255],b=lake.shore[(i+1)&255]
     return a+(b-a)*(t-i)-Math.sqrt(dx*dx+dy*dy)
    }

    function byWater(x,y,margin=0){
     return game.world.lakes.some(l=>{
      const dx=x-l.x,dy=y-l.y
      return dx*dx+dy*dy<=(l.r+margin)**2&&lakeDepth(l,dx,dy)>=-margin
     })
    }

    return {
      makeLakes,
      lakeDepth,
      byWater
    }
  }

  Object.assign(Ashfall, { createWorldLakes })
})(window.Ashfall)
