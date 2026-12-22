(function (Ashfall) {
  'use strict'

  const { itemDefinitions, isStockItem, materialIds, upgrades } = Ashfall

  function createSystemsEconomy(game, modules, env) {
    function buyAmmo(id){
      const profile=game.save.profile
      if(game.mission.active||game.mission.loading||game.mission.adminProfile||
         typeof id!=='string'||!Object.hasOwn(Ashfall.ammunition,id))return false
      const {bundle,cost}=Ashfall.ammunition[id]
      if(profile.cash<cost)return false
      const slots=modules.systemsInventory.stationPack()
      const pack={slots,mapId:game.world.id,allowedIds:Ashfall.packIds}
      if(modules.systemsContainers.add(pack,id,bundle)!==bundle)return false
      const previous=profile.pack
      profile.pack=slots
      profile.cash-=cost
      if(modules.coreStorage.persist())return true
      profile.cash+=cost
      if(previous)profile.pack=previous
      else delete profile.pack
      return false
    }

    function sell(id,amount=1){
      if(game.mission.active||game.mission.loading||game.mission.adminProfile||
         typeof id!=='string'||!isStockItem(id)||!Number.isSafeInteger(amount)||amount<1)return false
      const profile=game.save.profile,coins=itemDefinitions[id].price*amount
      if(!Number.isSafeInteger(profile.cash+coins)||profile.stock[id]<amount)return false
      const {storage,reserve,cash}=profile
      profile.storage=storage.slice()
      if(reserve)profile.reserve={...reserve}
      profile.stock[id]-=amount
      profile.cash+=coins
      if(!modules.coreStorage.persist()){
        profile.storage=storage
        if(reserve)profile.reserve=reserve
        else delete profile.reserve
        profile.cash=cash
        return false
      }
      modules.coreEvents.emit('itemSold',{itemId:id,amount,coins})
      modules.uiStation.home('Predané · '+itemDefinitions[id].name+' · '+amount+' ks za '+coins+' Kr.')
      return true
    }

    function deliver(){
      return modules.systemsQuests.deliver()
    }

    function recipe(i){
     const level=game.save.profile[upgrades[i]]
     if(level>=(i===0?5:3))return null
     const cost=level?90+level*40:i===0?60:i<3?90:50
     const materials=level?{wood:2*level,stone:level,ore:level-1}:i>0&&i<3?{wood:0,stone:0,ore:0}:{wood:2,stone:1,ore:0}
     return {cost,materials,ready:game.save.profile.cash>=cost&&modules.systemsInventory.hasStock(materials)}
    }

    function toggleGoal(i){
     const key=upgrades[i]
     if(!recipe(i))return
     if(game.save.profile.tracked.includes(key))game.save.profile.tracked=game.save.profile.tracked.filter(k=>k!==key)
     else game.save.profile.tracked.push(key)
     modules.coreStorage.persist()
     modules.uiShop.shop()
    }

    function plan(loot={}){
     const needed=Object.fromEntries(materialIds.map(id=>[id,0]))
     let cost=0
     for(const key of game.save.profile.tracked){
      const r=recipe(upgrades.indexOf(key))
      if(!r)continue
      cost+=r.cost
      for(const [id,n] of Object.entries(r.materials))needed[id]+=n
     }
     const left=Object.fromEntries(materialIds.map(id=>[id,Math.max(0,needed[id]-game.save.profile.stock[id]-(loot[id]||0))]))
     const money=Math.max(0,cost-game.save.profile.cash)
     const parts=materialIds.filter(id=>left[id]).map(id=>itemDefinitions[id].name+' ×'+left[id])
     if(money)parts.push(money+' Kr')
     return {left,summary:parts.length?'Chýba · '+parts.join(' · '):'Všetko pripravené'}
    }

    function buy(i){
     const r=recipe(i)
     if(!r?.ready||!modules.systemsInventory.spendStock(r.materials))return
     game.save.profile.cash-=r.cost
     game.save.profile[upgrades[i]]++
     game.save.profile.tracked=game.save.profile.tracked.filter(k=>k!==upgrades[i])
     modules.coreStorage.persist()
     modules.coreEvents.emit('upgradePurchased',{upgradeId:upgrades[i],level:game.save.profile[upgrades[i]],cost:r.cost})
     modules.uiStation.home();modules.uiShop.shop()
    }

    return {
      buyAmmo,
      sell,
      deliver,
      recipe,
      toggleGoal,
      plan,
      buy
    }
  }

  Object.assign(Ashfall, { createSystemsEconomy })
})(window.Ashfall)
