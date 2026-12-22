(function (Ashfall) {
  'use strict'

  const { ix, iy, createRandom } = Ashfall

  function createRenderExit(game, modules, env) {
    const { oval, glow, box } = modules.isoPrimitives

    function landingZone(){
     const radius=game.world.exitRadius*Math.SQRT2
     const half=Math.ceil(radius/2)+6
     if(!game.render.landingPaint){
      const tile=env.document.createElement('canvas')
      tile.width=4*half+1;tile.height=2*half+1
      const a=tile.getContext('2d')
      a.translate(2*half,half)
      const rnd=createRandom(7391)
      for(let y=-half;y<=half;y++)for(let x=-2*half;x<=2*half;x++){
       const r=Math.hypot(x,2*y),wear=rnd()
       const edge=radius+3*Math.sin(x*.17+y*.31)+2*Math.cos(y*.55)+rnd(5)
       if(r<edge){
        a.fillStyle=wear<.1?'#9ee69238':wear<.25?'#192f2c51':'#275c4840'
        a.fillRect(x,y,1,1)
       }
       // Measure the 12 dashes before isometric foreshortening.
       if(Math.abs(r-radius)<2.5&&Math.cos(12*Math.atan2(2*y,x))<.2&&wear>.09){
        a.fillStyle='#15382ed9';a.fillRect(x,y+1,1,1)
        a.fillStyle=wear<.22?'#71be8ac2':'#8afebadc'
        a.fillRect(x,y,1,1)
       }
      }
      game.render.landingPaint=tile
     }
     const {x,y}=flarePosition()
     game.render.context.drawImage(game.render.landingPaint,x-2*half,y-half)
    }

    function flarePosition(){
     return {x:Math.round(ix(game.world.exit)),y:Math.round(iy(game.world.exit))}
    }

    function flarePower(){
     return .85+.08*Math.sin(game.mission.time*17)+.05*Math.cos(game.mission.time*29)+.02*Math.sin(game.mission.time*51)
    }

    function flareSmoke(){
     const snowfall=modules.worldClimate.snowfallStrength()
     const wet=modules.worldClimate.rainStrength()+.5*snowfall
     const height=106-22*game.environment.wind-14*wet
     const count=50
     for(let i=0;i<count;i++){
      const age=(game.mission.time*.30+i/count)%1
      const spread=4+age*(20+6*game.environment.wind)
      const phase=i*2.4+age*5
      const gust=Math.sin(game.environment.windPhase*.62-age*4)
      const x=Math.round(age*(game.environment.flow.x*(6+game.environment.wind*(68+12*gust)))+Math.cos(phase)*spread*.65)
      const y=Math.round(-age*(height-game.environment.flow.y*game.environment.wind*24)+Math.sin(phase)*spread*.4)
      const r=Math.round(spread*(.68+.19*Math.sin(i*17)))
      game.render.context.globalAlpha=(1-age)**(1.25+wet*.6)
      oval(x,y,r,Math.round(r*.8),'#38de8360')
      oval(x+Math.round(r*.28),y-2,Math.ceil(r*.71),Math.ceil(r*.64),'#9dffc345')
     }
     game.render.context.globalAlpha=1
    }

    function signalFlare(){
     const {x,y}=flarePosition(),pulse=flarePower()
     game.render.context.save()
     game.render.context.translate(x,y)
     game.render.context.save();game.render.context.scale(1,.52)
     glow(0,0,49*pulse,'#33ff8166')
     game.render.context.restore()
     flareSmoke()
     glow(0,0,27*pulse,'#21ff72a0')
     glow(0,0,12*pulse,'#bcff9ce0')
     glow(0,0,6*pulse,'#f4ffceff')
     for(let i=0;i<30;i++){
      const age=(game.mission.time*(.8+.13*(i%5))+i*.618)%1
      const u=age*(Math.sin(i*37)*21+game.environment.flow.x*18*game.environment.wind*age)
      const v=-age*(27+i%7*4)+(19+game.environment.flow.y*game.environment.wind*8)*age*age
      game.render.context.globalAlpha=1-age*age
      box(u,v,1,age<.4?2:1,i%3?'#ccff9f':'#ffffff')
     }
     game.render.context.restore()
    }

    return {
      landingZone,
      flarePosition,
      flarePower,
      flareSmoke,
      signalFlare
    }
  }

  Object.assign(Ashfall, { createRenderExit })
})(window.Ashfall)
