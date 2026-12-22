(function (Ashfall) {
  'use strict'

  const {dialogueDefinition}=Ashfall

  function createSystemsDialogue(game,modules){
    let active=null
    function close(){active=null}

    function reachable(actor,npc){
      return game.world.status==='active'&&modules.coreCommands.canAct(actor)&&
        actor===game.player&&modules.systemsInteractions.canReach('talk',actor,npc)
    }

    function start(actor,npc){
      const definition=dialogueDefinition(npc?.dialogueId)
      if(!definition||!Object.hasOwn(definition.nodes,definition.start)||!reachable(actor,npc))return false
      active={mapId:game.world.id,actorId:actor.id,npcId:npc.id,dialogueId:npc.dialogueId,nodeId:definition.start}
      return true
    }

    function current(){
      if(!active)return null
      const actor=modules.entitiesActors.get(active.actorId),npc=modules.entitiesActors.get(active.npcId)
      if(active.mapId!==game.world.id||npc?.dialogueId!==active.dialogueId||!reachable(actor,npc)){
        close()
        return null
      }
      return dialogueDefinition(active.dialogueId)?.nodes[active.nodeId]??null
    }

    function allowed(choice){
      const quests=modules.systemsQuests
      return (choice.conditions??[]).every(condition=>quests.status(condition.questId)===condition.status)&&
        (!choice.activateQuest||quests.canActivate(choice.activateQuest))&&
        (!choice.completeQuest||quests.ready(choice.completeQuest))
    }

    function view(){
      const node=current()
      if(!node)return null
      return {...active,text:node.text,choices:node.choices.filter(allowed).map(({id,text})=>({id,text}))}
    }

    function choose(id){
      const node=current(),choice=node?.choices.find(choice=>choice.id===id&&allowed(choice))
      if(!choice)return false
      const definition=dialogueDefinition(active.dialogueId)
      if(choice.next!=null&&!Object.hasOwn(definition.nodes,choice.next))return false
      if(choice.activateQuest&&choice.completeQuest)return false
      if(choice.activateQuest&&!modules.systemsQuests.activate(choice.activateQuest))return false
      if(choice.completeQuest&&!modules.systemsQuests.complete(choice.completeQuest))return false
      const event={...active,choiceId:id}
      if(choice.next==null)close()
      else active.nodeId=choice.next
      modules.coreEvents.emit('dialogueChoice',event)
      return true
    }

    modules.coreEvents.on('expeditionEnded',close)
    modules.coreEvents.on('expeditionStarted',close)
    return {start,view,choose,close,update:current}
  }

  Object.assign(Ashfall,{createSystemsDialogue})
})(window.Ashfall)
