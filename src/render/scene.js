(function (Ashfall) {
  'use strict'

  const {
    fallingTree, stump, rubble, drawCraters, craterDepth, centerX, centerY, near, clamp, viewScale, W, H,
    ix, iy, workDirection, isObstacle, isRock, isSupply
  } = Ashfall

  function createRenderScene(game, modules, env) {
    const { oval, box, block, glow } = modules.isoPrimitives

    function radiationParticles(f){
     for(const m of f.motes){
      const age=(m.phase+game.mission.time*m.speed)%22
      const x=f.originX+m.x+Math.sin(m.phase+game.mission.time*.95)*3,y=f.originY+m.y-age
      if(m.phase<9)oval(x,y+age*.6,7,4,'#cc84ff19')
      game.render.context.globalAlpha=Math.min(1,(22-age)/5)
      box(x,y,1,2,'#ffd9fc')
     }
     game.render.context.globalAlpha=1
    }

    function scene(data=modules.renderAnimation.sceneData()){
     const {cx,cy,visible,visibleEnemies,visibleCrates,obstacles,decor,showExit,actors,teammates}=data
     game.render.context.imageSmoothingEnabled=false
     game.render.context.drawImage(game.render.terrainCanvas,-cx-game.world.height,-cy)
     game.render.context.save();game.render.context.translate(centerX-cx,centerY-cy)
     const sun=modules.renderLighting.sunLight()
     const renderedEnemies=game.world.enemies.filter(o=>modules.renderAnimation.alpha(o)>0&&visible(o))
     modules.renderTerrain.drawGrass(cx,cy,sun)
     modules.renderSnow.snowFloor()
     modules.renderTerrain.exposedDetails(cx,cy)
     modules.renderWater.drawLakes(cx,cy)
     modules.renderWater.drawMoisture(cx,cy,sun,renderedEnemies)
     const visiblePatches=game.world.radiationZones.filter(f=>Math.abs(f.originX-cx)<centerX+f.rx+10&&Math.abs(f.originY-cy)<centerY+f.ry+30)
     for(const f of visiblePatches)game.render.context.drawImage(modules.renderTerrain.radiationTile(f),f.originX-f.rx,f.originY-f.ry)
     for(const mark of game.effects.scorchMarks){
      if(Math.abs(mark.x-cx)>centerX+16||Math.abs(mark.y-cy)>centerY+8)continue
      const age=game.mission.time-mark.born
      game.render.context.globalAlpha=1-.9*Math.max(0,game.environment.snow-mark.snow)
      game.render.context.drawImage(modules.renderDecals.scorchTile(mark),mark.x-16,mark.y-8)
      game.render.context.globalAlpha=1
      if(age<3.8)modules.renderFire.drawStrikeFire(mark,age)
     }
     drawCraters(game,modules,env,cx,cy)
     if(showExit)modules.renderExit.landingZone()
     game.render.context.drawImage(game.render.combatFloor,-game.world.height,0)
     for(const object of game.world.exitDecor)if(object.leak)modules.renderProps.oilPool(object)
     modules.renderCombat.drawFallenEnemies(cx,cy)
     if(sun.strength>.002||sun.flash>.01){
      const casters=modules.renderShadows.shadowCasters(visibleEnemies,visibleCrates,teammates)
      if(sun.strength>.002)modules.renderShadows.solarShadows(sun,cx,cy,casters)
      if(sun.flash>.01)modules.renderShadows.solarShadows({dx:-.68,dy:.46,strength:sun.flash*.38,softness:.55},cx,cy,casters)
     }
     for(const f of visiblePatches)radiationParticles(f)
     for(let t of game.world.remains.filter(visible)){
      let x=ix(t),y=iy(t)
      if(t.burnt){
       block(x,y,6,6,'#4d4036','#2b2626','#191923')
       box(x-3,y-8,2,4,'#211d21')
       box(x+1,y-6,1,3,'#635248')
      }else if(isRock(t)){
       rubble(box,t,x,y,game.mission.time-t.fallen)
      }else{
       const art=modules.renderVegetation.buildTree(t)
       fallingTree(game.render.context,t,x,y-8,(game.mission.time-t.fallen)/.65,game.environment.snow,undefined,art)
       stump(game.render.context,box,t,Math.round(x),Math.round(y),art)
      }
     }
     const seenCrates=game.world.crates.filter(o=>modules.renderAnimation.alpha(o)>0&&visible(o))
     const objects=[game.player,...obstacles,...decor,...seenCrates,...renderedEnemies]
     if(game.player.expeditionResult)objects.shift()
     objects.push(...teammates)
     objects.sort((a,b)=>iy(a)-iy(b))
     for(let t of objects)if(isObstacle(t)){
      const radius=t.trunk?t.trunk+4:t.kind==='station'?35:t.r
      game.render.context.fillStyle='#09192740';game.render.context.beginPath();game.render.context.ellipse(ix(t),iy(t),radius,radius*.48,0,0,7);game.render.context.fill()
     }
     for(const a of [...seenCrates,...decor]){
      game.render.context.globalAlpha=isSupply(a)?1:modules.renderAnimation.alpha(a)
      oval(ix(a),iy(a),11,4,'#10192859')
     }
     game.render.context.globalAlpha=1
     const workBehind=game.harvesting.progress&&workDirection(game.player,game.harvesting.target).y<0
     for(let a of objects){
      let x=Math.round(ix(a)),y=Math.round(iy(a))
      if(a.kind==='player'||a.kind==='enemy')y+=Math.round(craterDepth(game,a))
      if(a.kind==='player'&&a.hp<=0)modules.renderActors.prone(x,y,a)
      else if(a.kind==='player'){
       if(a===game.player&&workBehind)modules.renderCombat.tool(x,y)
       modules.renderActors.explorer(x,y,undefined,a)
      }
      else if(isObstacle(a)){
       if(isRock(a)&&game.harvesting.target===a&&game.harvesting.progress>0&&game.harvesting.progress*3.75%1>.75)x+=Math.round(2*Math.sin(game.mission.time*85))
       game.render.context.globalAlpha=modules.renderAnimation.opacity(a)
       if(a.kind==='station')modules.renderProps.cabin(x,y,game.environment.snow)
       else if(isRock(a))modules.renderProps.stone(x,y,a)
       else {
        modules.renderVegetation.drawTree(a,x,y)
        if(a.ignited!==undefined){
         const age=game.mission.time-a.ignited
         for(let i=0;i<6;i++){
          const rise=Math.min(1,age*.65)*i*a.height*.13
          modules.renderFire.drawFlame(x+Math.sin(i*5)*5,y-rise,14+5*Math.sin(game.mission.time*13+i),game.mission.time*12+i)
         }
        }
       }
       modules.renderCombat.drawHoles(a,x,y)
       game.render.context.globalAlpha=1
      }else if(a.kind==='enemy'){game.render.context.globalAlpha=modules.renderAnimation.alpha(a);modules.renderActors.drone(x,y,a);game.render.context.globalAlpha=1}
      else if(a.kind==='supplyBarrel')modules.renderProps.supplyBarrel(x,y,a)
      else if(isSupply(a))modules.renderProps.supplyCrate(x,y,a)
      else if(a.kind==='crate'){game.render.context.globalAlpha=modules.renderAnimation.alpha(a);modules.renderProps.chest(x,y);modules.renderCombat.drawHoles(a,x,y);game.render.context.globalAlpha=1}
      if(isSupply(a))modules.renderCombat.drawHoles(a,x,y)
     }
     if(game.render.showOcclusionBounds){
      game.render.context.save()
      game.render.context.strokeStyle='#ffdf55';game.render.context.lineWidth=1
      for(const object of objects.filter(isObstacle)){
       const {width,height}=modules.isoDepth.occlusionSize(object),x=ix(object),y=iy(object)
       game.render.context.beginPath()
       if(isRock(object)&&object.kind!=='container')game.render.context.ellipse(x,y-height/2,width,height/2,0,0,Math.PI*2)
       else game.render.context.rect(x-width,y-height,width*2,height)
       game.render.context.stroke()
      }
      game.render.context.fillStyle='#ff5a78'
      for(const actor of actors){
       const offsets=actor.kind==='player'?[-23,-17,-11]:[-15,-11,-7]
       const width=actor.kind==='player'?5:7
       for(const offset of offsets)for(const side of [-1,0,1])game.render.context.fillRect(ix(actor)+side*width-1,iy(actor)+offset-1,2,2)
      }
      game.render.context.restore()
     }
     // Keep the entire flare visible above the supplies on every map edge.
     if(showExit)modules.renderExit.signalFlare()
     if(game.harvesting.progress&&!workBehind)modules.renderCombat.tool(Math.round(ix(game.player)),Math.round(iy(game.player)+craterDepth(game,game.player)))
     modules.renderCombat.fragments()
     for(let a of seenCrates){
      game.render.context.globalAlpha=modules.renderAnimation.alpha(a)
      let x=ix(a),y=iy(a)-22+Math.round(Math.sin(game.mission.time*3)*2)
      if(!near(a,game.player,24)){box(x-3,y,7,2,'#ffec85');box(x-1,y+2,3,2,'#ffec85')}
     }
     game.render.context.globalAlpha=1
     for(const shot of game.combat.shots)modules.renderCombat.drawProjectile(shot)
     modules.renderFire.drawFires(cx,cy)
     modules.renderFire.drawThrows()
     modules.renderCombat.drawCombatEffects()
     game.render.context.restore()
     modules.renderLighting.drawMotes()
     game.render.context.globalAlpha=sun.direct*(1-modules.coreClock.darkness())
     glow(centerX-clamp(sun.dx,-1,1)*280,0,350,['#ffd67c30','#7edaff22','#ff90662a'][game.mission.region])
     game.render.context.globalAlpha=1
    }

    function draw(data){
     modules.renderDecals.flush()
     game.render.context.setTransform(viewScale,0,0,viewScale,0,0)
     game.render.hudCanvas.hidden=game.navigation.mapOpen
     if(game.navigation.mapOpen){modules.uiMap.drawMap();return}
     modules.uiMap.updateFog()
     data??=modules.renderAnimation.sceneData()
     game.render.context.save()
     game.render.context.resetTransform()
     scene(data)
     modules.renderLighting.lighting(data.visibleCrates)
     game.render.context.restore()
     modules.renderWeather.drawWeather()
     modules.renderLighting.drawPeripheralShade()
     modules.renderLightning.drawLightning()
     if(game.player.damageFlashUntil>game.mission.time)box(0,0,W,H,'#ff402322')
     if(game.mission.extractionProgress)modules.uiHud.drawExitCountdown()
     modules.uiHud.drawHud()
     if(game.player.hp>0&&!game.player.expeditionResult&&!game.player.reviving)modules.uiHud.drawCrosshair()

    }

    return {
      radiationParticles,
      scene,
      draw
    }
  }

  Object.assign(Ashfall, { createRenderScene })
})(window.Ashfall)
