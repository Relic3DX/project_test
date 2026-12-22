(function (Ashfall) {
  'use strict'

  const { W, viewScale, centerY, clamp, dist, near, ix, iy, grenade, detonate } = Ashfall

  function createSystemsFire(game, modules, env) {
    const fireDuration=6
    let nextFireId=1
    let previouslyBurning=new Set()
    function throwPath(actor=game.player){
     const dx=(actor.input.mouse.x-W/2)*viewScale,dy=actor.input.mouse.y*viewScale-centerY
     const distance=Math.hypot(dx,dy*2)
     const scale=Math.min(1,270/(distance||1))
     const target={x:clamp(actor.x+(dy+dx/2)*scale,1,game.world.width-1),y:clamp(actor.y+(dy-dx/2)*scale,1,game.world.height-1)}
     return {x:actor.x,y:actor.y,target,born:game.mission.time,grenade:actor.grenade,duration:.32+dist(actor,target)/430}
    }

    function releaseThrow(actor=game.player){
     const path=throwPath(actor)
     path.sourceActorId=actor.id
     if(path.grenade){
      actor.releaseUntil=game.mission.time+grenade.release
      path.side=actor.input.mouse.x>=W/2?1:-1
      path.pull=clamp((game.mission.time-actor.windup)*5,0,1)
      // Cosmetic variation independent of the mission random stream.
      const seed=game.mission.time*193+ix(path)*7+iy(path)
      const angle=seed+Math.sin(seed)*3
      path.landing=path.target
      const roll=2.6+1.6*Math.sin(seed*17)
      const x=clamp(path.target.x+roll*Math.cos(angle),1,game.world.width-1)
      const y=clamp(path.target.y+roll*Math.sin(angle),1,game.world.height-1)
      if(!modules.worldLakes.byWater(path.target.x,path.target.y)&&
         !game.world.obstacles.some(t=>near(t,{x,y},t.r)&&!near(t,path.target,t.r)))path.target={x,y}
      modules.systemsParticles?.grenadePin(path,seed)
     }
     game.combat.throwables.push(path)
     modules.coreEvents.emit('throwableReleased',{actorId:actor.id,grenade:path.grenade,x:path.target.x,y:path.target.y})
    }

    function bottlePoint(path,t){
     const target=path.landing||path.target
     const x=ix(path)+(ix(target)-ix(path))*t
     const y=iy(path)+(iy(target)-iy(path))*t
     const h=(1-t)*(18+210*path.duration*t)
     return {x,y,h}
    }

    function ignite(point,sourceActorId){
     if(modules.worldLakes.byWater(point.x,point.y)){
      modules.systemsParticles?.splashAt(point,1.65,true)
      return
     }
     const fire={...point,id:nextFireId++,sourceActorId,born:game.mission.time,life:fireDuration,patches:[],phase:modules.coreRandom.effects()*6.28}
     modules.systemsParticles?.prepareFire(fire)
     game.combat.fires.push(fire)
     modules.coreEvents.emit('fireIgnited',{fireId:fire.id,duration:fireDuration,sourceActorId,x:point.x,y:point.y})
     modules.systemsParticles?.fireBurst(point)
    }

    function updateBottles(dt){
     for(let i=game.combat.blasts.length-1;i>=0;i--){
      const blast=game.combat.blasts[i]
      if(game.mission.time-blast.born>=(blast.water?grenade.waveDuration:1.8))game.combat.blasts.splice(i,1)
     }
     if(!game.combat.throwables.length&&!game.combat.fires.length){
      previouslyBurning.clear()
      return
     }
     const burning=new Set()
     for(let i=game.combat.throwables.length-1;i>=0;i--){
      const path=game.combat.throwables[i]
      const landed=game.mission.time-path.born-grenade.release-path.duration
      if(path.grenade&&!path.submerged&&landed>=0){
       const roll=1-Math.max(0,1-landed/.52)**2
       const x=path.landing.x+(path.target.x-path.landing.x)*roll
       const y=path.landing.y+(path.target.y-path.landing.y)*roll
       if(modules.worldLakes.byWater(x,y)){
        path.submerged=true
        path.target={x,y}
        modules.systemsParticles?.splashAt(path.target,1.7)
       }
      }
      if(game.mission.time-path.born+1e-9<(path.grenade?grenade.fuse:path.duration))continue
      if(path.grenade)detonate(game,modules,env,path.target,path.sourceActorId)
      else ignite(path.target,path.sourceActorId)
      game.combat.throwables.splice(i,1)
     }
     for(let i=game.combat.fires.length-1;i>=0;i--){
      const fire=game.combat.fires[i],age=game.mission.time-fire.born
      fire.life=fireDuration-age
      if(fire.life<=0){
       game.combat.fires.splice(i,1)
       modules.coreEvents.emit('fireExpired',{fireId:fire.id})
       continue
      }
      const radius=15+Math.min(1,age)*10
      modules.systemsParticles?.charFire(fire,age)
      for(const id in game.world.players){
       const actor=game.world.players[id]
       if(near(actor,fire,radius))modules.systemsHealth.damageActor(actor,18*dt,'fire',fire.sourceActorId)
      }
      for(const enemy of game.world.enemies){
       if(!near(enemy,fire,radius)||enemy.hp<=0)continue
       modules.systemsHealth.damageActor(enemy,dt*2,'fire',fire.sourceActorId)
       if(dt>0){
        if(!previouslyBurning.has(enemy)&&!burning.has(enemy))modules.coreEvents.emit('enemyImpact',{actorId:enemy.id,source:'fire'})
        burning.add(enemy)
       }
       enemy.alert=true
       if(enemy.hp<=0)modules.systemsCombat.fallEnemy(enemy,{dx:0,dy:0})
      }
      for(const tree of game.world.obstacles){
       if(tree.kind==='tree'&&near(tree,fire,radius+3))tree.ignited??=game.mission.time
      }
     }
     previouslyBurning=burning
     for(let i=game.world.obstacles.length-1;i>=0;i--){
      const tree=game.world.obstacles[i]
      if(tree.kind!=='tree'||tree.ignited===undefined||game.mission.time-tree.ignited<3.6)continue
      modules.systemsParticles?.scorchGround(tree,true)
      game.world.obstacles.splice(i,1)
      Object.assign(tree,{fallen:game.mission.time,burnt:true})
      game.world.remains.push(tree)
     }
    }

    function fireHeat(age){
     return clamp((age-.12)*5,0,1)*clamp((3-age)/1.2,0,1)
    }

    function snapshot(){
      return {nextFireId,burning:game.world.enemies.filter(e=>previouslyBurning.has(e)).map(e=>e.id)}
    }

    function restore(state){
      if(!Number.isSafeInteger(state.nextFireId)||state.nextFireId<1||
         game.combat.fires.some(f=>!Number.isSafeInteger(f.id)||f.id<1||f.id>=state.nextFireId))throw new Error('Invalid fire counter')
      nextFireId=state.nextFireId
      previouslyBurning=new Set(game.world.enemies.filter(e=>state.burning.includes(e.id)))
      if(previouslyBurning.size!==state.burning.length)throw new Error('Unknown burning enemy')
    }

    return {
      snapshot,restore,
      throwPath,
      releaseThrow,
      bottlePoint,
      ignite,
      updateBottles,
      fireHeat
    }
  }

  Object.assign(Ashfall, { createSystemsFire })
})(window.Ashfall)
