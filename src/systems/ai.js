(function (Ashfall) {
  'use strict'

  const { bothLegs, actorBehavior, dist } = Ashfall

  function createSystemsAi(game, modules, env) {
    function visible(enemy,player,range){
      return player?.hp>0&&!player.expeditionResult&&dist(enemy,player)<range&&modules.systemsVisibility.clearSightFrom(enemy,player)
    }

    // Track damage per enemy and attacker. Pellets and sustained fire share
    // one attempt, even if the first roll failed.
    modules.coreEvents.on('actorDamaged',event=>{
      const {actorId,sourceActorId,source,time,hp}=event
      const shooter=game.world.players[sourceActorId]
      if(!shooter||shooter.expeditionResult||hp<=0)return
      const enemy=modules.entitiesActors.get(actorId)
      if(enemy?.kind!=='enemy')return
      const behavior=actorBehavior(enemy.behaviorId)
      if(!behavior?.switchChance)return
      const hits=enemy.lastHitAt??=Object.create(null)
      const previous=hits[sourceActorId]??-Infinity
      hits[sourceActorId]=time
      if(source!=='shot'||shooter.hp<=0)return

      const current=game.world.players[enemy.targetId]
      const now=time+1e-9
      if(!current||current.expeditionResult||current.hp<=0)return
      if(now<enemy.focusUntil){
        if(current===shooter&&visible(enemy,shooter,behavior.alertRange)){
          enemy.focusUntil=time+behavior.shooterFocusSeconds
        }
        return
      }
      if(current===shooter||now-previous<behavior.hitResetSeconds)return
      if(now-(hits[current.id]??-Infinity)<behavior.hitResetSeconds)return
      if(!visible(enemy,shooter,behavior.alertRange)||!visible(enemy,current,behavior.alertRange))return
      if(modules.coreRandom.ai()<behavior.switchChance){
        enemy.targetId=shooter.id
        enemy.focusUntil=time+behavior.shooterFocusSeconds
      }
    })

    function nearestVisible(enemy,players,range){
      const limit=range*range
      let target=null,nearest=limit
      for(const player of players){
        if(player.expeditionResult)continue
        if(player.hp<=0&&(target?.hp>0||!modules.systemsHealth.canAttackDowned(player)))continue
        const dx=player.x-enemy.x,dy=player.y-enemy.y,d2=dx*dx+dy*dy
        // A visible standing player outranks even a closer crawling target.
        if(d2>=limit)continue
        if(target&&!(target.downed&&player.hp>0)&&(d2>nearest||d2===nearest&&player.id>=target.id))continue
        if(!modules.systemsVisibility.clearSightFrom(enemy,player))continue
        target=player
        nearest=d2
      }
      return target
    }

    function meleeWander(f,dt,behavior,players){
     const region=game.mission.region
     f.hit-=dt
     f.walking=false
     const range=f.alert?behavior.alertRange:behavior.noticeRange+region*behavior.noticePerRegion
     let target=game.world.players[f.targetId]
     if(!(game.mission.time+1e-9<f.focusUntil&&visible(f,target,range))){
      f.focusUntil=0
      target=nearestVisible(f,players,range)
      f.targetId=target?.id??null
     }
     if(f.stagger>0){
      const elapsed=Math.min(dt,f.stagger)
      modules.systemsMovement.move(f,f.pushX*elapsed,f.pushY*elapsed)
      f.stagger-=elapsed
      return
     }
     const angle=target?Math.atan2(target.y-f.y,target.x-f.x):game.mission.time*behavior.wanderTurn+f.phase
     const vx=Math.cos(angle),vy=Math.sin(angle)
     if(Math.abs(vx-vy)>.12)f.face=vx>vy?1:-1
     f.turn=(vx+vy)/Math.SQRT2
     if(f.stationary)return
     const legs=f.missing&bothLegs
     const pace=legs===bothLegs ? .28 : legs ? .56 : 1
     const speed=(target?behavior.chaseSpeed+region*behavior.speedPerRegion:behavior.wanderSpeed)*dt*pace
     if(!target||dist(f,target)>behavior.attackRange){
      const x=f.x,y=f.y
      modules.systemsMovement.move(f,vx*speed,vy*speed)
      const travel=Math.hypot(f.x-x,f.y-y)
      f.walking=travel>0
      f.stride=(f.stride??f.phase??0)+travel*(legs ? .41 : .25)
     }
     else if(modules.systemsHealth.damageActor(target,behavior.damage+region*behavior.damagePerRegion,'melee',f.id)){
      f.attackUntil=game.mission.time+behavior.attackTime
      if(target.hp===0&&!modules.systemsHealth.canAttackDowned(target)){
       f.focusUntil=0
       f.targetId=nearestVisible(f,players,range)?.id??null
      }
     }
    }

    const controllers={meleeWander,idle:actor=>{actor.walking=false}}

    function updateActor(actor,dt,fallback,players){
      const behavior=actorBehavior(actor.behaviorId??fallback)
      if(actor.hp>0&&behavior&&Object.hasOwn(controllers,behavior.controller))controllers[behavior.controller](actor,dt,behavior,players)
    }

    function updateEnemies(dt,players=Object.values(game.world.players)){
      for(const actor of game.world.enemies)updateActor(actor,dt,'zombie',players)
    }

    function updateActors(dt){
      const players=Object.values(game.world.players)
      updateEnemies(dt,players)
      for(const actor of game.world.npcs)updateActor(actor,dt,'idle',players)
    }

    return {
      updateEnemies,updateActors
    }
  }

  Object.assign(Ashfall, { createSystemsAi })
})(window.Ashfall)
