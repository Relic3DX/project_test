(function (Ashfall) {
  'use strict'

  const { iy, ix, aimY, halfView, near, centerX, centerY, sightPoint, entityDefinition, isObstacle, isSupply } = Ashfall

  function createSystemsVisibility(game, modules, env) {
    function facing(actor=game.player){
     const work=actor.harvesting
     if(work.progress&&work.target)return Math.atan2(iy(work.target)-iy(actor),ix(work.target)-ix(actor))
     if(actor.weaponId==='mosin'&&actor.weapon.scope.fade){
      const point=sightPoint(game,actor)
      return Math.atan2(point.y-centerY+11,point.x-centerX)
     }
     return Math.atan2(actor.input.mouse.y-aimY,actor.input.mouse.x-240)
    }

    function inSightFrom(actor,o,angle){
     // Compare directions in projected screen space, just like aiming.
     const dx=ix(o)-ix(actor),dy=iy(o)-iy(actor)
     return dx*Math.cos(angle)+dy*Math.sin(angle)>=Math.hypot(dx,dy)*Math.cos(halfView)-1e-6
    }

    function inSight(o){return inSightFrom(game.player,o,facing())}

    function canSeeEnemyFrom(actor,enemy,view){
     if(!inSightFrom(actor,enemy,facing(actor))&&!(enemy.attackUntil>(view?.time??game.mission.time)&&near(enemy,actor,11)))return false
     return clearSightFrom(actor,enemy,view?.world)
    }

    function canSeeEnemy(enemy){return canSeeEnemyFrom(game.player,enemy)}

    function canSeeCrate(crate){
     return inSight(crate)&&clearSight(crate)
    }

    function clearSightFrom(actor,target,world){
     // Check the finite sight line against footprints in world space, before projection.
     const dx=target.x-actor.x,dy=target.y-actor.y
     const length2=dx*dx+dy*dy
     if(!length2)return true
     function blocks(o){
      if(isSupply(o))return false
      const x=o.x-actor.x,y=o.y-actor.y
      const along=x*dx+y*dy
      if(along<=0||along>=length2)return false
      const radius=o.r??entityDefinition(o).sightRadius
      // A crate footprint containing the observer cannot block their sight line.
      if(!isObstacle(o)&&x*x+y*y<=radius*radius)return false
      const cross=x*dy-y*dx
      return cross*cross<=radius*radius*length2
     }
     if(world)return !world.obstacles.some(blocks)&&!world.crates.some(blocks)
     return !modules.worldSpatial.someBetween(actor,target,blocks)
    }

    function clearSight(target){return clearSightFrom(game.player,target)}

    function reachableCrate(o){return modules.systemsInteractions.canReach('openCrate',game.player,o)}

    return {
      facing,
      inSight,
      inSightFrom,
      canSeeEnemy,
      canSeeEnemyFrom,
      canSeeCrate,
      clearSight,
      clearSightFrom,
      reachableCrate
    }
  }

  Object.assign(Ashfall, { createSystemsVisibility })
})(window.Ashfall)
