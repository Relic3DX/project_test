(function (Ashfall) {
  'use strict'

  const { dist, ix, iy, isRock } = Ashfall

  const grenade={id:'grenade',name:'GRANÁT',fuse:3,waveDuration:5.2,radius:50,release:.16,craterRadius:26}

  // Height is in screen pixels. Overlapping depressions never add their depths.
  function craterDepth(game,actor){
   if(!game.world.craters.length)return 0
   let depth=0
   for(const pit of Ashfall.cratersAt(game.world,actor.x,actor.y)){
    const u=actor.x-pit.x,v=actor.y-pit.y
    const d2=(u*u+v*v)/(grenade.craterRadius**2)
    if(d2<1)depth=Math.max(depth,3*(1-d2)**2)
   }
   return depth
  }

  // A travelling pulse followed by a short elastic return in projected space.
  function pressure(game,x,y,depth=false){
   let push=0
   for(const blast of game.combat.blasts){
    const u=x-ix(blast),v=2*(y-iy(blast)),r=Math.hypot(u,v)
    const t=game.mission.time-blast.born-r/430
    if(r>146||t<0||t>.65)continue
    push+=(depth?v:u)/(r||1)*Math.sin(t*16)*Math.exp(-5*t)*Math.min(1,(146-r)/72)
   }
   return push
  }

  function detonate(game,modules,env,point,sourceActorId){
   const {radius}=grenade
   const water=modules.worldLakes.byWater(point.x,point.y)
   const blast={...point,born:game.mission.time,water,phase:modules.coreRandom.effects()*6.28}
   game.combat.blasts.push(blast)
   modules.coreEvents.emit('grenadeExploded',{sourceActorId,x:point.x,y:point.y,water})
   if(water){
    modules.systemsParticles?.splashAt(point,3)
   }else{
    game.world.craters.push({...point,born:game.mission.time,snow:game.environment.snow,phase:blast.phase})
   }
   for(const objects of [game.world.obstacles,game.world.crates]){
    for(let i=objects.length-1;i>=0;i--){
     const object=objects[i]
     if(object.kind==='station'||dist(point,object)>radius)continue
     modules.systemsInteractions.invalidateTarget(object)
     modules.systemsParticles?.scatterBlast(object,blast,!isRock(object))
     objects.splice(i,1)
    }
   }
   if(!water)modules.systemsParticles?.blastSoil(blast)
   for(const actor of [...Object.values(game.world.players),...game.world.enemies]){
    const d=dist(actor,point)
    if(d>radius||actor.hp<=0)continue
    const power=1-d/radius
    const dx=(actor.x-point.x)/(d||1),dy=(actor.y-point.y)/(d||1)
    if(actor.kind==='player'){
     modules.systemsHealth.damageActor(actor,Math.round(10+90*power),'grenade',sourceActorId)
    }else{
     actor.hit=.28
     modules.systemsHealth.damageActor(actor,1+7*power,'grenade',sourceActorId)
     actor.alert=true
     modules.systemsParticles?.sprayBlood(actor,{dx,dy})
     if(actor.hp<=0)modules.systemsCombat.fallEnemy(actor,{dx,dy},1+power)
     else{
      actor.stagger=.18
      actor.pushX=dx*80*power;actor.pushY=dy*80*power
     }
    }
   }
   modules.entitiesActors.removeDeadEnemies()
  }

  Object.assign(Ashfall, { grenade, craterDepth, pressure, detonate })
})(window.Ashfall)
