(function (Ashfall) {
  'use strict'

  const { itemDefinitions, isStockItem, isPackItem, crateLootTables, crateMedicineChance, crateMealChance, itemIdOf, itemAmount, createItemCounts } = Ashfall

  function createSystemsInventory(game, modules, env) {
    function ownsPack(actor,allowDowned=false){
     const pack=actor?.inventory
     return Boolean(pack&&(actor.hp>0||allowDowned&&actor.downed)&&!actor.expeditionResult&&game.world.players[actor.id]===actor&&pack.kind==='pack'&&
       pack.ownerId===actor.id&&pack.mapId===game.world.id)
    }

    function openCrate(){
     return modules.systemsInteractions.execute({actionId:'openCrate',actorId:game.localPlayerId,mapId:game.world.id})
    }

    function crateUser(crate){
     for(const id in game.world.players){
      const actor=game.world.players[id]
      if(actor.hp>0&&actor.lootTarget===crate)return actor
     }
     return null
    }

    function closeCrate(actor,targetId=actor?.lootTarget?.id){
     const crate=actor?.lootTarget
     if(!crate||crate.id!==targetId)return false
     actor.lootTarget=null
     if(crate.kind==='player')modules.coreEvents.emit('bodyClosed',{actorId:actor.id,targetId:crate.id})
     else modules.coreEvents.emit('crateClosed',{actorId:actor.id,crateId:crate.id})
     return true
    }

    function inReach(actor,crate){
     return ownsPack(actor)&&game.world.status==='active'&&game.mission.active&&!game.mission.loading&&
       modules.systemsInteractions.canReach(crate.kind==='player'?'searchBody':'openCrate',actor,crate,modules.systemsVisibility.facing(actor))
    }

    function openBody(actor,body){
     if(body?.kind!=='player'||!inReach(actor,body)||actor.lootTarget||crateUser(body))return false
     actor.lootTarget=body
     modules.coreCommands.resetInput(actor)
     modules.coreEvents.emit('bodyOpened',{actorId:actor.id,targetId:body.id})
     return true
    }

    function lootCrate(actor,crate){
     if(crate?.kind!=='crate'||!inReach(actor,crate)||actor.lootTarget||crateUser(crate))return false
     const containers=modules.systemsContainers,table=crateLootTables[crate.lootTableId]
     const firstOpen=crate.lootState==='sealed'
     if(firstOpen){
      const info=table.skill===undefined?null:modules.systemsHarvesting.harvestInfo(null,actor)
      const rolled=info?modules.systemsHarvesting.yieldRoll(info):table.min+Math.floor(modules.coreRandom.gameplay(table.max-table.min+1))
      containers.add(crate.inventory,table.itemId,rolled)
      if(modules.coreRandom.gameplay()<crateMedicineChance)containers.add(crate.inventory,'medicine',1)
      if(modules.coreRandom.gameplay()<crateMealChance)containers.add(crate.inventory,'meal',1)
      // Mark only generated slots. Returning deposited loot never awards practice twice.
      crate.originalSlots=crate.inventory.slots.map(itemAmount)
      crate.lootState='opened'
     }
     actor.lootTarget=crate
     modules.coreCommands.resetInput(actor)
     modules.coreEvents.emit('crateOpened',{actorId:actor.id,crateId:crate.id,firstOpen})
     return true
    }

    function checkCrate(actor){
     if(actor.lootTarget&&!inReach(actor,actor.lootTarget))closeCrate(actor)
    }

    function transferCrate(actor,{targetId,side,slot,itemId,targetSlot,targetItemId,sameSide}){
     const crate=actor.lootTarget
     if(!crate||crate.id!==targetId||crate.transferring)return false
     if(!inReach(actor,crate)){closeCrate(actor);return false}
     const body=crate.kind==='player'
     const taking=side===(body?'body':'crate')
     if(!taking&&side!=='pack'||!Number.isInteger(slot))return false
     const source=taking?crate.inventory:actor.inventory
     const destination=taking?actor.inventory:crate.inventory
     const id=itemIdOf(source.slots[slot])
     if(!isPackItem(id)||id!==itemId)return false
     const containers=modules.systemsContainers
     if(sameSide){
      if(slot===targetSlot||itemIdOf(source.slots[targetSlot])!==targetItemId)return false
      if(!containers.swap(source,slot,targetSlot))return false
      if(!body&&taking){
       const flags=crate.originalSlots
       ;[flags[slot],flags[targetSlot]]=[flags[targetSlot],flags[slot]]
      }
      return true
     }
     if(targetItemId!==undefined&&!isPackItem(targetItemId))return false
     const quantity=itemAmount(source.slots[slot])
     const amount=targetSlot===undefined?Math.min(quantity,containers.room(destination,id)):quantity
     // Transfer events are synchronous. A listener must not re-enter this transaction.
     crate.transferring=true
     try{
      if(!containers.transfer(source,slot,destination,amount,targetSlot,targetItemId))return false
      const takenSlot=taking?slot:targetSlot
      const takenId=taking?id:targetItemId
      if(!body&&takenId&&crate.originalSlots[takenSlot]){
       const collected=Math.min(crate.originalSlots[takenSlot],taking?amount:Number.MAX_SAFE_INTEGER)
       crate.originalSlots[takenSlot]-=collected
       if(isStockItem(takenId)){
        modules.coreEvents.emit('lootAdded',{actorId:actor.id,itemId:takenId,amount:collected})
        const table=crateLootTables[crate.lootTableId]
        if(table.skill!==undefined&&!crate.practiceAwarded){
         crate.practiceAwarded=true
         modules.systemsHarvesting.recordCollection(takenId,table,collected,collected,actor)
        }
       }
      }
      return true
     }finally{crate.transferring=false}
    }

    modules.coreEvents.on('expeditionEnded',()=>{
     for(const id in game.world.players)closeCrate(game.world.players[id])
    })

    function consume(actor,id){
     if(!ownsPack(actor)||!isPackItem(id))return false
     const slot=actor.slots.findIndex(entry=>itemIdOf(entry)===id)
     return modules.systemsContainers.take(actor.inventory,slot,1)
    }

    function stashLoot(id,amount,actor=game.player){
     if(!ownsPack(actor)||!isPackItem(id))return 0
     const added=modules.systemsContainers.add(actor.inventory,id,amount)
     if(added)modules.coreEvents.emit('lootAdded',{actorId:actor.id,itemId:id,amount:added})
     return added
    }

    function swapSlots(from,to,actor=game.player){
     if(!ownsPack(actor)||!modules.systemsContainers.swap(actor.inventory,from,to))return false
     modules.coreEvents.emit('packReordered',{actorId:actor.id})
     return true
    }

    function sortPack(byPrice,actor=game.player){
     if(!ownsPack(actor)||!modules.systemsContainers.sort(actor.inventory,(a,b)=>{
      if(a===b)return 0
      if(a===null)return 1
      if(b===null)return -1
      const first=itemDefinitions[itemIdOf(a)],second=itemDefinitions[itemIdOf(b)]
      return byPrice?(second.price??0)-(first.price??0):first.name.localeCompare(second.name,'sk')
     }))return false
     modules.coreEvents.emit('packReordered',{actorId:actor.id})
     return true
    }

    function capacity(player=game.mission.active?game.player:null,profile=game.save.profile){return player?player.slots.length:8+profile.bag*4}

    function count(actor=game.player){return (actor?.slots??[]).reduce((n,entry)=>n+Number(entry!==null),0)}

    function totals(slots=game.player?.slots??[]){
     const loot=createItemCounts()
     for(const entry of slots){const id=itemIdOf(entry);if(isStockItem(id))loot[id]+=itemAmount(entry)}
     return loot
    }

    function value(actor=game.player){return (actor?.slots??[]).reduce((sum,entry)=>sum+(entry===null?0:(itemDefinitions[itemIdOf(entry)].price??0)*itemAmount(entry)),0)}

    function storePack(actor){
      delete actor.profile.loadedAmmo
      for(const [id,weapon] of Object.entries(actor.weapons??{})){
        if(weapon?.ammo)(actor.profile.loadedAmmo??={})[id]=weapon.ammo
      }
      if(actor.slots.some(Boolean))actor.profile.pack=actor.slots.slice()
      else delete actor.profile.pack
    }

    function stationPack(){
      const slots=Array(capacity(null)).fill(null)
      return Object.assign(slots,game.save.profile.pack)
    }

    function moveStationItem({side,itemId,slot,targetSlot,targetItemId,sameSide}){
      if(game.mission.active||game.mission.loading||!isPackItem(itemId)||!Number.isInteger(slot))return false
      const profile=game.save.profile
      const pack=stationPack(),storage=profile.storage.slice()
      const source=side==='pack'?pack:storage
      if(itemIdOf(source[slot])!==itemId)return false
      if(!modules.systemsContainers.moveAtStation(pack,storage,side,slot,targetSlot,targetItemId,sameSide))return false
      const oldPack=profile.pack,oldStorage=profile.storage,oldReserve=profile.reserve
      if(oldReserve)profile.reserve={...oldReserve}
      if(pack.some(Boolean))profile.pack=pack
      else delete profile.pack
      profile.storage=storage
      Ashfall.refillStorage(profile)
      if(modules.coreStorage.persist())return true
      profile.storage=oldStorage
      if(oldReserve)profile.reserve=oldReserve
      if(oldPack)profile.pack=oldPack
      else delete profile.pack
      return false
    }

    function hasStock(requirements){
     return Object.entries(requirements).every(([id,amount])=>isStockItem(id)&&Number.isSafeInteger(amount)&&amount>=0&&Number.isSafeInteger(game.save.profile.stock[id])&&game.save.profile.stock[id]>=amount)
    }

    function spendStock(requirements){
     if(!hasStock(requirements))return false
     for(const [id,amount] of Object.entries(requirements))game.save.profile.stock[id]-=amount
     return true
    }

    function creditStock(items,stock=game.save.profile.stock){
     const entries=Object.entries(items)
     if(!entries.every(([id,amount])=>isStockItem(id)&&Number.isSafeInteger(amount)&&amount>=0&&Number.isSafeInteger(stock[id])&&stock[id]>=0&&Number.isSafeInteger(stock[id]+amount)))return false
     if(stock===game.save.profile.stock){
       const slots=game.save.profile.storage
       let empty=slots.filter(entry=>!entry).length
       for(const [id,n] of entries){
         const limit=itemDefinitions[id].stackLimit
         const free=slots.reduce((sum,e)=>sum+(itemIdOf(e)===id?limit-itemAmount(e):0),0)
         empty-=Math.ceil(Math.max(0,n-free)/limit)
       }
       if(empty<0)return false
     }
     for(const [id,amount] of entries)stock[id]+=amount
     return true
    }

    return {
      ownsPack,
      openCrate,
      openBody,lootCrate,crateUser,closeCrate,checkCrate,transferCrate,
      stashLoot,consume,
      swapSlots,
      sortPack,
      capacity,
      count,
      totals,
      value,
      storePack,stationPack,moveStationItem,
      hasStock,
      spendStock,
      creditStock
    }
  }

  Object.assign(Ashfall, { createSystemsInventory })
})(window.Ashfall)
