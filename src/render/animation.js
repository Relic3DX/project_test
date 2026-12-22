(function (Ashfall) {
  'use strict'

  const { centerX, centerY, ix, iy, clamp, isRock } = Ashfall

  function createRenderAnimation(game, modules, env){
    const visibility=new WeakMap(),occlusion=new WeakMap()

    function sceneData(){
      const {cx,cy}=modules.isoCamera.worldCamera()
      const visible=o=>Math.abs(ix(o)-cx)<centerX+90&&Math.abs(iy(o)-cy-30)<centerY+80
      const visibleEnemies=game.world.enemies.filter(modules.systemsVisibility.canSeeEnemy)
      const visibleCrates=game.world.crates.filter(modules.systemsVisibility.canSeeCrate)
      const obstacles=game.world.obstacles.filter(visible),decor=game.world.exitDecor.filter(visible)
      const showExit=Boolean(game.world.exit&&Math.abs(ix(game.world.exit)-cx)<centerX+140&&Math.abs(iy(game.world.exit)-cy)<centerY+150)
      const teammates=[]
      if(game.world.cooperative)for(const id in game.world.players){
        const actor=game.world.players[id]
        if(actor!==game.player&&!actor.expeditionResult&&visible(actor)&&
           modules.systemsVisibility.inSight(actor)&&modules.systemsVisibility.clearSight(actor))teammates.push(actor)
      }
      const actors=[game.player,...visibleEnemies.filter(visible)]
      for(const actor of teammates)if(actor.hp>0)actors.push(actor)
      return {cx,cy,visible,visibleEnemies,visibleCrates,obstacles,decor,showExit,actors,teammates}
    }

    function fade(cache,object,target,initial,range){
      const time=game.mission.time,previous=cache.get(object)
      const elapsed=Math.max(0,Math.min(.15,time-(previous?.time??time)))
      const value=previous?.value??initial,speed=elapsed/.15*range
      const next=value+clamp(target-value,-speed,speed)
      if(previous){previous.value=next;previous.time=time}
      else cache.set(object,{value:next,time})
    }

    function prepare(){
      const data=sceneData(),enemies=new Set(data.visibleEnemies),crates=new Set(data.visibleCrates)
      // Remember the last hidden instant on the same timeline as the remote
      // pose. A delayed notice must not light the muzzle on re-entry.
      if(game.world.cooperative)for(const id in game.world.players){
        const actor=game.world.players[id]
        if(actor===game.player||actor.renderTick===undefined)continue
        if(!data.teammates.includes(actor)){
          actor.renderHiddenThrough=actor.renderTick
          actor.renderFlash=0
        }else if(actor.renderFireTick<=actor.renderHiddenThrough)actor.renderFlash=0
      }
      for(const enemy of game.world.enemies)fade(visibility,enemy,enemies.has(enemy)?1:0,0,1)
      for(const crate of game.world.crates)fade(visibility,crate,crates.has(crate)?1:0,0,1)
      const {showExit,decor,actors,obstacles}=data
      for(const a of obstacles){
        let x=Math.round(ix(a))
        const y=Math.round(iy(a))
        if(isRock(a)&&game.harvesting.target===a&&game.harvesting.progress>0&&game.harvesting.progress*3.75%1>.75)x+=Math.round(2*Math.sin(game.mission.time*85))
        const coversExit=showExit&&[game.world.exit,...decor].some(o=>{
          const depth=y-iy(o)
          return depth>0&&depth<a.height+10&&Math.abs(x-ix(o))<(a.kind==='station'?45:(a.radius||20)+10)
        })
        const overlap=Math.max(0,...actors.map(o=>modules.isoDepth.actorOverlap(a,o)))
        const chopping=game.harvesting.progress&&game.harvesting.target===a&&a.kind==='tree'&&y>iy(game.player)
        fade(occlusion,a,coversExit||chopping?.35:1-.65*overlap,1,.65)
      }
      return data
    }

    const alpha=object=>visibility.get(object)?.value??0
    const opacity=object=>occlusion.get(object)?.value??1
    return {sceneData, prepare, alpha, opacity}
  }

  Object.assign(Ashfall, { createRenderAnimation })
})(window.Ashfall)
