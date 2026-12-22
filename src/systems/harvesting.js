(function (Ashfall) {
  'use strict'

  const { isStockItem, crateLootTables, dist, workDirection, entityDefinition, isRock } = Ashfall

  function createSystemsHarvesting(game, modules, env) {
    function rank(i,actor=game.mission.active?game.player:null){
     const practice=actor?.harvesting.practice??game.save.profile.practice
     return Math.min(5,Math.floor(practice[i]/5))
    }

    function chance(i,actor){return 25+rank(i,actor)*12}

    function harvestInfo(t,actor){
     if(!t){const {skill,min,bonus}=crateLootTables.scrap;return {skill,min,bonus,percent:chance(skill,actor)}}
     const skill=isRock(t)?1:0
     const size=isRock(t)?(t.r<10.5?1:t.r<13?2:3):(t.height<58?1:t.height<75?2:3)
     return {skill,min:size,bonus:size,percent:chance(skill,actor)}
    }

    function yieldRoll(info,random=modules.coreRandom.gameplay){
     let n=info.min
     for(let j=0;j<info.bonus;j++)if(random()*100<info.percent)n++
     return n
    }

    function collect(id,t,actor=game.player){
     if(!isStockItem(id))return
     const info=harvestInfo(t,actor)
     const rolled=yieldRoll(info)
     const amount=modules.systemsInventory.stashLoot(id,rolled,actor)
     recordCollection(id,info,rolled,amount,actor)
    }

    function recordCollection(id,info,rolled,amount,actor=game.player){
     if(!amount)return
     const {practice}=actor.harvesting
     const level=rank(info.skill,actor)
     practice[info.skill]++
     const current=rank(info.skill,actor)
     modules.coreEvents.emit('practiceGained',{actorId:actor.id,skill:info.skill,practice:practice[info.skill],
      itemId:id,amount,full:rolled>amount,rank:current,promoted:current>level})
    }

    function resource(t){return entityDefinition(t).harvestItem}

    // Follow a short arc around the collision circle, never a chord through the trunk.
    function align(p,target,dt){
     const r=target.r+6,d=dist(p,target)
     const start=Math.atan2(p.y-target.y,p.x-target.x)
     const turns=[1,3,5,7].map(i=>{
      const angle=i*Math.PI/4-start
      return Math.atan2(Math.sin(angle),Math.cos(angle))
     }).sort((a,b)=>Math.abs(a)-Math.abs(b))
     for(const turn of turns){
      if(Math.abs(turn)>Math.PI/2+.001)break
      const length=Math.hypot(d-r,turn*Math.max(r,d))
      if(length<.001)return true
      const at=k=>{
       const radius=d+(r-d)*k,angle=start+turn*k
       return {x:target.x+radius*Math.cos(angle),y:target.y+radius*Math.sin(angle)}
      }
      const steps=Math.ceil(length)
      let clear=true
      for(let i=1;i<=steps;i++){
       if(!modules.systemsMovement.canStand(at(i/steps))){clear=false;break}
      }
      if(!clear)continue
      const k=Math.min(1,dt*68/length)
      Object.assign(p,at(k))
      p.aligning=k<1
      return k===1
     }
     return false
    }

    function updateHarvesting(dt,moving){
     modules.systemsInteractions.updateHeld('harvest',dt,moving)
    }

    function advanceHarvest(actor,target,dt){
     const work=actor.harvesting
     if(!align(actor,target,dt)){work.progress=0;return false}
     const rock=isRock(target)
     const rate=1+.25*(rock?work.pick:work.axe)
     const prev=work.progress
     work.progress+=dt*rate/(rock?2:1.5)
     const hits=rock?3.75:3
     if(Math.floor(prev*hits+.25)!==Math.floor(work.progress*hits+.25)){
      if(actor===game.player)modules.systemsParticles?.harvestImpact(target)
      modules.coreEvents.emit('harvestStrike',{actorId:actor.id,targetId:target.id,rock})
     }
     if(work.progress<1)return false
     const itemId=resource(target)
     const index=game.world.obstacles.indexOf(target)
     if(index<0){work.target=null;work.progress=0;return false}
     const direction=workDirection(actor,target)
     game.world.obstacles.splice(index,1)
     Object.assign(target,{fallen:game.mission.time,fallX:direction.x,fallY:direction.y*.5})
     game.world.remains.push(target)
     modules.systemsInteractions.invalidateTarget(target)
     if(modules.systemsContainers.room(actor.inventory,itemId)>0)collect(itemId,target,actor)
     modules.coreEvents.emit('resourceHarvested',{actorId:actor.id,targetId:target.id,itemId})
     return true
    }

    return {
      rank,
      chance,
      harvestInfo,
      yieldRoll,
      collect,
      recordCollection,
      resource,
      updateHarvesting,
      advanceHarvest
    }
  }

  Object.assign(Ashfall, { createSystemsHarvesting })
})(window.Ashfall)
