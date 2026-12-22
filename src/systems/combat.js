(function (Ashfall) {
  'use strict'

  const {
    craterDepth, near, centerX, centerY, clamp, weaponDefinition, ix, iy, zombieFrame,
    pixelAt, parts, sightPoint, entityDefinition, isObstacle
  } = Ashfall

  function createSystemsCombat(game, modules, env) {
    function resetCombat(){
     game.combat.throwables.length=0
     game.combat.blasts.length=0
     game.world.craters.length=0
     for(const fire of game.combat.fires)modules.coreEvents.emit('fireExpired',{fireId:fire.id})
     game.combat.fires.length=0
     game.combat.fallenEnemies.length=0
     modules.systemsParticles?.resetCombatEffects()
    }

    function overBody(target,x,y){
     return Math.abs(x-target.x)<=(target.body?.hitWidth??11)&&Math.abs(y-target.y+1)<=6
    }

    function aimedBody(actor=game.player){
     const sight=sightPoint(game,actor)
     const x=Math.round(ix(actor))+sight.x-centerX
     const y=Math.round(iy(actor))+sight.y-centerY
     for(const body of game.combat.fallenEnemies){
      if(game.mission.time-body.born<.19)continue
      const center={x:ix(body)+body.slideX,y:iy(body)+body.slideY,body}
      if(overBody(center,x,y))return center
     }
    }

    function sever(enemy,shot,part){
     if(enemy.missing&part)return
     const pixels=zombieFrame(enemy,game.mission.time).pixels.filter(pixel=>pixel[3]===part)
     if(!pixels.length)return
     enemy.missing|=part
     modules.systemsParticles?.scatterLimb(enemy,shot,part,pixels)
    }

    function fallEnemy(enemy,shot,impulse=1){
     const x=enemy.x,y=enemy.y
     const screenX=ix(enemy),screenY=iy(enemy)
     for(let i=0;i<3;i++)modules.systemsMovement.move(enemy,shot.dx*2*impulse,shot.dy*2*impulse)
     const body={id:enemy.id,kind:'corpse',x,y,slideX:ix(enemy)-screenX,slideY:iy(enemy)-screenY,
      born:game.mission.time,side:shot.dx>=shot.dy?1:-1,hitWidth:16}
     if(modules.systemsParticles){
      body.pool=modules.systemsParticles.bloodPool()
      body.frame=zombieFrame(enemy,game.mission.time)
     }
     game.combat.fallenEnemies.push(body)
    }

    function aimedEnemy(p=game.player,view){
     const sight=sightPoint(game,p)
     const x=Math.round(ix(p))+sight.x-centerX
     const y=Math.round(iy(p))+sight.y-centerY
     let best
     for(const enemy of (view??game).world.enemies){
      const u=x-Math.round(ix(enemy)),v=y-Math.round(iy(enemy))-Math.round(craterDepth(view??game,enemy))
      if(enemy.hp<=0||Math.abs(u)>31||v>5||v< -42||!modules.systemsVisibility.canSeeEnemyFrom(p,enemy,view))continue
      const frame=zombieFrame(enemy,view?.time??game.mission.time)
      const point=pixelAt(frame,u,v,p.weaponId==='mosin'&&p.weapon.scope.fade===1?0:1)
      if(point&&(!best||iy(enemy)>=iy(best.enemy)))best={enemy,...point}
     }
     return best
    }

    // Sample the projected ray at the target's depth, not the leading edge
    // of a circular footprint. The cursor offset is fixed at firing time.
    function contact(s,f){
     if(f.hp<=0)return
     if(!f.traits)return near(f,s,10)?{part:parts.torso,x:0,y:-11}:undefined
     const dx=s.dx-s.dy,dy=(s.dx+s.dy)/2
     const u=ix(s)-ix(f),v=iy(s)-iy(f)
     if(Math.abs(u)>36||Math.abs(v)>26)return
     const past=(u*dx+v*dy)/(dx*dx+dy*dy)
     if(past<0||past>5)return
     const t=s.aim?Math.min(1,(s.travel-past)/s.range):0
     const x=u-dx*past+(s.aim?.x??0)*t,y=v-dy*past-11+(s.startDepth||0)*(1-t)+(s.endDepth||0)*t-Math.round(craterDepth(game,f))+((s.aim?.y??-11)+11)*t
     const frame=zombieFrame(f,game.mission.time)
     const point=pixelAt(frame,x,y)
     if(!point)return
     // Preserve the selected joint through a short animation step. A moving
     // target can still leave the ray, and spread can still hit another part.
     if(f===s.aim?.enemy&&!(f.missing&s.aim.part)&&Math.hypot(x-s.aim.x,y-s.aim.y)<1.5)return s.aim
     return point
    }

    function hitEnemy(a,s,hit){
      modules.systemsParticles?.sprayBlood(a,s,Math.max(1,-hit.y),hit.x)
      const hits=s.volley?(s.volley.get(a)||0)+1:0
      if(s.volley)s.volley.set(a,hits)
      modules.systemsHealth.damageActor(a,s.damage??1,'shot',s.shooterId)
      a.lastPart=hit.part
      if(hit.part!==parts.torso&&(hit.part!==parts.head||a.hp<=0)){
       sever(a,s,hit.part)
      }
      if(!s.volley||hits===1)modules.coreEvents.emit('enemyImpact',{actorId:a.id,source:'shot'})
      const impulse=1+hits*.23
      a.hit=.11;a.alert=true
      if(a.hp<=0)fallEnemy(a,s,impulse)
      else{
       a.stagger=.105
       a.pushX=s.dx*48*impulse
       a.pushY=s.dy*48*impulse
      }
    }

    function updateShots(dt){
     // Keep collision samples at most four world units apart.
     const distance=650*dt
     const steps=Math.max(1,Math.ceil(distance/4)),stride=distance/steps
     if(game.combat.shots.length)game.combat.shots=game.combat.shots.filter(s=>{
     for(let i=0;i<steps;i++){
     const advance=s.target?Math.min(stride,s.range-s.travel):stride
     s.x+=s.dx*advance;s.y+=s.dy*advance
     s.travel+=advance
     if(s.x<0||s.x>game.world.width||s.y<0||s.y>game.world.height)return false
     const obstacle=modules.worldSpatial.at(s.x,s.y).find(({object})=>blocksShot(object,s))?.object
     if(obstacle){
      modules.systemsParticles?.surfaceHit(obstacle,s)
      return false
     }
     if(s.coverDistance!==undefined&&s.travel>=s.coverDistance)return false
     let hit
     const a=game.world.enemies.find(f=>(hit=contact(s,f)))
     const groundHit=s.target&&s.travel>=s.range
     if(!a&&!groundHit)continue
     if(a){
      hitEnemy(a,s,hit)
     }else{
      if(!overBody(s.target,ix(s),iy(s)))return false
      modules.systemsParticles?.hitBody(s.target)
      if(!s.volley?.has(s.target.body)){
       modules.coreEvents.emit('enemyImpact',{source:'body'})
       s.volley?.set(s.target.body,1)
      }
     }
     return false
     }
     return true
     })
     modules.entitiesActors.removeDeadEnemies()
    }

    function blocksShot(object,shot){
     const radius=object.r??entityDefinition(object).shotRadius
     const dx=shot.x-object.x,dy=shot.y-object.y
     if(dx*dx+dy*dy>=radius*radius)return false
     // A player can stand inside a loot crate and shoot out of it.
     if(!isObstacle(object)&&shot.travel<2*radius){
      const startX=dx-shot.dx*shot.travel,startY=dy-shot.dy*shot.travel
      if(startX*startX+startY*startY<radius*radius)return false
     }
     return true
    }

    // A scoped miss still launches a real round. Retain only the first
    // intersection, not the historical world, if a blocker disappears in flight.
    function coverDistance(world,shot){
      let nearest=Infinity
      for(const group of [world.obstacles,world.crates,world.exitDecor]){
        for(const object of group){
          const dx=object.x-shot.x,dy=object.y-shot.y
          const along=dx*shot.dx+dy*shot.dy
          const radius=object.r??entityDefinition(object).shotRadius
          const cross=dx*shot.dy-dy*shot.dx
          if(along+radius<0||Math.abs(cross)>=radius)continue
          const travel=Math.max(0,along)
          if(!blocksShot(object,{x:shot.x+shot.dx*travel,y:shot.y+shot.dy*travel,
            dx:shot.dx,dy:shot.dy,travel}))continue
          nearest=Math.min(nearest,Math.max(0,along-Math.sqrt(radius*radius-cross*cross)))
        }
      }
      return nearest
    }

    function fireShot(p=game.player,view){
     const w=p.weapon,definition=weaponDefinition(p)
     if(w.ammo<=0||w.boltPending||w.bolt||w.reload)return
     const scoped=definition.action==='bolt'&&w.scope.fade===1
     // Apply the cone in screen space before converting to the isometric axes.
     if(!scoped||p.weaponId!=='mosin')view=undefined
     let aim=aimedEnemy(p,view)
     // Resolve the sampled pose back to a live entity before applying any effects.
     const pose=aim?.enemy
     if(view&&aim){
      const live=game.world.enemies.find(e=>e.id===pose.id&&e.hp>0)
      aim=live?{...aim,enemy:live}:undefined
     }
     const target=aim?null:aimedBody(p)
     const anchor=aim?{x:ix(pose),y:iy(pose)}:target
     const sight=sightPoint(game,p)
     const aimAngle=anchor?Math.atan2(anchor.y-iy(p),anchor.x-ix(p)):
      scoped?Math.atan2(sight.y-centerY+11,sight.x-centerX):modules.systemsVisibility.facing(p)
     const pellets=definition.pellets
     const volley=pellets>1?new Map():null
     for(let i=0;i<pellets;i++){
      const angle=scoped?aimAngle:aimAngle+((i+modules.coreRandom.gameplay())*2/pellets-1)*w.spread
      const x=Math.cos(angle),y=2*Math.sin(angle)
      const direction=Math.atan2(y-x,y+x)
      const shot={shooterId:p.id,x:p.x,y:p.y,dx:Math.cos(direction),dy:Math.sin(direction),travel:0,volley,muzzle:definition.muzzle,damage:definition.damage}
      shot.startDepth=Math.round(craterDepth(game,p))
      if(aim)shot.endDepth=Math.round(craterDepth(view??game,pose))
      if(anchor){
       if(aim)shot.aim=aim
       else shot.target=target
       shot.range=Math.max(1,Math.hypot(anchor.x-ix(p),2*(anchor.y-iy(p)))*Math.SQRT1_2)
      }
      if(scoped&&aim){
       // Visibility already rejects trees and crates. Check solid exit props too.
       const blocked=(view??game).world.exitDecor.some(o=>{
        const travel=clamp((o.x-shot.x)*shot.dx+(o.y-shot.y)*shot.dy,0,shot.range)
        return blocksShot(o,{...shot,travel,x:shot.x+travel*shot.dx,y:shot.y+travel*shot.dy})
       })
       if(!blocked){
        hitEnemy(aim.enemy,shot,aim)
        continue
       }
      }
      if(view){
        const distance=coverDistance(view.world,shot)
        if(Number.isFinite(distance))shot.coverDistance=distance
      }
      game.combat.shots.push(shot)
     }
     const aimedMosin=definition.action==='bolt'&&p.input.mouse.aiming
     w.kick=aimedMosin?0:definition.recoilKick*(1-.45*p.focus)
     w.recoil=Math.min(1,w.recoil+.38)
     if(p===game.player)modules.systemsParticles?.fireEffects()
     w.ammo--
     if(definition.action==='pump'||definition.action==='bolt'){
      // Project two screen pixels of recoil back onto the isometric ground.
      const u=-2*Math.cos(aimAngle),v=-2*Math.sin(aimAngle)
      w.recoilAngle=aimAngle
      modules.systemsMovement.move(p,v+u/2,v-u/2)
     }
     w.cd=definition.interval
     if(definition.action==='bolt'){
      if(aimedMosin)w.scope.kick=1
      w.hipHop=definition.hipHopTime
      w.boltPending=true
     }else if(definition.action==='pump'){
      w.pump=definition.interval
      w.queueReload=false
     }else{
      w.slideTime=definition.slideTime
     }
     modules.coreEvents.emit('weaponFired',{actorId:p.id,weaponId:p.weaponId,ammo:w.ammo,pellets})
    }

    return {
      resetCombat,aimedBody,overBody,sever,fallEnemy,
      aimedEnemy,
      updateShots,
      blocksShot,
      fireShot
    }
  }

  Object.assign(Ashfall, { createSystemsCombat })
})(window.Ashfall)
