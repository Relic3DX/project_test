(function (Ashfall) {
  'use strict'

  const { W, H, clamp, viewScale, viewW, viewH } = Ashfall

  function createRenderWeather(game, modules, env) {
    const { box } = modules.isoPrimitives

    function weatherPixel(x,y,w,h,color){
     game.render.context.fillStyle=color
     // Stabilize half-pixel rounding at 1.5x scale after coordinate wrapping.
     game.render.context.fillRect(Math.round(x*viewScale+1e-8)/viewScale,Math.round(y*viewScale+1e-8)/viewScale,w,h)
    }

    function drawHail(alpha){
     for(const stone of game.environment.hailstones){
      const cycle=game.mission.time*stone.speed+stone.offset
      const phase=cycle%1
      const falling=phase<.72
      const bounce=(phase-.72)/.28
      const height=falling?(.72-phase)*284:36*bounce*(1-bounce)
      const drift=falling?height*modules.systemsWeather.rainTilt():-bounce*8
      const pos=driftPosition(stone.x+game.environment.driftX*23-game.environment.flow.x*drift,stone.y+game.environment.driftY*23-game.environment.flow.y*drift+Math.floor(cycle)*113-height,W+16,H+16)
      const x=pos.x-8,y=pos.y-8
      game.render.context.globalAlpha=alpha*(falling?.78:1-bounce)
      weatherPixel(x,y,2,2,'#9cc8e7')
      weatherPixel(x,y,1,1,'#ffffff')
      if(!falling)weatherPixel(x-2,y+height,4,1,'#d7f6ff90')
     }
     game.render.context.globalAlpha=1
    }

    function drawRain(){
     const tilt=modules.systemsWeather.rainTilt(),opacity=Math.min(1,modules.worldClimate.rainStrength()*4)
     const lengthScale=1-.32*modules.worldClimate.weatherAmount('rain',2)-.7*modules.worldClimate.weatherAmount('rain',4)
     for(const a of game.environment.rain){
      const pos=driftPosition(a.x,a.y-Math.max(0,a.altitude),W+32,H+40)
      const x=pos.x-16,y=pos.y-20
      if(x<-10||x>W+10)continue
      if(a.altitude>0){
       const bottom=y
       if(bottom<0||bottom>H+12)continue
       const len=a.length*(1+game.environment.wind*.45)*lengthScale
       game.render.context.globalAlpha=opacity*(.17+.34*a.depth)
       for(let j=0;j<len;j+=2){
        weatherPixel(x-game.environment.flow.x*tilt*j,bottom-j*(1+game.environment.flow.y*tilt),1,2,j<len*.5?'#c7e9f8':'#87b6d4')
       }
       if(a.depth>.75)weatherPixel(x,bottom,1,1,'#e1f3fc')
      }else{
       const t=a.age/.18,r=1+4*t
       game.render.context.globalAlpha=opacity*(1-t)*.56
       weatherPixel(x-1,y+r*.4,2,1,'#abd6ec')
       for(const side of [-1,1]){
        weatherPixel(x+side*r,y,1,1,'#abd6ec')
        weatherPixel(x+side*r*.85,y-12*t*(1-t),1,1,'#e0f6ff')
       }
      }
     }
     game.render.context.globalAlpha=1
    }
    // Seamless low-resolution mist. Stretch the noise horizontally and quantize
    // opacity so the wisps share the same pixel grid as the landscape.
    function mistTile(seedValue,cloud=false){
     const tile=env.document.createElement('canvas')
     tile.width=320;tile.height=176
     const ctx=tile.getContext('2d')
     const field=(cols,rows)=>{
      const values=Array.from({length:cols*rows},()=>{
       seedValue=(Math.imul(seedValue,1664525)+1013904223)>>>0
       return seedValue/4294967296
      })
      const at=(x,y)=>values[(y%rows)*cols+x%cols]
      const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
      return (u,v)=>{
       const x=u*cols,y=v*rows,i=Math.floor(x),j=Math.floor(y)
       return mix(mix(at(i,j),at(i+1,j),x-i),mix(at(i,j+1),at(i+1,j+1),x-i),y-j)
      }
     }
     const bank=field(5,13),curl=field(12,28),detail=field(36,58)
     ctx.fillStyle=cloud?'#152b4b':'#c2dfde'
     for(let y=0;y<tile.height;y++)for(let x=0;x<tile.width;x++){
      const u=x/tile.width,v=y/tile.height
      const density=bank(u,v)*.57+curl(u,v)*.31+detail(u,v)*.12
      const band=cloud?Math.floor((density-.34)*9):Math.floor((density-.32)*12)
      if(band>0){
       ctx.globalAlpha=band*(cloud?.067:.027)
       ctx.fillRect(x,y,1,1)
      }
     }
     return tile
    }

    function wrapWorld(value,period){
     return ((value%period)+period)%period
    }
    // Drift is measured in world pixels. Only the final projection uses the camera.
    function driftPosition(x,y,w,h){
     const {cx,cy}=modules.isoCamera.worldCamera()
     return {
      x:wrapWorld(Math.round(x*viewScale)-cx,w*viewScale)/viewScale,
      y:wrapWorld(Math.round(y*viewScale)-cy,h*viewScale)/viewScale
     }
    }

    function mistPosition(i,w,h){
     return driftPosition(game.environment.driftX*(3+i*4)+5*Math.cos(game.mission.time*.4+i*3),game.environment.driftY*(3+i*4)+5*Math.sin(game.mission.time*.4+i*3),w,h)
    }

    function leafPosition(i){
     const leaf=game.environment.windLeaves[i]
     return driftPosition(leaf.x+game.environment.driftX*leaf.speed,leaf.y+game.environment.driftY*leaf.speed+game.mission.time*leaf.vertical+Math.sin(game.mission.time*leaf.frequency+leaf.phase)*leaf.sway,W+16,H+8)
    }
    function drawWind(alpha,gale=0){
     const {cx,cy}=modules.isoCamera.worldCamera()
     game.render.context.save()
     game.render.context.resetTransform()
     game.render.context.fillStyle='#ddf8eb'
     for(const gust of game.environment.gusts){
      const gustTime=game.mission.time+game.environment.galeDrift*.6
      const cycle=gustTime/gust.period+gust.phase
      const age=(cycle%1)*gust.period
      if(age>=1.35)continue
      const x=wrapWorld(Math.round(gust.x+game.environment.driftX*gust.speed)-cx,viewW+160)-80
      const y=wrapWorld(Math.round(gust.y+game.environment.driftY*gust.speed+Math.floor(cycle)*113+age*13)-cy,viewH+160)-80
      const head=age/.85
      const opacity=alpha*.68*Math.sin(Math.PI*age/1.35)
      let lastX,lastY
      for(let j=0;j<gust.points.length;j++){
       const behind=head-j/gust.points.length
       if(behind<0||behind>.82)continue
       const [u,v]=gust.points[j]
       const dx=Math.round(-game.environment.flow.x*u+game.environment.flow.y*v),dy=Math.round(-game.environment.flow.y*u-game.environment.flow.x*v)
       if(dx===lastX&&dy===lastY)continue
       lastX=dx
       lastY=dy
       game.render.context.globalAlpha=opacity*Math.min(1,behind*14,(.82-behind)*3)
       game.render.context.fillRect(x+dx,y+dy,1,1)
       if(j>15&&j<48){
        game.render.context.globalAlpha*=.55
        game.render.context.fillRect(x+dx+9,y+dy+5,1,1)
       }
       if(gale>0){
        game.render.context.globalAlpha*=gale*.7
        game.render.context.fillRect(x+dx+16,y+dy-12,2,1)
       }
      }
     }
     game.render.context.restore()
     drawWindLeaves(alpha*(1-modules.worldClimate.snowfallStrength()*.95))
    }

    function drawWindLeaves(alpha){
     const colors=['#427357','#86a761','#50817a','#95b59a','#548051','#aabc62','#909138','#c0b746','#ffe28c','#537533','#82a343','#c4ca69','#a54c2c','#d47b37','#ffbc5a','#b8552c','#e78432','#ffc35e']
     game.render.context.save()
     for(let i=0;i<game.environment.windLeaves.length;i++){
      const leaf=leafPosition(i)
      const color=colors[game.environment.windLeaves[i].color]
      game.render.context.globalAlpha=alpha*(.48+.18*Math.sin(game.mission.time*1.1+i))
      weatherPixel(leaf.x-8,leaf.y-4,3,1,color)
      if(Math.sin(game.mission.time*3+i*2)>0)weatherPixel(leaf.x-7,leaf.y-5,2,1,color)
      game.render.context.globalAlpha=alpha*(.1+.1*Math.sin(game.mission.time*3+i*2))
      weatherPixel(leaf.x-8,leaf.y-4,3,1,'#101c19')
     }
     game.render.context.restore()
    }

    function drawSkyTile(tile,origin){
     const w=tile.width*2,h=tile.height*2
     for(let y=origin.y-h;y<H;y+=h)for(let x=origin.x-w;x<W;x+=w)game.render.context.drawImage(tile,x,y,w,h)
    }

    function drawMist(alpha){
     game.render.mistTiles??=[mistTile(73),mistTile(419)]
     game.render.context.save()
     game.render.context.imageSmoothingEnabled=false
     game.render.context.globalAlpha=alpha*(1-.64*modules.coreClock.darkness())
     box(0,0,W,H,'#a5cbce0c')
     for(let i=0;i<2;i++){
      const tile=game.render.mistTiles[i]
      const w=tile.width*2,h=tile.height*2
      drawSkyTile(tile,mistPosition(i,w,h))
     }
     game.render.context.restore()
    }

    function drawWeather(){
     const current=modules.worldClimate.weatherParts(game.environment.weather.type)
     const previous=modules.worldClimate.weatherParts(game.environment.weather.previous)
     const mix=modules.worldClimate.weatherMix()
     const blend=modules.worldClimate.weatherAmount
     const clouds=previous.cloud*(1-mix)+current.cloud*mix
     const gale=blend('wind',4),storm=blend('wind',2),gusts=blend('wind',1)+gale+.32*blend('wind',5)+blend('wind',6)+storm*.64
     const fog=Math.min(1,(game.environment.weather.air?.fog??blend('wind',3))+.48*gale*modules.worldClimate.snowfallStrength())
     const snowfall=modules.worldClimate.snowfallStrength(),wet=modules.worldClimate.rainStrength()
     game.render.context.save()
     game.render.context.imageSmoothingEnabled=false
     // A single colour wash keeps combined effects readable in low light.
     const daylight=1-modules.coreClock.darkness()
     const shade=clouds*.055+blend('cloud',3)*.10+wet*.09+storm*.20
     game.render.context.globalAlpha=shade*(.45+.55*daylight)
     box(0,0,W,H,'#192e50')
     if(clouds>0&&daylight>.1){
      game.render.cloudTile??=mistTile(257,true)
      const origin=driftPosition(game.environment.driftX*12,game.environment.driftY*12,game.render.cloudTile.width*2,game.render.cloudTile.height*2)
      game.render.context.globalAlpha=daylight*Math.min(1,clouds,3.35-clouds)*(1-storm*.55)
      drawSkyTile(game.render.cloudTile,origin)
     }
     game.render.context.globalAlpha=1
     if(fog)drawMist(fog*(1-snowfall*.38))
     if(gusts)drawWind(gusts*(1-snowfall*.45-wet*.28),gale)
     if(snowfall){
      game.render.context.globalAlpha=snowfall
      modules.renderSnow.drawFlakes(snowfall)
     }
     drawRain()
     const hail=blend('rain',5)
     if(hail)drawHail(hail)
     game.render.context.restore()
    }

    return {
      weatherPixel,
      drawHail,
      drawRain,
      mistTile,
      wrapWorld,
      driftPosition,
      mistPosition,
      leafPosition,
      drawWind,
      drawWindLeaves,
      drawSkyTile,
      drawMist,
      drawWeather
    }
  }

  Object.assign(Ashfall, { createRenderWeather })
})(window.Ashfall)
