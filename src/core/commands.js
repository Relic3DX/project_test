(function (Ashfall) {
  'use strict'

  const { weaponDefinitions, isStockItem, upgrades, interactionDefinitions }=Ashfall

  const commandControls=Object.freeze({
    moveUp:'KeyW',moveDown:'KeyS',moveLeft:'KeyA',moveRight:'KeyD',
    sprintLeft:'ShiftLeft',sprintRight:'ShiftRight',harvest:'KeyV'
  })

  function createCoreCommands(game,modules){
    function pointCursor(x,y,input=game.input){
      if(!Number.isFinite(x)||!Number.isFinite(y))return false
      input.mouse.x=x
      input.mouse.y=y
      return true
    }

    function resetInput(actor=game.player){
      const input=actor?.input??game.input
      input.keys={}
      modules.systemsInteractions.resetHeld(actor)
      input.mouse.down=false
      input.mouse.pressed=false
      input.mouse.aiming=false
      if(actor){
        actor.triggerHeld=false
        if(actor.weapon?.boltPending)actor.weapon.boltReleased=true
      }
    }

    function setTrigger(actor,pressed){
      actor.input.mouse.down=pressed
      if(pressed)actor.input.mouse.pressed=true
      else actor.triggerHeld=false
    }

    function setAim(actor,pressed){
      actor.input.mouse.aiming=pressed
      if(!pressed&&actor.weapon?.boltPending)actor.weapon.boltReleased=true
    }

    function setReload(actor,pressed){
      actor.input.keys.KeyR=pressed
      const weapon=actor.weapon
      if(pressed&&weapon.ammo<modules.systemsWeapons.reloadTotal(actor)&&modules.systemsWeapons.hasAmmo(actor)&&!weapon.reload&&!actor.input.keys.KeyG){
        if(weapon.pump||weapon.bolt||weapon.boltPending)weapon.queueReload=true
        else modules.systemsWeapons.beginReload(undefined,actor)
      }
    }

    function setThrow(actor,pressed){
      if(pressed){
        const weapon=actor.weapon
        if(actor.releaseUntil>game.mission.time||weapon.reload||weapon.pump||weapon.bolt||weapon.boltPending)return false
        actor.windup=game.mission.time
        actor.harvesting.progress=0
      }else if(actor.input.keys.KeyG&&(actor!==game.player||canAct())){
        modules.systemsFire.releaseThrow(actor)
      }
      actor.input.keys.KeyG=pressed
      return true
    }

    function canAct(actor=game.player){
      return game.mission.active&&!game.mission.loading&&
        (actor!==game.player||!game.ui?.dialog.open&&!game.navigation.mapOpen)
    }

    function isUpgradeIndex(index){return Number.isInteger(index)&&index>=0&&index<upgrades.length}

    function interact(actor,actionId,targetId,pressed){
      return modules.systemsInteractions.execute({actorId:actor.id,mapId:game.world.id,actionId,targetId,pressed},actor).ok
    }

    const profileCommands={
      startExpedition:({admin=false})=>typeof admin==='boolean'&&modules.systemsExpedition.start(admin),
      transferStock:command=>modules.systemsInventory.moveStationItem(command),
      buyAmmo:({itemId})=>modules.systemsEconomy.buyAmmo(itemId),
      sellItem:({itemId,amount})=>isStockItem(itemId)&&modules.systemsEconomy.sell(itemId,amount),
      deliverTask:()=>modules.systemsEconomy.deliver(),
      buyUpgrade:({index})=>isUpgradeIndex(index)&&modules.systemsEconomy.buy(index),
      toggleGoal:({index})=>isUpgradeIndex(index)&&modules.systemsEconomy.toggleGoal(index),
      sleepUntil:({hour})=>Number.isInteger(hour)&&hour>=0&&hour<24&&modules.coreClock.sleepUntil(hour)
    }

    function execute(command){
      if(!game.ui||!command||typeof command.type!=='string')return false
      const {type}=command
      if(Object.hasOwn(profileCommands,type)){
        if(game.mission.active||game.mission.loading)return false
        const result=profileCommands[type](command)
        return result===undefined?true:result
      }

      if(command.mapId!==undefined&&command.mapId!==game.world.id)return false
      const actor=modules.entitiesActors.get(command.actorId)
      if(!actor||actor!==game.player)return false
      // In an authoritative session the host submits gameplay through the same queue as peers.
      if(modules.coreCommandQueue.active&&type!=='abandon')return false
      return applyAction(actor,command)
    }

    // Only the simulation supplies these commands, after checking the frame.
    // Station and dialogue actions still require local context.
    function applyFrameCommand(command){
      if(!game.mission.active||game.mission.loading||!command||!Number.isSafeInteger(command.actorId))return false
      if(!modules.coreCommandQueue.accepts(command))return false
      if(command.tick!==undefined&&command.tick!==game.world.tick)return false
      const actor=game.world.players[command.actorId]
      if(!actor||!actor.input||(!actor.weapon&&!actor.downed))return false
      if(command.mapId!==undefined&&command.mapId!==game.world.id)return false
      return applyAction(actor,command)
    }

    function applyAction(actor,command){
      const {type}=command
      if(actor.expeditionResult)return false
      if(actor.downed){
        if(type!=='control'||!Object.hasOwn(commandControls,command.control)||
           !command.control.startsWith('move')||typeof command.pressed!=='boolean'||
           !game.mission.active||game.mission.loading||actor===game.player&&command.pressed&&!canAct())return false
        actor.input.keys[commandControls[command.control]]=command.pressed
        return true
      }
      if(actor.hp<=0)return false
      if(type==='closeCrate')return modules.systemsInventory.closeCrate(actor,command.targetId)
      if(type==='transferCrate')return modules.systemsInventory.transferCrate(actor,command)
      if(actor.lootTarget)return false
      if(type==='cursor')return pointCursor(command.x,command.y,actor.input)

      // Always accept valid releases, even when a menu appeared while held.
      if(command.pressed===false){
        if(type==='control'&&Object.hasOwn(commandControls,command.control)){
          if(command.control==='harvest')return interact(actor,'harvest',undefined,false)
          actor.input.keys[commandControls[command.control]]=false
          return true
        }
        if(type==='interact'&&interactionDefinitions[command.actionId]?.trigger==='hold')return interact(actor,command.actionId,command.targetId,false)
        if(type==='trigger'){setTrigger(actor,false);return true}
        if(type==='aim'){setAim(actor,false);return true}
        if(type==='reload'){setReload(actor,false);return true}
        if(type==='throw')return setThrow(actor,false)
      }

      if(!game.mission.active||game.mission.loading)return false
      if(type==='abandon'){
        modules.systemsExpedition.end(false)
        return true
      }
      if(type==='sortPack'||type==='swapSlots'){
        if(actor===game.player&&game.ui&&!modules.uiInventory.inventoryOpen())return false
        if(type==='sortPack'){
          if(typeof command.byPrice!=='boolean')return false
          return modules.systemsInventory.sortPack(command.byPrice,actor)
        }
        if(!Number.isInteger(command.from)||!Number.isInteger(command.to))return false
        return modules.systemsInventory.swapSlots(command.from,command.to,actor)
      }
      if(actor===game.player&&!canAct())return false

      switch(type){
        case 'control':
          if(command.pressed!==true||!Object.hasOwn(commandControls,command.control))return false
          if(command.control==='harvest')return interact(actor,'harvest',undefined,true)
          actor.input.keys[commandControls[command.control]]=true
          return true
        case 'trigger':
          if(command.pressed!==true)return false
          setTrigger(actor,true)
          return true
        case 'aim':
          if(command.pressed!==true)return false
          setAim(actor,true)
          return true
        case 'reload':
          if(command.pressed!==true)return false
          setReload(actor,true)
          return true
        case 'throw':
          return command.pressed===true&&setThrow(actor,true)
        case 'selectWeapon':
          return Object.hasOwn(weaponDefinitions,command.weaponId)&&modules.systemsWeapons.switchWeapon(command.weaponId,actor)!==false
        case 'previousOrCancelThrow':
          if(actor.input.keys.KeyG)actor.input.keys.KeyG=false
          else if(actor.previousWeaponId)modules.systemsWeapons.switchWeapon(actor.previousWeaponId,actor)
          return true
        case 'changeFireMode':
          return modules.systemsWeapons.changeMode(actor)!==false
        case 'toggleThrowable':
          actor.grenade=!actor.grenade
          return true
        case 'toggleLamp':
          actor.lamp=!actor.lamp
          return true
        case 'heal':
          modules.systemsSurvival.useActorSupplies(actor,'KeyH')
          return true
        case 'eat':
          modules.systemsSurvival.useActorSupplies(actor,'KeyJ')
          return true
        case 'interact':
          return interact(actor,command.actionId,command.targetId,command.pressed)
        case 'dialogueChoice':
          return modules.systemsDialogue.choose(command.choiceId)
        case 'closeDialogue':
          modules.systemsDialogue.close()
          return true
        case 'manualLightning':
          game.environment.manualStrike=modules.systemsLightning.createStrike()
          return true
        default:
          return false
      }
    }

    function local(type,data={}){
      return execute({...data,type,actorId:game.localPlayerId,mapId:game.world.id})
    }

    return {execute,local,canAct,pointCursor,resetInput,applyFrameCommand}
  }

  Object.assign(Ashfall,{createCoreCommands,commandControls})
})(window.Ashfall)
