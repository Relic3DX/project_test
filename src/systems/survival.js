(function (Ashfall) {
  'use strict'

  const { clamp, protection } = Ashfall

  function createSystemsSurvival(game, modules, env) {
    function updateActorEnergy(actor,dt,run){
     actor.energy=clamp(actor.energy+dt*(run?-27:16),0,100)
     if(!actor.energy)actor.tired=true
     if(actor.energy>30)actor.tired=false
    }
    function updateActorSurvival(actor,dt,run,filterLevel=0){
     if(modules.systemsHealth.isAdminActor(actor))return
     actor.food=Math.max(0,actor.food-dt*(run?1.1:.65))
     if(!actor.food)modules.systemsHealth.damageActor(actor,dt*2,'starvation')
     if(game.world.radiationZones.some(f=>modules.worldRadiation.contaminated(f,actor))){
      modules.systemsHealth.damageActor(actor,dt*(10-protection[filterLevel]/10),'radiation')
     }
    }
    function useActorSupplies(actor,code){
     if(!modules.systemsInventory.ownsPack(actor))return
     if(code==='KeyH'&&actor.med&&modules.systemsHealth.healActor(actor,45+5*actor.profile.med)){
      modules.systemsInventory.consume(actor,'medicine')
      modules.coreEvents.emit('supplyUsed',{actorId:actor.id,supply:'medicine',remaining:actor.med})
     }
     if(code==='KeyJ'&&actor.food<100&&actor.meal){
      modules.systemsInventory.consume(actor,'meal')
      actor.food=Math.min(100,actor.food+55)
      modules.coreEvents.emit('supplyUsed',{actorId:actor.id,supply:'meal',remaining:actor.meal})
     }
    }

    function updateEnergy(dt,run){updateActorEnergy(game.player,dt,run)}
    function updateSurvival(dt,run){updateActorSurvival(game.player,dt,run,game.player.filterLevel)}
    function useSupplies(code){useActorSupplies(game.player,code)}

    return {
      updateActorEnergy,
      updateActorSurvival,
      useActorSupplies,
      updateEnergy,
      updateSurvival,
      useSupplies
    }
  }

  Object.assign(Ashfall, { createSystemsSurvival })
})(window.Ashfall)
