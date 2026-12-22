(function (Ashfall) {
  'use strict'

  const { near, clamp, craterDepth, entityDefinition, isObstacle } = Ashfall

  function createSystemsMovement(game, modules, env) {
    function readMovement(actor=game.player,input=actor.input){
      const x=(input.keys.KeyD||0)-(input.keys.KeyA||0)
      const y=(input.keys.KeyS||0)-(input.keys.KeyW||0)
      const moving=Boolean(x||y)
      const aiming=Boolean(input.mouse.aiming)
      const running=Boolean(!aiming&&(input.keys.ShiftLeft||input.keys.ShiftRight)&&moving&&actor.energy>0&&!actor.tired)
      return {x,y,moving,running,aiming}
    }

    function moveActor(actor,dt,{x,y,running,aiming=false}){
      const previous={x:actor.x,y:actor.y}
      // Normalize on screen before converting the displacement to world axes.
      const step=(actor.downed?68/4:aiming?40:running?112:68)*dt/(Math.hypot(x,y)||1)
      move(actor,(x/2+y)*step,(y-x/2)*step)
      return previous
    }

    function updateActorStride(actor,dt,{moving,running,aiming=false},previous){
      const previousStride=actor.stride||0
      actor.stride=moving||actor.aligning?previousStride+dt*(aiming?7:running?17:11):0
      // Each extremum of the walking animation is a footfall.
      const moved=actor.x!==previous.x||actor.y!==previous.y
      return moved&&Math.floor(previousStride/Math.PI+.5)!==Math.floor(actor.stride/Math.PI+.5)
    }

    function movePlayer(dt,movement){
      return moveActor(game.player,dt,{...movement,aiming:game.input.mouse.aiming})
    }

    function updateStride(dt,movement,previous){
      const player=game.player
      if(updateActorStride(player,dt,{...movement,aiming:game.input.mouse.aiming},previous))modules.coreEvents.emit('footstep',{actorId:player.id,x:player.x,y:player.y})
    }

    function touchesExitDecor(a,t){
     // The projected diamonds are world-space squares. Round the corners by the actor radius.
     const {footprint}=entityDefinition(t)
     if(footprint.shape==='circle')return near(a,t,footprint.radius+5)
     const {half}=footprint
     const dx=Math.max(0,Math.abs(a.x-t.x)-half),dy=Math.max(0,Math.abs(a.y-t.y)-half)
     return dx*dx+dy*dy<25
    }

    const clearance=obstacle=>obstacle.r+5

    function canStand(a){
     return a.x>=7&&a.y>=7&&a.x<=game.world.width-7&&a.y<=game.world.height-7&&
      !modules.worldLakes.byWater(a.x,a.y,3)&&
      !modules.worldSpatial.at(a.x,a.y).some(({object:t})=>isObstacle(t)?near(t,a,clearance(t)):touchesExitDecor(a,t))
    }

    // Project a presentation sample, never the simulated actor. A corner or
    // a shoreline may make the nearest radial point unavailable.
    function outsideObstacles(point){
      for(const {object} of modules.worldSpatial.at(point.x,point.y)){
        if(!isObstacle(object))continue
        const dx=point.x-object.x,dy=point.y-object.y,r=clearance(object)
        if(dx*dx+dy*dy>=r*r)continue
        const distance=Math.hypot(dx,dy)
        if(!distance)return null
        const scale=(r+1e-6)/distance
        const edge={x:object.x+dx*scale,y:object.y+dy*scale}
        return canStand(edge)?edge:null
      }
      return point
    }

    function move(a,x,y){
     const pace=1-.08*craterDepth(game,a)
     x*=pace;y*=pace
     for(let [k,d] of [['x',x],['y',y]]){
      const old=a[k],limit=(k==='x'?game.world.width:game.world.height)-7
      if(d===0&&old>=7&&old<=limit)continue
      a[k]=clamp(old+d,7,limit)
     if(!canStand(a))a[k]=old
     }
    }

    return {
      readMovement,
      moveActor,
      updateActorStride,
      movePlayer,
      updateStride,
      canStand,
      outsideObstacles,
      touchesExitDecor,
      move
    }
  }

  Object.assign(Ashfall, { createSystemsMovement })
})(window.Ashfall)
