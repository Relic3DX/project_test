(function (Ashfall) {
  'use strict'

  const {itemDefinitions}=Ashfall
  const itemIdOf=entry=>typeof entry==='string'?entry:entry?.itemId
  const itemAmount=entry=>typeof entry==='string'?1:entry?.quantity??0
  const validAmount=amount=>Number.isSafeInteger(amount)&&amount>0
  const definitionOf=id=>Object.hasOwn(itemDefinitions,id)?itemDefinitions[id]:undefined

  // Existing one-piece commodities retain their compact string slot. Stackable
  // supplies and unique equipment use records, always owned by one container.
  function stackEntry(id,quantity){
    if(!quantity)return null
    return quantity===1?id:{itemId:id,quantity}
  }

  function countItem(slots,id){
    let total=0
    for(const entry of slots)if(itemIdOf(entry)===id)total+=itemAmount(entry)
    return total
  }

  function createItemContainer(game,ownerId,kind,layout,allowedIds=null){
    const array=Number.isSafeInteger(layout)&&layout>=0
    const validIds=ids=>Array.isArray(ids)&&ids.every(id=>Boolean(definitionOf(id)))
    if(!Number.isSafeInteger(ownerId)||ownerId<1||typeof kind!=='string'||!kind||
      (!array&&(!layout||typeof layout!=='object'||Array.isArray(layout)||!Object.values(layout).every(validIds)))||
      (allowedIds!==null&&!validIds(allowedIds)))throw new Error('Invalid item container')
    const slotRules=array?null:layout
    const slots=array?Array(layout).fill(null):Object.fromEntries(Object.keys(slotRules).map(key=>[key,null]))
    return {id:game.world.id+':'+ownerId+':'+kind,mapId:game.world.id,ownerId,kind,slots,allowedIds,slotRules}
  }

  function createSystemsContainers(game,modules){
    let nextInstanceId=1
    const instanceOwners=new WeakMap()
    function current(container){return Boolean(container&&container.mapId===game.world.id&&container.slots)}
    function keys(container){return Array.isArray(container.slots)?Array.from(container.slots.keys()):Object.keys(container.slots)}
    function validSlot(container,key){
      return current(container)&&(Array.isArray(container.slots)?Number.isInteger(key)&&key>=0&&key<container.slots.length:typeof key==='string'&&Object.hasOwn(container.slots,key))
    }
    function accepts(container,key,id){
      return validSlot(container,key)&&Boolean(definitionOf(id))&&
        (!container.allowedIds||container.allowedIds.includes(id))&&(!container.slotRules||container.slotRules[key].includes(id))
    }

    // Plan all writes before applying any. Existing stacks are filled first.
    function insertion(container,id,amount){
      const definition=definitionOf(id),writes=[]
      let remaining=amount
      if(!current(container)||!definition||definition.unique||!validAmount(amount))return {writes,added:0}
      const available=keys(container).filter(key=>accepts(container,key,id))
      for(const key of [...available.filter(key=>itemIdOf(container.slots[key])===id),...available.filter(key=>container.slots[key]===null)]){
        const quantity=itemAmount(container.slots[key])
        const added=Math.min(remaining,definition.stackLimit-quantity)
        if(added<=0)continue
        writes.push([key,stackEntry(id,quantity+added)])
        remaining-=added
        if(!remaining)break
      }
      return {writes,added:amount-remaining}
    }

    function apply(container,writes){for(const [key,entry] of writes)container.slots[key]=entry}
    function room(container,id){return insertion(container,id,Number.MAX_SAFE_INTEGER).added}
    function add(container,id,amount){
      const plan=insertion(container,id,amount)
      if(plan.added)apply(container,plan.writes)
      return plan.added
    }

    function setStack(container,key,id,amount){
      const definition=definitionOf(id)
      if(!accepts(container,key,id)||definition.unique||!Number.isSafeInteger(amount)||amount<0||amount>definition.stackLimit)return false
      const entry=container.slots[key]
      if(entry!==null&&itemIdOf(entry)!==id)return false
      container.slots[key]=stackEntry(id,amount)
      return true
    }

    function take(container,key,amount){
      if(!validSlot(container,key)||!validAmount(amount))return false
      const entry=container.slots[key],id=itemIdOf(entry),definition=definitionOf(id)
      if(!definition||definition.unique||amount>itemAmount(entry))return false
      container.slots[key]=stackEntry(id,itemAmount(entry)-amount)
      return true
    }

    function createInstance(container,key,id,state={}){
      if(!accepts(container,key,id)||!definitionOf(id).unique||container.slots[key]!==null)return null
      const instance={...structuredClone(state),itemId:id,quantity:1,instanceId:nextInstanceId++}
      container.slots[key]=instance
      instanceOwners.set(instance,container)
      return instance
    }

    // Trusted simulation operation; caller is responsible for reach and actor
    // permissions. A failed transfer changes neither container.
    function transfer(source,key,destination,amount,targetSlot,exchangeId){
      if(game.world.status==='closed')return false
      return move(source,key,destination,amount,targetSlot,exchangeId,true)
    }

    function move(source,key,destination,amount,targetSlot,exchangeId,notifyWorld){
      if(!validSlot(source,key)||!current(destination)||source.id===destination.id||!validAmount(amount))return false
      const entry=source.slots[key],id=itemIdOf(entry),definition=definitionOf(id)
      if(!definition||amount>itemAmount(entry))return false
      if(exchangeId!==undefined&&targetSlot===undefined)return false
      if(targetSlot!==undefined){
        if(definition.unique||amount!==itemAmount(entry)||!accepts(destination,targetSlot,id))return false
        const other=destination.slots[targetSlot]
        if(itemIdOf(other)!==exchangeId)return false
        if(other!==null&&(definitionOf(exchangeId)?.unique||!accepts(source,key,exchangeId)))return false
        destination.slots[targetSlot]=entry
        source.slots[key]=other
      }else if(definition.unique){
        if(amount!==1||instanceOwners.get(entry)!==source)return false
        const target=keys(destination).find(slot=>destination.slots[slot]===null&&accepts(destination,slot,id))
        if(target===undefined)return false
        destination.slots[target]=entry
        source.slots[key]=null
        instanceOwners.set(entry,destination)
      }else{
        const plan=insertion(destination,id,amount)
        if(plan.added!==amount)return false
        apply(destination,plan.writes)
        source.slots[key]=stackEntry(id,itemAmount(entry)-amount)
      }
      if(!notifyWorld)return true
      const exchanged=exchangeId!==undefined?itemAmount(source.slots[key]):0
      function notify(from,to,itemId,count,instanceId=null){
        modules.coreEvents.emit('itemTransferred',{itemId,amount:count,instanceId,
          fromContainerId:from.id,toContainerId:to.id,fromOwnerId:from.ownerId,toOwnerId:to.ownerId})
      }
      notify(source,destination,id,amount,entry.instanceId)
      if(exchanged)notify(destination,source,exchangeId,exchanged)
      return true
    }

    // The station has no active map. Adapt its two profile arrays only for this move.
    function moveAtStation(pack,storage,side,slot,targetSlot,targetItemId,sameSide){
      if(game.mission.active||game.mission.loading||!['pack','stock'].includes(side))return false
      const panel=(id,slots)=>({id,slots,mapId:game.world.id,allowedIds:Ashfall.packIds})
      const bag=panel('pack',pack),store=panel('stock',storage)
      const source=side==='stock'?store:bag
      if(sameSide){
        if(slot===targetSlot||itemIdOf(source.slots[targetSlot])!==targetItemId)return false
        return swap(source,slot,targetSlot)
      }
      const destination=source===bag?store:bag,entry=source.slots[slot]
      const amount=targetSlot===undefined?Math.min(itemAmount(entry),room(destination,itemIdOf(entry))):itemAmount(entry)
      return move(source,slot,destination,amount,targetSlot,targetItemId,false)
    }

    function swap(container,from,to){
      if(!validSlot(container,from)||!validSlot(container,to))return false
      const a=container.slots[from],b=container.slots[to]
      if((a!==null&&!accepts(container,to,itemIdOf(a)))||(b!==null&&!accepts(container,from,itemIdOf(b))))return false
      ;[container.slots[from],container.slots[to]]=[b,a]
      return true
    }

    function sort(container,compare){
      if(!current(container)||!Array.isArray(container.slots))return false
      container.slots.sort(compare)
      return true
    }

    function clear(container){
      if(!current(container))return
      for(const key of keys(container)){
        const entry=container.slots[key]
        if(entry?.instanceId&&instanceOwners.get(entry)===container)instanceOwners.delete(entry)
        container.slots[key]=null
      }
    }

    function restoreInstances(containers,next){
      if(!validAmount(next))throw new Error('Invalid item counter')
      const ids=new Set()
      for(const container of containers){
        for(const key of keys(container)){
          const entry=container.slots[key]
          if(entry===null)continue
          const id=itemIdOf(entry),amount=itemAmount(entry)
          if(!accepts(container,key,id)||!validAmount(amount)||amount>definitionOf(id).stackLimit)throw new Error('Invalid item')
          if(!definitionOf(id).unique)continue
          if(!validAmount(entry.instanceId)||entry.instanceId>=next||ids.has(entry.instanceId))throw new Error('Invalid item identity')
          ids.add(entry.instanceId)
          instanceOwners.set(entry,container)
        }
      }
      nextInstanceId=next
    }

    return {room,add,setStack,take,createInstance,transfer,moveAtStation,swap,sort,clear,restoreInstances,get nextInstanceId(){return nextInstanceId}}
  }

  Object.assign(Ashfall,{createItemContainer,createSystemsContainers,itemIdOf,itemAmount,stackEntry,countItem})
})(window.Ashfall)
