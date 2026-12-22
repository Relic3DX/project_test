(function (Ashfall) {
  'use strict'

  const { W, H, createRandom } = Ashfall

  function createRenderSnow(game, modules, env) {
    const { box } = modules.isoPrimitives

    function drawFlakes(alpha){
     const gale=modules.worldClimate.weatherAmount('wind',4)
     box(0,0,W,H,'#beddf521')
     for(const f of game.environment.flakes){
      const pos=modules.renderWeather.driftPosition(f.x,f.y,W+16,H+16)
      const x=pos.x-8,y=pos.y-8
      game.render.context.globalAlpha=alpha*(.36+f.depth*.56)
      if(gale>0){
       game.render.context.globalAlpha*=gale*.56
       for(let j=1;j<=2+f.depth*4;j++)modules.renderWeather.weatherPixel(x-j*game.environment.flow.x,y-j*(game.environment.flow.y+.28),1,1,'#e1f4ff')
       const extra=modules.renderWeather.driftPosition(f.x+67,f.y+17,W+16,H+16)
       modules.renderWeather.weatherPixel(extra.x-8,extra.y-8,2,1,'#ffffff')
       game.render.context.globalAlpha=alpha*(.36+f.depth*.56)
      }
      if(f.depth>.92){
       modules.renderWeather.weatherPixel(x-1,y,3,1,'#edfbff');modules.renderWeather.weatherPixel(x,y-1,1,3,'#ffffff')
       modules.renderWeather.weatherPixel(x-1,y-1,3,3,'#efffff40')
      }else if(f.depth>.6)modules.renderWeather.weatherPixel(x,y,2,2,'#f1faff')
      else modules.renderWeather.weatherPixel(x,y,1,1,'#e1f4ff')
     }
     game.render.context.globalAlpha=alpha
    }

    function winterLayer(){
     const layer=env.document.createElement('canvas')
     const {width,height}=game.world
     layer.width=width+height;layer.height=Math.ceil((width+height)/2)
     const a=layer.getContext('2d')
     a.translate(height,0);a.transform(1,.5,-1,.5,0,0)
     a.beginPath();a.rect(0,0,width,height);a.clip()
     a.fillStyle='#d5e5f1';a.fillRect(0,0,width,height)
     const rnd=createRandom(game.world.seed)
     for(let i=0;i<8500;i++){
      a.fillStyle=i%3?'#ffffff33':'#82a2c72b'
      a.fillRect(rnd(width),rnd(height),rnd(32),rnd(24))
     }
     for(const road of game.world.roads){
      a.save()
      if(road.vertical)a.transform(0,1,1,0,0,0)
      for(let i=0;i<road.path.length-1;i++){
       const y=road.path[i]
       a.fillStyle='#91a8be88';a.fillRect(i,y-15-rnd(3),1,31+rnd(4))
       for(const j of [-9,7]){
        a.fillStyle='#738aa3aa';a.fillRect(i,y+j,1,3+rnd(2))
        a.fillStyle='#efefff88';a.fillRect(i,y+j+4,1,1)
       }
      }
      a.restore()
     }
     for(let i=0;i<36000;i++){
      a.fillStyle=i%3?'#ffffffa8':'#7396b95e'
      a.fillRect(rnd(width),rnd(height),rnd(5),2)
     }
     return layer
    }

    function snowFloor(){
     if(!game.environment.snow)return
     game.render.winterGround??=winterLayer()
     game.render.context.globalAlpha=.91*game.environment.snow;game.render.context.drawImage(game.render.winterGround,-game.world.height,0)
     for(const t of game.environment.tracks){
      game.render.context.save();game.render.context.translate(Math.round(t.x),Math.round(t.y));game.render.context.rotate(t.angle)
      game.render.context.globalAlpha=Math.min(1,game.environment.snow*3)*(1-(game.mission.time-t.born)/22)
      box(-3,0,6,2,'#edf6ff');box(-3,-1,2,2,'#657c92');box(0,-1,3,2,'#516981')
      game.render.context.restore()
     }
     game.render.context.globalAlpha=1
    }

    return {
      drawFlakes,
      winterLayer,
      snowFloor
    }
  }

  Object.assign(Ashfall, { createRenderSnow })
})(window.Ashfall)
