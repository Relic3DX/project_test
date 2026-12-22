(function(Ashfall){
  'use strict'

  const hz=60
  const toTicks=ms=>ms*hz/1000
  const whole=value=>Math.floor(value+1e-7)
  const {lateTicks,channel}=Ashfall.commandProtocol

  // Only elapsed times cross the clock boundary. A refresh echoes a client
  // timestamp at the exact authority tick used to construct the response.
  function createCoopTime(clock){
    let tick=0,offset,delay=0,lastSync=-Infinity,lastProbe=-Infinity
    const now=()=>clock?.now?.()
    function estimate(){
      if(offset===undefined)return tick
      return Math.max(tick,Math.min(tick+lateTicks*2,toTicks(now())+offset))
    }
    function observe(step,stamp){
      tick=step
      const local=now()
      if(!Number.isFinite(local))return
      if(Number.isFinite(stamp))sync(step,stamp)
      if(offset===undefined||toTicks(local)+offset>tick+lateTicks*2||toTicks(local)+offset<tick-1){
        offset=tick-toTicks(local)
      }
    }
    function sync(step,stamp){
      const local=now()
      if(!Number.isSafeInteger(step)||step<0||!Number.isFinite(stamp)||!Number.isFinite(local)||
         stamp>local||stamp<=lastSync||local-stamp>1000)return
      const sample=Math.min(lateTicks,toTicks(local-stamp)/2)
      const weight=lastSync===-Infinity?1:.25
      delay+=(sample-delay)*weight
      const target=step+sample-toTicks(local)
      offset=offset===undefined||weight===1?target:offset+Math.max(-.25,Math.min(.25,target-offset))
      lastSync=stamp
    }
    function probe(){
      const local=now()
      if(!Number.isFinite(local)||local-lastSync<2000||local-lastProbe<500)return
      lastProbe=local
      return local
    }
    return {observe,estimate,now,sync,probe,commandTick:()=>whole(estimate())+1,get delay(){return delay}}
  }

  function blendPosition(a,b,t,x,y,u,v,withFrame=false){
    const snap=b-a>12||Math.hypot(u-x,v-y)>36
    const point=snap?{x:u,y:v}:{x:x+(u-x)*t,y:y+(v-y)*t}
    if(withFrame)point.frame=snap?{from:b,to:b,t:1}:{from:a,to:b,t}
    return point
  }

  function createCoopMotion(actorId,time,map){
    // Isolated seeded geometry. Never advance this copy's world, combat, AI or rewards.
    const game=Ashfall.createSimulationState()
    game.save=Ashfall.normalizeSave({})
    const m=Ashfall.createSimulationModules(game)
    const w=m.worldMaps.beginExpedition(map.region,map.seed)
    if(map.generatorVersion!==w.generatorVersion||map.definitionId!==w.definitionId)throw new Error('Incompatible movement map')
    const actor=m.entitiesPlayer.spawnPlayer()
    const work=m.worldGenerator.generateMap({collisionOnly:true})
    while(!work.next().done){ /* same generator through obstacle placement */ }
    const obstacles=w.obstacles
    m.entitiesPlayer.equipPlayer(actor)
    m.worldMaps.activate()
    game.mission.active=true
    const commands=[],frames=[]
    let buffer=3,remoteTick=0,view
    let current,local,corrections=0,largest=0,offsetX=0,offsetY=0,correctedAt=0
    const active=p=>!p.extracted&&(p.hp>0||p.bleeding>0)
    function record(command){
      if(command.type!=='aim'&&(command.type!=='control'||command.control==='harvest'))return
      commands.push({...command,key:channel(command),due:command.tick+Math.round(time.delay)})
      commands.sort((a,b)=>a.due-b.due||a.sequence-b.sequence)
    }

    function predict(at){
      if(!active(local)||current.state.status==='closed')return {x:local.x,y:local.y}
      const {state,own}=current
      const end=Math.min(state.tick+lateTicks*2,whole(at)+Math.round(time.delay))
      Object.assign(actor,{x:local.x,y:local.y,hp:local.hp,energy:own.energy,tired:own.movement.tired,
        downed:local.bleeding>0,lootTarget:own.container})
      actor.input.keys={...own.movement.keys}
      actor.input.mouse.aiming=own.movement.aiming
      let i=0
      const applied=Object.create(null)
      for(w.tick=state.tick+1;w.tick<=end;w.tick++){
        while(i<commands.length&&commands[i].due<=w.tick){
          const cmd=commands[i++]
          if(cmd.sequence<=(applied[cmd.key]??0))continue
          applied[cmd.key]=cmd.sequence
          m.coreCommands.applyFrameCommand({type:cmd.type,actorId:actor.id,control:cmd.control,pressed:cmd.pressed})
        }
        const move=m.systemsMovement.readMovement(actor)
        if(!actor.downed)m.systemsSurvival.updateActorEnergy(actor,m.coreSimulation.stepSeconds,move.running)
        if(move.moving)m.systemsMovement.moveActor(actor,m.coreSimulation.stepSeconds,move)
      }
      return {x:actor.x,y:actor.y}
    }

    function position(at,p){
      const weight=Math.min(1,Math.max(0,1-(at-correctedAt)/6))
      if(!weight||(!offsetX&&!offsetY))return p
      const adjusted={x:p.x+weight*offsetX,y:p.y+weight*offsetY}
      return m.systemsMovement.canStand(adjusted)?adjusted:p
    }

    function accept(next,reset=false){
      if(reset)commands.length=0
      const {state,ack}=next,at=time.estimate()
      const prior=current&&predict(at)
      const before=prior&&position(at,prior)
      const older=local
      if(state.obstacleRanges!==current?.state.obstacleRanges){
        const ids=new Set()
        for(let i=0;i<state.obstacleRanges.length;i+=2){
          const from=state.obstacleRanges[i],to=state.obstacleRanges[i+1]
          for(const o of obstacles)if(o.id>=from&&o.id<=to)ids.add(o.id)
        }
        w.obstacles=obstacles.filter(o=>ids.has(o.id))
        w.crates=state.crates.map(([id,x,y])=>({id,x,y,kind:'crate'}))
      }
      w.craters=state.craters
      current=next
      local=state.players.find(p=>p.id===actorId)
      for(let i=commands.length-1;i>=0;i--){
        const cmd=commands[i]
        if(!ack||cmd.sequence<=ack.applied[cmd.key]||
           (cmd.pressed&&state.tick+1-cmd.tick>lateTicks&&!ack.pending.includes(cmd.sequence)))commands.splice(i,1)
      }
      // Hold one publication interval on a steady link. Add slack on late
      // updates or loss, then release it slowly rather than jumping forward.
      const gap=state.tick-(frames.at(-1)?.tick??state.tick)
      const late=Math.max(0,at-state.tick-time.delay,gap-3)
      buffer=Math.min(6,Math.max(3+late,buffer-.05))
      if(frames.at(-1)?.tick===state.tick)frames.pop()
      frames.push({tick:state.tick,players:state.players,enemies:new Map(state.enemies.map(e=>[e[0],e]))})
      if(frames.length>12)frames.shift()
      if(!before||!active(local)||!active(older)||state.status==='closed'||!!older.bleeding!==!!local.bleeding){
        offsetX=offsetY=0
        return
      }
      const after=predict(at)
      const distance=Math.hypot(prior.x-after.x,prior.y-after.y)
      if(distance<1e-6)return
      corrections++
      largest=Math.max(largest,distance)
      if(distance>12){offsetX=offsetY=0;return}
      correctedAt=at
      offsetX=before.x-after.x
      offsetY=before.y-after.y
    }

    function sample(options){
      const at=time.estimate(),latest=current.state
      remoteTick=latest.status==='closed'?latest.tick:Math.max(remoteTick,Math.min(latest.tick,at-time.delay-buffer))
      let right=frames.findIndex(f=>f.tick>=remoteTick)
      if(right<0)right=frames.length-1
      const b=frames[right],a=frames[Math.max(0,right-1)]
      const t=b===a?1:Math.max(0,(remoteTick-a.tick)/(b.tick-a.tick))
      view={from:a.tick,to:b.tick,tick:Math.max(a.tick,remoteTick)}
      const blend=(x,y,u,v)=>blendPosition(a.tick,b.tick,t,x,y,u,v)
      const players=[]
      for(const p of latest.players){
        if(p.id===actorId)continue
        const start=a.players.find(o=>o.id===p.id),end=b.players.find(o=>o.id===p.id)
        const linked=start&&end&&active(p)&&active(start)&&active(end)&&!!start.bleeding===!!p.bleeding
        const point=linked?
          blendPosition(a.tick,b.tick,t,start.x,start.y,end.x,end.y,options?.remoteFrames):
          {x:p.x,y:p.y}
        if(!linked&&options?.remoteFrames)point.frame={from:latest.tick,to:latest.tick,t:1}
        if(options?.clipRemotePlayers&&linked&&t>0&&t<1&&(point.x!==end.x||point.y!==end.y)){
          const edge=m.systemsMovement.outsideObstacles(point)
          if(edge===null){
            const useStart=t<.5,anchor=useStart?start:end,tick=useStart?a.tick:b.tick
            point.x=anchor.x
            point.y=anchor.y
            if(point.frame)point.frame={from:tick,to:tick,t:1}
          }else if(edge!==point){
            point.x=edge.x
            point.y=edge.y
          }
        }
        players.push({id:p.id,...point})
      }
      const enemies=latest.enemies.map(([id,x,y])=>{
        const start=a.enemies.get(id),end=b.enemies.get(id)
        return {id,...(start&&end?blend(start[1],start[2],end[1],end[2]):{x,y})}
      })
      // Only the local draw may look one fixed step ahead. Keep reconciliation,
      // remote interpolation and the Mosin view on the original timeline.
      const point=options?.nextMovementStep?predict(at+1):predict(at)
      return {tick:at,local:position(at,point),players,enemies}
    }

    return {record,accept,sample,get view(){return view},stats:()=>({corrections,largest,delayTicks:time.delay,bufferTicks:buffer})}
  }

  Object.assign(Ashfall,{createCoopTime,createCoopMotion,blendPosition})
})(window.Ashfall)
