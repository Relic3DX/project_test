(function (Ashfall) {
  'use strict'

  const { clamp } = Ashfall

  const bleedSeconds=120
  const downedGraceSeconds=15
  const meleeDamageInterval = .55
  const damageFlashDuration = {
    melee: .55,
    radiation: .08,
    fire: .06,
    grenade: .28,
    starvation: 0
  }

  function createSystemsHealth(game, modules, env) {
    function maxHealth(actor) {
      return actor.maxHp??(actor.kind==='player'?100:actor.hp)
    }

    function isAdminActor(actor) {
      return Boolean(actor&&game.mission.adminProfile&&actor===game.player)
    }

    function loseLastHp(actor,source,sourceActorId){
      const event={actorId:actor.id,kind:actor.kind,source,sourceActorId}
      if(game.world.players[actor.id]===actor){
        actor.extractionProgress=0
        actor.proneDirection=0
        if(actor.weapon?.scope)actor.weapon.scope.fade=0
        actor.stride=0
        if(actor===game.player)game.navigation.mapOpen=false
        actor.downed={remaining:bleedSeconds,since:game.mission.time,source,sourceActorId}
        modules.systemsWeapons.cancelBurst(actor)
        modules.coreCommands.resetInput(actor)
        actor.harvesting.target=null
        modules.systemsInventory.closeCrate(actor)
        modules.coreEvents.emit('playerDowned',{...event,remaining:bleedSeconds})
        return
      }
      modules.coreEvents.emit('actorDied',event)
    }

    function canAttackDowned(actor){
      return Boolean(actor.downed&&!actor.expeditionResult&&game.world.players[actor.id]===actor&&
        game.mission.time+1e-9>=actor.downed.since+downedGraceSeconds)
    }

    function advanceBleeding(actor,elapsed,cause){
      const state=actor.downed
      if(!state||game.world.players[actor.id]!==actor||!Number.isFinite(elapsed)||elapsed<=0)return
      state.remaining-=elapsed
      if(state.remaining>1e-9)return
      const helper=modules.systemsInteractions.reviverOf(actor)
      if(helper)modules.systemsInteractions.resetHeld(helper)
      actor.downed=null
      modules.coreCommands.resetInput(actor)
      modules.coreEvents.emit('actorDied',{actorId:actor.id,kind:actor.kind,source:(cause??state).source,sourceActorId:(cause??state).sourceActorId})
    }

    function revive(helper,target){
      if(helper.reviving?.target!==target||helper.reviving.elapsed+1e-9<Ashfall.interactionDefinitions.revive.seconds||
         !target.downed||target.hp!==0||helper.hp<=0||helper.expeditionResult||
         game.world.players[helper.id]!==helper||game.world.players[target.id]!==target||
         !modules.systemsInventory.consume(helper,'medicine'))return false
      modules.coreCommands.resetInput(target)
      target.downed=null
      target.hp=Math.min(30,maxHealth(target))
      modules.coreEvents.emit('supplyUsed',{actorId:helper.id,supply:'medicine',remaining:helper.med})
      modules.coreEvents.emit('playerRevived',{actorId:target.id,helperId:helper.id,hp:target.hp})
      return true
    }

    function damageActor(actor, amount, source, sourceActorId) {
      if (!actor || actor.expeditionResult || !Number.isFinite(actor.hp) || !Number.isFinite(amount) || amount <= 0) return false
      if(actor.hp<=0&&(source!=='melee'||!canAttackDowned(actor)))return false
      const ceiling=maxHealth(actor)
      if(!Number.isFinite(ceiling)||ceiling<=0)return false

      // The shared melee cooldown keeps attacks from a group of zombies balanced.
      if (source === 'melee' && actor.kind==='player') {
        if (game.mission.time < actor.meleeDamageUntil) return false
        actor.meleeDamageUntil = game.mission.time + meleeDamageInterval
      }

      const before=actor.hp
      if (!isAdminActor(actor)) actor.hp = clamp(actor.hp - amount, 0, ceiling)
      const flash = damageFlashDuration[source] ?? 0
      actor.damageFlashUntil = Math.max(actor.damageFlashUntil??0, game.mission.time + flash)
      if(actor.downed&&!isAdminActor(actor)){
        const loss=Math.min(amount,actor.downed.remaining)
        const hit={actorId:actor.id,source,sourceActorId,amount:loss,hp:0,remaining:actor.downed.remaining-loss}
        modules.coreEvents.emit('actorDamaged',hit)
        advanceBleeding(actor,loss,hit)
      }else if(actor.hp<before){
        const data={actorId:actor.id,source,amount:before-actor.hp,hp:actor.hp}
        if(sourceActorId!==undefined)data.sourceActorId=sourceActorId
        modules.coreEvents.emit('actorDamaged',data)
        if(actor.hp===0)loseLastHp(actor,source,sourceActorId)
      }
      return true
    }

    function healActor(actor, amount) {
      if (!actor || actor.expeditionResult || !Number.isFinite(actor.hp) || !Number.isFinite(amount) || amount <= 0 || actor.hp <= 0) return false
      const ceiling=maxHealth(actor)
      if(!Number.isFinite(ceiling)||actor.hp>=ceiling)return false
      const before=actor.hp
      actor.hp = Math.min(ceiling, actor.hp + amount)
      modules.coreEvents.emit('actorHealed',{actorId:actor.id,amount:actor.hp-before,hp:actor.hp})
      return true
    }

    function checkActorDeath(actor) {
      if (isAdminActor(actor)) {
        actor.hp = maxHealth(actor)
        return false
      }
      return Boolean(actor&&actor.hp<=0&&!actor.downed&&actor.expeditionResult?.outcome!=='success')
    }

    // Keep the existing singleplayer and console entry points.
    function damagePlayer(amount,source){return damageActor(game.player,amount,source)}
    function healPlayer(amount){return healActor(game.player,amount)}
    function checkPlayerDeath(){return checkActorDeath(game.player)}

    return { canAttackDowned, revive, advanceBleeding, damageActor, healActor, checkActorDeath, isAdminActor, damagePlayer, healPlayer, checkPlayerDeath }
  }

  Object.assign(Ashfall, { createSystemsHealth, bleedSeconds })
})(window.Ashfall)
