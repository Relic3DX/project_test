(function (Ashfall) {
  'use strict'

  const { dist, W, H, halfView, viewScale, clamp, goalColors, pinColors, itemDefinitions, materialIds, ix, iy, isRock } = Ashfall

  function createUiMap(game, modules, env) {
    const { label, box, oval, disk } = modules.isoPrimitives
    let surveyed,painted=0

    function updateFog(){
     const points=game.navigation.surveyPoints,canvas=game.render.fogCanvas,ctx=game.render.fogContext
     if(surveyed!==points){
      surveyed=points;painted=0
      canvas.width=W;canvas.height=H
      ctx.fillStyle='rgba(3,14,24,.63)';ctx.fillRect(0,0,W,H)
     }
     for(;painted<points.length;painted++){
      const {x,y}=modules.systemsNavigation.mapPixel(points[painted])
      ctx.save();ctx.translate(x,y);ctx.scale(1,.5)
      ctx.globalCompositeOperation='destination-out'
      const fade=ctx.createRadialGradient(0,0,0,0,0,32)
      fade.addColorStop(0,'#000');fade.addColorStop(.38,'#000')
      fade.addColorStop(.8,'#00000022');fade.addColorStop(1,'#00000000')
      ctx.fillStyle=fade;ctx.fillRect(-32,-32,64,64);ctx.restore()
     }
    }

    function drawFog(){
     updateFog()
     game.render.context.drawImage(game.render.fogCanvas,0,0)
    }

    function drawGoalMap(goal,dot){
     for(const [row,id] of materialIds.entries()){
      if(!goal.left[id])continue
      const closest=game.world.obstacles.filter(t=>modules.systemsHarvesting.resource(t)===id).sort((a,b)=>dist(game.player,a)-dist(game.player,b)).slice(0,Math.min(5,goal.left[id]))
      for(const t of closest){dot(t,3.8,'#07131d');dot(t,2.7,goalColors[id])}
      label(itemDefinitions[id].name+' ×'+goal.left[id],48,45+row*13,goalColors[id],9)
     }
     box(37,232,406,12,'#0c161cf0')
     label(goal.summary,240,241,'#ffdb8d',9,'center')
    }

    function drawMap(){
     box(0,0,W,H,'#0e1e25')
     game.render.context.save()
     const {width,height}=game.world,scale=modules.systemsNavigation.mapScale()
     const corners=[{x:0,y:0},{x:width,y:0},{x:width,y:height},{x:0,y:height}].map(modules.systemsNavigation.mapPixel)
     game.render.context.beginPath();game.render.context.moveTo(corners[0].x,corners[0].y)
     for(const corner of corners.slice(1))game.render.context.lineTo(corner.x,corner.y)
     game.render.context.closePath();game.render.context.clip()
     box(44,36,392,196,'#537873')
     for(const lake of game.world.lakes){
      const pos=modules.systemsNavigation.mapPixel(lake),s=scale
      const tile=modules.renderWater.lakeTile(lake)
      game.render.context.drawImage(tile,pos.x-tile.width*s/2,pos.y-tile.height*s/2,tile.width*s,tile.height*s)
     }
     for(const t of game.world.obstacles){
      if(t.kind==='station')continue
      const a=modules.systemsNavigation.mapPixel(t)
      oval(a.x,a.y,3,2,isRock(t)?'#71848a':'#39625b')
     }
     for(const road of game.world.roads)for(let u=0;u<road.path.length-1;u+=4){
      const a=modules.systemsNavigation.mapPixel(modules.worldRoads.roadPoint(road,u))
      box(a.x,a.y,2,1,'#e1bc81')
     }
     const dot=(o,r,col)=>{const a=modules.systemsNavigation.mapPixel(o);disk(a.x,a.y,r,col)}
     for(const o of game.world.obstacles)if(o.kind==='station'){
      const a=modules.systemsNavigation.mapPixel(o)
      box(a.x-2,a.y-2,4,4,'#a4deff')
     }
     for(const f of game.world.radiationZones){
      const pos=modules.systemsNavigation.mapPixel(f)
      game.render.context.drawImage(modules.renderTerrain.radiationTile(f),pos.x-f.rx*scale,pos.y-f.ry*scale,f.width*scale,f.height*scale)
     }
     drawFog()
     const pos=modules.systemsNavigation.mapPixel(game.player),angle=modules.systemsVisibility.facing()
     game.render.context.fillStyle='#ffefb144';game.render.context.beginPath();game.render.context.moveTo(pos.x,pos.y)
     game.render.context.arc(pos.x,pos.y,14,angle-halfView,angle+halfView);game.render.context.closePath();game.render.context.fill()
     game.render.context.restore()
     if(game.save.profile.tracked.length)drawGoalMap(modules.systemsEconomy.plan(modules.systemsInventory.totals()),dot)
     if(game.world.exit)dot(game.world.exit,7,'#6be4ad')
     dot(game.player,5,'#132330');dot(game.player,3.5,'white')
     drawPins()
    }

    function drawPins(){
     game.navigation.pins.forEach((o,i)=>{
      if(!o)return
      const {x,y}=modules.systemsNavigation.mapPixel(o)
      disk(x,y,7,'#102029');disk(x,y,5.6,pinColors[i])
      label(i+1,x,y+3,'#101722',9,'center')
     })
     const count=game.navigation.pins.filter(Boolean).length
     box(0,0,W,24,'#0c161cf9')
     label('TY · BIELA    PRESKÚMANÉ · SVETLÉ    ODCHOD · ZELENÁ',240,15,'white',8,'center')
     box(0,244,W,26,'#0c161cf9')
     label('BODY '+count+'/3   ·   '+(count===3?'PLNÉ  ·  ':'KLIK PRIDÁ  ·  ')+'KLIK NA BOD ZMAŽE   ·   M ZAVRIE',240,259,'#ffd397',9,'center')
    }

    function drawNavigation(){
     const ctx=game.render.hudContext
     // Distances follow the world canvas. Icons and numbers follow the HUD scale.
     const sx=game.render.hudCanvas.width/W,sy=game.render.hudCanvas.height/H
     function pointer(o,color,index){
      const dx=(ix(o)-ix(game.player))*sx/viewScale,dy=(iy(o)-iy(game.player))*sy/viewScale
      const angle=Math.atan2(dy,dx)
      let radius=81*sy
      if(index!==undefined){
       radius=Math.min(Math.hypot(dx,dy),(65-index*15)*sy)
       if(radius<13*sy)return
      }else{
       // Keep the guide between the player and the flare on approach.
       radius=clamp(Math.hypot(dx,dy)*(1-42/Math.max(42,dist(o,game.player))),14*sy,radius)
      }
      ctx.save()
      ctx.translate(Math.round(game.render.hudCanvas.width/2+Math.cos(angle)*radius),
                    Math.round(game.render.hudCanvas.height/2+Math.sin(angle)*radius))
      if(index!==undefined){
       modules.uiHud.panel(-8,-8,16,16)
       modules.uiHud.hudText(index+1,0,4.5,color,13,'center')
      }
      ctx.rotate(angle)
      ctx.scale(game.render.hudScale,game.render.hudScale)
      if(index!==undefined)ctx.translate(13,0)
      ctx.beginPath()
      ctx.moveTo(-3,-5);ctx.lineTo(2,0);ctx.lineTo(-3,5)
      ctx.lineCap='square';ctx.lineJoin='miter'
      ctx.strokeStyle='#09171dee';ctx.lineWidth=5;ctx.stroke()
      ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke()
      ctx.restore()
     }
     if(game.world.exit&&!game.mission.extractionProgress)pointer(game.world.exit,'#85e7bf')
     game.navigation.pins.forEach((o,i)=>{if(o)pointer(o,pinColors[i],i)})
    }

    return {
      updateFog,
      drawGoalMap,
      drawMap,
      drawPins,
      drawNavigation
    }
  }

  Object.assign(Ashfall, { createUiMap })
})(window.Ashfall)
