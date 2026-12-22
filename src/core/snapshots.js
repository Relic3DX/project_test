(function(Ashfall){
  'use strict'

  // Full checkpoints for trusted, isolated simulations. No storage or presentation adapters.
  const version=2
  const restoredAt=new WeakMap()
  const index=n=>Number.isSafeInteger(n)&&n>=0
  function check(condition){
    if(!condition)throw new Error('Invalid simulation snapshot')
  }

  // Accidental corruption only. Authentication belongs to the transport.
  function checksum(text){
    const multiply=Math.imul
    let hash=2166136261
    for(let i=0;i<text.length;i++)hash=multiply(hash^text.charCodeAt(i),16777619)
    return hash>>>0
  }

  function playerState(p,profile){
    const {target,reserved,progress,requestedTargetId}=p.harvesting
    return {
      actor:{...p,lootTarget:p.lootTarget?.id??null,
        reviving:p.reviving&&{...p.reviving,target:p.reviving.target.id}},
      profile:p.profile===profile?null:p.profile,input:p.input,
      harvesting:{target:target?.id??null,reserved:reserved?.id??null,progress,requestedTargetId}
    }
  }

  function combatState(combat){
    const groups=new Map(),volleys=[]
    const shots=combat.shots.map(s=>{
      const shot={...s}
      if(s.aim)shot.aim={...s.aim,enemy:s.aim.enemy.id}
      if(s.target)shot.target={...s.target,body:s.target.body.id}
      if(s.volley){
        if(!groups.has(s.volley)){
          groups.set(s.volley,volleys.length)
          volleys.push(Array.from(s.volley,([target,hits])=>[target.kind,target.id,hits]))
        }
        shot.volley=groups.get(s.volley)
      }
      return shot
    })
    return {...combat,shots,volleys}
  }

  function boundary(game,modules){
    check(game.player&&!game.ui&&!game.mission.loading&&!game.mission.adminProfile&&!modules.coreSimulation.stepping&&
      game.world.type==='expedition'&&game.world.status===(game.mission.active?'active':'closed'))
  }

  function createCoreSnapshots(game,modules){
    function capture(){
      boundary(game,modules)
      const {roads,lakes,radiationZones,players,...world}=game.world
      const {locations,...clock}=game.save.world
      const {weather,...environment}=game.environment
      const payload=JSON.stringify({
        world,localPlayerId:game.localPlayerId,time:game.mission.time,random:game.random,environment,
        save:{version:game.save.version,profile:game.save.profile,world:clock,fireModes:game.settings.fireModes},
        players:Object.values(players).map(p=>playerState(p,game.save.profile)),
        combat:combatState(game.combat),fire:modules.systemsFire.snapshot(),
        nextInstanceId:modules.systemsContainers.nextInstanceId,sequence:modules.coreEvents.sequence,
        queue:modules.coreCommandQueue.snapshot()
      })
      return Object.freeze({version,mapId:world.id,tick:world.tick,payload,checksum:checksum(payload)})
    }

    function resync(packet){
      boundary(game,modules)
      check(game.mission.active&&packet?.tick>=game.world.tick&&packet.tick!==restoredAt.get(game))
      return decode(packet,game.world)
    }
    return {capture,resync}
  }

  function restoreEntities(game,modules,data){
    const {world}=game,entities=new Map(),containers=[]
    function add(entity){
      check(index(entity.id)&&entity.id>0&&entity.id<world.nextEntityId&&!entities.has(entity.id)&&
        Number.isFinite(entity.x)&&Number.isFinite(entity.y))
      entities.set(entity.id,entity)
    }
    function container(owner,kind,value){
      check(value.mapId===world.id&&value.ownerId===owner.id&&value.kind===kind&&
        value.id===world.id+':'+owner.id+':'+kind)
      containers.push(value)
    }
    function reference(id){
      if(id===null)return null
      check(entities.has(id))
      return entities.get(id)
    }
    for(const group of [world.npcs,world.enemies,world.obstacles,world.remains,world.crates,world.exitDecor,game.combat.fallenEnemies]){
      for(const entity of group)add(entity)
    }
    for(const crate of world.crates)container(crate,'crate',crate.inventory)
    world.players=Object.create(null)
    check(data.players.length>=1)
    let participating=0
    for(const {actor:p,profile,input} of data.players){
      add(p)
      check(p.kind==='player'&&Number.isFinite(p.hp)&&p.hp>=0&&p.hp<=p.maxHp)
      if(!p.expeditionResult&&(p.hp>0||p.downed))check(++participating<=4)
      modules.entitiesPlayer.attachPlayer(p,profile??game.save.profile)
      Object.assign(p.input,input)
      container(p,'pack',p.inventory)
      if(p.equipment){
        container(p,'equipment',p.equipment)
        modules.entitiesPlayer.attachWeapons(p)
        check(p.weapon?.itemId===p.weaponId)
      }
      if(p.expeditionResult){
        check(p.expeditionResult.actorId===p.id&&p.expeditionResult.outcome==='success')
        Object.freeze(p.expeditionResult.loot)
        Object.freeze(p.expeditionResult)
      }
      world.players[p.id]=p
    }
    game.localPlayerId=data.localPlayerId
    check(game.player)
    for(const {actor:p,harvesting:h} of data.players){
      p.lootTarget=reference(p.lootTarget)
      if(p.reviving)p.reviving.target=reference(p.reviving.target)
      Object.assign(p.harvesting,{target:reference(h.target),reserved:reference(h.reserved),
        progress:h.progress,requestedTargetId:h.requestedTargetId})
    }
    modules.systemsContainers.restoreInstances(containers,data.nextInstanceId)

    // A dead enemy and its corpse share an ID but are distinct pellet hit targets.
    function victim(kind,id){
      const target=entities.get(id)
      if(target?.kind===kind)return target
      check(kind==='enemy'&&index(id)&&id<world.nextEntityId)
      return {id,kind}
    }
    const volleys=game.combat.volleys.map(entries=>new Map(entries.map(([kind,id,n])=>[victim(kind,id),n])))
    delete game.combat.volleys
    for(const shot of game.combat.shots){
      if(shot.aim)shot.aim.enemy=victim('enemy',shot.aim.enemy)
      if(shot.target)shot.target.body=victim('corpse',shot.target.body)
      if(shot.volley!=null){
        check(index(shot.volley)&&volleys[shot.volley])
        shot.volley=volleys[shot.volley]
      }
    }
  }

  function decode(packet,base){
    check(packet?.version===version&&typeof packet.payload==='string'&&checksum(packet.payload)===packet.checksum)
    const data=JSON.parse(packet.payload)
    const {world:w,save}=data
    check(!['players','roads','lakes','radiationZones'].some(key=>Object.hasOwn(w,key)))
    check(index(w.tick)&&packet.tick===w.tick&&packet.mapId===w.id&&index(w.nextEntityId)&&
      ['active','closed'].includes(w.status)&&save.version===Ashfall.saveVersion&&Number.isFinite(data.time)&&data.time>=0)
    const {region,seed}=w
    const fresh=base?null:Ashfall.createSimulation({region,seed})
    const game=fresh?.game??Ashfall.createSimulationState()
    const settings=Ashfall.normalizeSave({}).settings
    settings.fireModes=save.fireModes
    game.save=Ashfall.createSaveState({version:save.version,profile:save.profile,settings,
      world:{...save.world,locations:Object.create(null)}})
    const modules=fresh?.modules??Ashfall.createSimulationModules(game)
    if(base)modules.worldMaps.beginExpedition(region,seed)
    for(const key of ['id','type','definitionId','generatorVersion','region','seed','width','height']){
      check(w[key]===game.world[key]&&(!base||w[key]===base[key]))
    }
    if(base){
      // A delayed correction must never reopen an already settled participant.
      for(const player of Object.values(base.players)){
        if(player.expeditionResult)check(data.players.some(({actor})=>actor.id===player.id&&actor.expeditionResult))
      }
      const {roads,lakes,radiationZones}=base
      Object.assign(game.world,structuredClone({roads,lakes,radiationZones}))
    }
    Object.assign(game.world,w)
    Object.assign(game.mission,{time:data.time,active:w.status==='active'})
    game.random=data.random
    game.environment=data.environment
    game.environment.weather=modules.worldClimate.regionWeather()
    game.combat=data.combat
    restoreEntities(game,modules,data)
    modules.systemsFire.restore(data.fire)
    modules.coreEvents.restoreSequence(data.sequence)
    const handles=modules.coreCommandQueue.restore(data.queue)
    modules.worldSpatial.reset()
    restoredAt.set(game,w.tick)
    return {game,modules,handles}
  }

  Object.assign(Ashfall,{stateChecksum:checksum,createCoreSnapshots,restoreSimulation:packet=>decode(packet)})
})(window.Ashfall)
