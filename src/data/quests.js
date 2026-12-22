(function (Ashfall) {
  'use strict'

  const campaignTasks=[
    {id:'radio-power',name:'Napájanie',itemId:'scrap',amount:4},
    {id:'radio-decoder',name:'Dekodér',itemId:'chips',amount:3},
    {id:'radio-signal',name:'Diaľkový signál',itemId:'cores',amount:2}
  ]
  const questDefinitions=Object.fromEntries(campaignTasks.map(task=>[task.id,{
    id:task.id,name:task.name,objectives:[{id:'delivery',type:'stock',itemId:task.itemId,amount:task.amount}],cashReward:80
  }]))
  const questDefinition=id=>Object.hasOwn(questDefinitions,id)?questDefinitions[id]:undefined
  function questState(definition,status='active'){
    return {status,progress:Object.fromEntries(definition.objectives.map(objective=>[
      objective.id,status==='completed'?objective.amount:0
    ]))}
  }
  function campaignProgress(profile){
    const index=campaignTasks.findIndex(task=>profile.quests[task.id]?.status!=='completed')
    return index<0?campaignTasks.length:index
  }
  function setCampaignProgress(profile,count){
    if(!Number.isSafeInteger(count)||count<0||count>campaignTasks.length)return
    campaignTasks.forEach((task,index)=>{
      if(index<=count)profile.quests[task.id]=questState(questDefinitions[task.id],index<count?'completed':'active')
      else delete profile.quests[task.id]
    })
  }

  function normalizeQuests(stored){
    const quests=Object.create(null)
    if(stored&&typeof stored==='object'&&!Array.isArray(stored)){
      for(const [id,state] of Object.entries(stored)){
        const definition=questDefinition(id)
        if(!state||!['active','completed'].includes(state.status))continue
        const progress=Object.create(null)
        for(const [key,value] of Object.entries(state.progress??{})){
          if(Number.isSafeInteger(value)&&value>=0)progress[key]=value
        }
        if(definition)for(const objective of definition.objectives){
          progress[objective.id]=state.status==='completed'?objective.amount:Math.min(objective.amount,progress[objective.id]??0)
        }
        quests[id]={status:state.status,progress}
      }
    }
    const activeIndex=campaignProgress({quests})
    campaignTasks.forEach((task,index)=>{
      if(index===activeIndex&&quests[task.id]?.status!=='active')quests[task.id]=questState(questDefinitions[task.id])
      if(index>activeIndex)delete quests[task.id]
    })
    return quests
  }

  Object.assign(Ashfall,{campaignTasks,questDefinitions,questDefinition,questState,campaignProgress,setCampaignProgress,normalizeQuests})
})(window.Ashfall)
