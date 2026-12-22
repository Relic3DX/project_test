(function (Ashfall) {
  'use strict'

  const { clamp, weaponDefinitions, weaponDefinition, updateScope, cycleBolt, startMosinLoad, updateMosinLoad } = Ashfall

  function createSystemsWeapons(game, modules, env) {
    // A recovered press uses its own cursor only for this shot.
    function firePressed(p,view){
      const mouse=p.input.mouse,click=view?.click
      const history=view?.world?view:undefined
      if(click?.x===undefined)return modules.systemsCombat.fireShot(p,history)
      const {x,y}=mouse
      mouse.x=click.x
      mouse.y=click.y
      try{modules.systemsCombat.fireShot(p,history)}
      finally{mouse.x=x;mouse.y=y}
    }

    function updateWeapon(dt,p=game.player){
      const w=p.weapon,definition=weaponDefinition(p)
      const mouse=p.input.mouse
      // Retain a click until the next simulation step even if it has already been released.
      let pressed=mouse.pressed||mouse.down&&!p.triggerHeld
      const view=pressed?modules.coreCommandQueue.takeTriggerView(p):undefined
      const click=view?.click
      if(click&&(p.weaponId!==click.weaponId||w.mode!==click.mode))pressed=false
      const firing=mouse.down||pressed
      mouse.pressed=false
      p.triggerHeld=mouse.down
      w.selector=Math.max(0,w.selector-dt)
      if(definition.action==='bolt')cycleBolt(game,modules,dt,p)
      if(w.slideTime>0){
        const before=w.slideTime
        w.slideTime=Math.max(0,before-dt)
        if(p===game.player&&before>definition.slideEjectAt&&w.slideTime<=definition.slideEjectAt)modules.systemsParticles?.ejectShell()
      }
      w.cd-=dt
      w.drawTime=Math.max(0,w.drawTime-dt)
      if(w.pump){
        const before=w.pump
        w.pump=Math.max(0,before-dt)
        if(p===game.player&&before>definition.pumpEjectAt&&w.pump<=definition.pumpEjectAt)modules.systemsParticles?.ejectShell()
        if(!w.pump&&w.queueReload){
          w.queueReload=false
          beginReload(undefined,p)
        }
      }
      if(definition.reloadType==='clip'&&w.reload){
        updateMosinLoad(game,modules,dt,p)
      }else if(definition.reloadType==='shell'&&w.reload){
        if(firing&&w.ammo)w.reload=0
        else{
          w.reload=Math.max(0,w.reload-dt)
          if(!w.reload){
            loadRounds(p,1)
            if(p.input.keys.KeyR&&w.ammo<definition.capacity&&!firing)beginReload(undefined,p)
          }
        }
      }else if(w.reload){
        w.reload=Math.max(0,w.reload-dt)
        if(!w.ejected&&w.reload<=w.reloadDuration*.78){
          if(p===game.player)modules.systemsParticles?.dropMagazine()
          w.ejected=true
        }
        if(!w.reload){
          if(!loadRounds(p,reloadTotal(p)-w.ammo))modules.coreEvents.emit('weaponReloadCancelled',{actorId:p.id,weaponId:p.weaponId})
        }
      }

      if(w.boltPending||w.bolt||p.releaseUntil>game.mission.time)return
      if(pressed&&!w.ammo&&!w.reload&&!w.drawTime&&!p.input.keys.KeyG&&(p!==game.player||!game.navigation.mapOpen)){
        modules.coreEvents.emit('weaponEmpty',{actorId:p.id,weaponId:p.weaponId})
      }
      if(w.reload||p.input.keys.KeyG||(p===game.player&&game.navigation.mapOpen)||!w.ammo){
        w.burstLeft=0
        return
      }
      if(w.cd>0)return
      if(definition.action==='bolt'){
        if(pressed)firePressed(p,view)
        return
      }
      if(definition.action==='pump'){
        if(firing)modules.systemsCombat.fireShot(p)
        return
      }
      const auto=w.mode==='full',burst=w.mode==='burst'
      // Carry partial frame time only between consecutive shots in a stream.
      const carry=(auto&&!pressed||definition.carryBurst&&w.burstLeft)?Math.max(-dt,w.cd):0
      if(auto&&p.input.mouse.down)w.burstLeft=1
      if(pressed&&!w.burstLeft)w.burstLeft=Math.min(w.ammo,burst?3:1)
      if(w.burstLeft){
        w.burstLeft--
        if(pressed)firePressed(p,view)
        else modules.systemsCombat.fireShot(p)
        w.cd+=carry
      }
    }

    function changeMode(p=game.player){
      const w=p.weapon,modes=weaponDefinition(p).modes
      if(modes.length<=1)return false
      w.mode=modes[(modes.indexOf(w.mode)+1)%modes.length]
      w.selector=.23
      modules.coreEvents.emit('weaponModeChanged',{actorId:p.id,weaponId:p.weaponId,mode:w.mode})
      return true
    }

    function weaponCapacity(p=game.player){return weaponDefinition(p).capacity}

    function hasAmmo(p){
      return modules.systemsHealth.isAdminActor(p)||Ashfall.countItem(p.slots,weaponDefinition(p).ammoId)>0
    }

    // Recheck the live pack at insertion. A transfer or interruption can
    // change the available rounds after the reload command.
    function loadRounds(p,requested){
      const {ammoId,reloadType}=weaponDefinition(p)
      const w=p.weapon
      let remaining=Math.min(requested,reloadTotal(p)-w.ammo)
      if(!Number.isSafeInteger(remaining)||remaining<=0)return false
      const before=w.ammo
      if(modules.systemsHealth.isAdminActor(p))w.ammo+=remaining
      else if(modules.systemsInventory.ownsPack(p)){
        for(let i=0;i<p.slots.length&&remaining>0;i++){
          const entry=p.slots[i]
          if(Ashfall.itemIdOf(entry)!==ammoId)continue
          const amount=Math.min(remaining,Ashfall.itemAmount(entry))
          if(!modules.systemsContainers.take(p.inventory,i,amount))break
          w.ammo+=amount
          remaining-=amount
        }
      }
      if(w.ammo===before)return false
      modules.coreEvents.emit('weaponAmmoLoaded',{actorId:p.id,weaponId:p.weaponId,reloadType,ammo:w.ammo})
      return true
    }

    function reloadTotal(p=game.player){
      const definition=weaponDefinition(p)
      return definition.capacity+Number(definition.reloadType==='magazine'&&p.weapon.ammo>0)
    }

    function cancelBurst(p){
      if(p.weapon)p.weapon.burstLeft=0
    }

    function switchWeapon(id,p=game.player){
      const w=p.weapon,definition=weaponDefinition(p)
      if(!Object.hasOwn(weaponDefinitions,id)||p.weaponId===id||p.input.keys.KeyG||w.cd>0||w.bolt||w.boltPending)return false
      if(w.reload&&definition.reloadType!=='shell')return false

      // Ammunition and selector mode stay with each weapon; interrupted visual actions do not.
      w.reload=0
      cancelBurst(p)
      w.slideTime=0
      w.selector=0
      w.queueReload=false
      p.previousWeaponId=p.weaponId
      p.weaponId=id
      const selected=p.weapon
      selected.drawTime=.23
      selected.cd=selected.drawTime
      selected.recoil=0
      selected.kick=0
      selected.selector=0
      modules.coreEvents.emit('weaponSwitched',{actorId:p.id,weaponId:id,previousWeaponId:p.previousWeaponId})
      return true
    }

    function beginReload(duration,p=game.player){
      const w=p.weapon,definition=weaponDefinition(p)
      if(!hasAmmo(p)||w.ammo>=reloadTotal(p))return false
      cancelBurst(p)
      if(definition.reloadType==='clip'){
        startMosinLoad(w)
      }else if(definition.reloadType==='shell'){
        w.reload=w.reloadDuration=definition.reloadTime
      }else{
        w.ejected=false
        w.reload=w.reloadDuration=duration??definition.reloadTime
      }
      modules.coreEvents.emit('weaponReloadStarted',{actorId:p.id,weaponId:p.weaponId,reloadType:definition.reloadType,duration:w.reload})
    }

    function updateAim(dt,moving,running,p=game.player){
      updateScope(game,dt,p)
      const w=p.weapon,definition=weaponDefinition(p)
      const aiming=p.input.mouse.aiming&&!(p===game.player&&game.navigation.mapOpen)
      p.focus=clamp(p.focus+(aiming?1:-1)*dt*6,0,1)
      w.recoil=Math.max(0,w.recoil-dt*1.65)
      w.kick=Math.max(0,w.kick-dt*6.5)
      const motion=running?.085:moving?.042:0
      w.spread=(.008+motion+w.recoil*.125)*(1-.66*p.focus)
      w.spread+=(definition.spreadBonus??0)-(definition.aimSpreadReduction??0)*p.focus
    }

    return {
      updateWeapon,
      cancelBurst,
      changeMode,
      weaponCapacity,
      hasAmmo,loadRounds,reloadTotal,
      switchWeapon,
      beginReload,
      updateAim
    }
  }

  Object.assign(Ashfall, { createSystemsWeapons })
})(window.Ashfall)
