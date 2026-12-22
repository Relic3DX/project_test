(function (Ashfall) {
  'use strict'

  const {campaignTasks,questDefinition,questState}=Ashfall
  const localEvents=['lootAdded','crateOpened','resourceHarvested','interactionCompleted','expeditionEnded','dialogueChoice']
  const profileEvents=['itemSold','upgradePurchased','taskDelivered']

  function createSystemsQuests(game,modules){
    const profile=()=>game.save.profile
    const isCampaign=id=>campaignTasks.some(task=>task.id===id)
    const state=id=>Object.hasOwn(profile().quests,id)?profile().quests[id]:undefined
    const status=id=>state(id)?.status??'inactive'
    const canActivate=id=>Boolean(questDefinition(id)&&!isCampaign(id)&&status(id)==='inactive')

    function activate(id){
      const definition=questDefinition(id)
      if(!canActivate(id))return false
      profile().quests[id]=questState(definition)
      modules.coreStorage.persist()
      return true
    }

    function ready(id){
      const definition=questDefinition(id),current=state(id)
      return Boolean(definition&&current?.status==='active'&&definition.objectives.every(
        objective=>current.progress[objective.id]>=objective.amount))
    }

    function complete(id){
      if(!ready(id))return false
      const definition=questDefinition(id)
      state(id).status='completed'
      profile().cash+=definition.cashReward??0
      const index=campaignTasks.findIndex(task=>task.id===id)
      if(index>=0){
        const next=campaignTasks[index+1]
        if(next)profile().quests[next.id]=questState(questDefinition(next.id))
        game.mission.region=Math.min(2,profile().task)
      }
      const saved=modules.coreStorage.persist()
      if(index>=0){
        const task=campaignTasks[index]
        modules.coreEvents.emit('taskDelivered',{taskIndex:index,itemId:task.itemId,amount:task.amount,reward:definition.cashReward})
        const message=profile().task===campaignTasks.length?'Vysielač funguje! Kampaň dokončená.':'Oprava hotová. +80 Kr'
        modules.uiStation.home(saved?message:undefined)
      }
      modules.coreEvents.emit('questCompleted',{questId:id,reward:definition.cashReward??0})
      return true
    }

    function deliver(id=campaignTasks[profile().task]?.id){
      if(status(id)!=='active')return false
      const definition=questDefinition(id)
      if(!definition)return false
      const objectives=definition.objectives.filter(objective=>objective.type==='stock'&&state(id).progress[objective.id]<objective.amount)
      if(!objectives.length)return false
      const requirements=Object.create(null)
      for(const objective of objectives){
        const remaining=objective.amount-state(id).progress[objective.id]
        requirements[objective.itemId]=(requirements[objective.itemId]??0)+remaining
      }
      if(!modules.systemsInventory.spendStock(requirements))return false
      for(const objective of objectives)state(id).progress[objective.id]=objective.amount
      if(ready(id))return complete(id)
      modules.coreStorage.persist()
      return true
    }

    function observe(event){
      if(event.admin===true)return
      if(localEvents.includes(event.type)&&(!Number.isSafeInteger(event.actorId)||event.actorId!==game.localPlayerId))return
      let changed=false
      for(const [id,current] of Object.entries(profile().quests)){
        if(current.status!=='active')continue
        const definition=questDefinition(id)
        if(!definition)continue
        for(const objective of definition.objectives){
          if(objective.type!=='event'||objective.event!==event.type||
            !Object.entries(objective.match??{}).every(([key,value])=>event[key]===value))continue
          const amount=objective.quantityField?event[objective.quantityField]:1
          if(!Number.isSafeInteger(amount)||amount<=0)continue
          const next=Math.min(objective.amount,(current.progress[objective.id]??0)+amount)
          if(next!==current.progress[objective.id]){
            current.progress[objective.id]=next
            changed=true
          }
        }
      }
      if(changed)modules.coreEvents.emit('questProgressChanged',{actorId:game.localPlayerId})
    }

    for(const type of [...localEvents,...profileEvents])modules.coreEvents.on(type,observe)
    return {canActivate,activate,status,ready,complete,deliver,getState:id=>state(id)?structuredClone(state(id)):null}
  }

  Object.assign(Ashfall,{createSystemsQuests})
})(window.Ashfall)
