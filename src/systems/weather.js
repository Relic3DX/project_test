(function (Ashfall) {
  'use strict'

  const { W, H, clamp, dist, iy, ix, viewW, viewH } = Ashfall

  function createSystemsWeather(game, modules, env) {
    const random=modules.coreRandom.weather

    function newDrop(initial=false){
     const depth=random(),height=85+random()*180
     return {
      x:random()*(W+32),
      y:random()*(H+40),
      altitude:initial?height*random():height,
      speed:190+depth*240,length:3+depth*6,depth,
      splash:random()<.32
     }
    }

    function rainTilt(){return .04+game.environment.wind*(.39+.09*Math.sin(game.environment.windPhase*.62))}

    function stepRain(dt){
     const strength=modules.worldClimate.rainStrength()
     if(strength===0){game.environment.rain.length=0;return}
     const tilt=rainTilt(),n=Math.ceil(370*strength)
     if(game.environment.rain.length>n)game.environment.rain.length=n
     while(game.environment.rain.length<n)game.environment.rain.push(newDrop(true))
     for(let i=0;i<game.environment.rain.length;i++){
      const a=game.environment.rain[i]
      if(a.altitude>0){
       const fall=dt*a.speed*(1+game.environment.wind*.35)
       const shift=Math.min(a.altitude,fall)*tilt
       a.x+=game.environment.flow.x*shift
       a.y+=game.environment.flow.y*shift
       a.altitude-=fall
       if(a.altitude<=0)a.age=0
      }else{
       a.age+=dt
       if(!a.splash||a.age>.18)game.environment.rain[i]=newDrop()
      }
     }
    }

    // A gust traces a low wave, curls at its leading edge, then fades from the tail.
    function makeGust(i){
     const length=65+Math.floor(random()*52)
     const bend=4+random()*5
     const direction=i%2?1:-1
     const points=[]
     for(let j=0;j<=length;j++){
      const t=j/length
      const y=direction*bend*Math.sin(t*Math.PI*2)*(1-t)+t*7
      points.push([-j,Math.round(y)])
     }
     if(i%3!==0){
      const radius=bend*1.6
      for(let j=1;j<=72;j++){
       const angle=j*.083,r=radius*(1-j/110)
       points.push([-length-Math.round(Math.sin(angle)*r),7+direction*Math.round((radius-Math.cos(angle)*r)*.64)])
      }
     }
     return {points,x:random()*viewW,y:(i+random())*(viewH+60)/9,
      speed:105+random()*60,period:1.75+random()*1.1,phase:i*.38197}
    }

    function resetSnow(){
     game.environment.tracks=[];game.environment.lastStep={x:game.player.x,y:game.player.y};game.environment.footSide=1
     game.environment.flakes=Array.from({length:195},()=>({
      x:random()*(W+16),y:random()*(H+16),
      depth:random(),phase:random()*6.28
     }))
    }

    function stepSnow(dt){
     const falling=modules.worldClimate.snowfallStrength()
     const snowSpeed=game.environment.weather.air?1-.3*clamp((-5-game.environment.weather.air.temp)/5,0,1):1
     const gale=modules.worldClimate.weatherAmount('wind',4)
     if(falling>0)for(const f of game.environment.flakes){
      const speed=(15+f.depth*36)*snowSpeed
      f.x+=dt*(Math.sin(game.mission.time*1.6+f.phase)*12+game.environment.flow.x*game.environment.wind*speed*(1.1+gale*2))
      f.y+=dt*(speed*(1+game.environment.flow.y*game.environment.wind*.45)+Math.sin(game.mission.time*2.2+f.phase)*5)
     }
     if(game.environment.snow<.045){game.environment.tracks.length=0;game.environment.lastStep={x:game.player.x,y:game.player.y};return}
     while(game.environment.tracks.length&&game.mission.time-game.environment.tracks[0].born>22)game.environment.tracks.shift()
     const distance=dist(game.environment.lastStep,game.player)
     if(distance>=9){
      const angle=Math.atan2(iy(game.player)-iy(game.environment.lastStep),ix(game.player)-ix(game.environment.lastStep))
      if(distance<24)game.environment.tracks.push({x:ix(game.player)-Math.sin(angle)*game.environment.footSide*2.4,y:iy(game.player)+Math.cos(angle)*game.environment.footSide*1.7,angle,born:game.mission.time})
      game.environment.footSide*=-1;game.environment.lastStep={x:game.player.x,y:game.player.y}
     }
    }

    function resetPuddles(){
     game.environment.puddles.length=0
     for(let i=0;i<720;i++){
      const x=12+random()*(game.world.width-24),y=12+random()*(game.world.height-24)
      if(modules.worldLakes.byWater(x,y,10))continue
      const road=modules.worldRoads.onRoad(x,y,15)
      const size=4+random()*(road?15:9)
      game.environment.puddles.push({x:Math.round(x-y),y:Math.round((x+y)/2),size,phase:random()*6.28})
     }
    }

    function initialize(){
      game.environment.hailstones=Array.from({length:130},()=>({
        x:random()*(W+16),y:random()*(H+16),
        speed:1.3+random()*.54,offset:random()
      }))
      game.environment.windLeaves=Array.from({length:18},()=>({
        x:random()*(W+16),y:random()*(H+8),
        speed:100+random()*96,vertical:2+random()*16,
        sway:3+random()*7,frequency:1.4+random()*1.7,
        phase:random()*Math.PI*2,color:Math.floor(random()*18)
      }))
      game.environment.gusts=Array.from({length:9},(_,i)=>makeGust(i))
    }

    return {initialize, rainTilt, stepRain, resetSnow, stepSnow, resetPuddles}
  }

  Object.assign(Ashfall, { createSystemsWeather })
})(window.Ashfall)
