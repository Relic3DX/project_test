(function (Ashfall) {
  'use strict'

  const { weaponDefinitions, createActor, createItemContainer, packIds, itemAmount, itemIdOf, countItem } = Ashfall
  const equipmentSlots=Object.fromEntries(Object.keys(weaponDefinitions).map(id=>[id,[id]]))

  function createEntitiesPlayer(game, modules, env) {
    function createPlayer(point,profile=game.save.profile,practice){
     const personal=structuredClone(profile)
     if(practice!==undefined)personal.practice=practice
     return buildPlayer(point,personal)
    }

    function buildPlayer(point,profile){
     const player=createActor('player',point,{hp:100,energy:100,food:100,lootTarget:null,downed:null,reviving:null,extractionProgress:0,expeditionResult:null},game)
     player.inventory=createItemContainer(game,player.id,'pack',modules.systemsInventory.capacity(null,profile),packIds)
     if(profile.pack){
      profile.pack.forEach((entry,index)=>{
       if(entry&&!modules.systemsContainers.setStack(player.inventory,index,itemIdOf(entry),itemAmount(entry)))throw new Error('Invalid pack')
      })
      // Local loading can still fail. Hand ownership over only on activation.
      if(profile!==game.save.profile)delete profile.pack
     }
     return attachPlayer(player,profile)
    }

    function attachPlayer(player,profile){
     Ashfall.attachStock(profile)
     // Keep a read-only summary available for console inspection.
     Object.defineProperties(player,{
       profile:{value:profile},
       input:{value:Ashfall.createPlayerInput()},
       harvesting:{value:{target:null,reserved:null,progress:0,requestedTargetId:null,practice:profile.practice,
         get axe(){return profile.axe},get pick(){return profile.pick}}},
       filterLevel:{get(){return profile.filter}},
       slots:{get(){return this.inventory.slots}},
       loot:{get(){return modules.systemsInventory.totals(this.slots)}},
       med:{get(){return countItem(this.slots,'medicine')}},
       meal:{get(){return countItem(this.slots,'meal')}}
     })
     return player
    }

    function spawnPlayer(){
     modules.entitiesActors.resetForMission()
     const point=game.world.spawn??{x:Math.min(90,game.world.width/2),y:game.world.height/2}
     const player=buildPlayer(point,game.save.profile)
     player.input.mouse.x=game.input.mouse.x
     player.input.mouse.y=game.input.mouse.y
     game.player=player
     return player
    }

    function createWeaponState(definition,mode,ammo){
      const state={
        ammo,
        mode:definition.modes.includes(mode)?mode:definition.modes[0],
        cd:0, drawTime:0, reload:0, reloadDuration:0, ejected:false,
        selector:0, burstLeft:0, slideTime:0, recoil:0, kick:0,
        spread:.008, recoilAngle:0, queueReload:false
      }
      if(definition.action==='pump')state.pump=0
      if(definition.action==='bolt')Object.assign(state,{
        bolt:0,boltPending:false,boltReleased:false,clipLoad:false,hipHop:0,
        scope:{fade:0,x:0,y:0,panX:0,panY:0,held:0,recovery:0,steady:false}
      })
      return state
    }

    function equipPlayer(player=game.player,modes=game.save.settings.fireModes){
     player.weaponId='pistol'
     player.previousWeaponId=null
     modules.systemsContainers.clear(player.equipment)
     player.equipment=createItemContainer(game,player.id,'equipment',equipmentSlots)
     const admin=modules.systemsHealth.isAdminActor(player)
     for(const definition of Object.values(weaponDefinitions)){
      const id=definition.id,ammo=admin?definition.capacity:player.profile.loadedAmmo?.[id]??0
      modules.systemsContainers.createInstance(player.equipment,id,id,createWeaponState(definition,modes[id],ammo))
     }
     if(player.profile!==game.save.profile)delete player.profile.loadedAmmo
     player.focus=0
     player.triggerHeld=false
     player.grenade=true
     attachWeapons(player)
    }

    function attachWeapons(player){
     // The selected state always refers to the same entry in the loadout.
     Object.defineProperties(player,{
       weapons:{get(){return this.equipment.slots},configurable:true},
       weapon:{get(){return this.weapons[this.weaponId]},configurable:true}
     })
    }

    return {
      attachPlayer,attachWeapons,
      createPlayer,
      spawnPlayer,
      equipPlayer
    }
  }

  Object.assign(Ashfall, { createEntitiesPlayer })
})(window.Ashfall)
