(function (Ashfall) {
  'use strict'

  const { clamp, weaponDefinitions, viewScale, viewW, viewH, ix, iy } = Ashfall
  const mosin=weaponDefinitions.mosin

  // Keep the lens on the canvas. The mouse can travel beyond its rim to pan.
  function lensCenter(game,p=game.player){
   const scope=p.weapons.mosin.scope,mouse=p.input.mouse
   const margin=mosin.radius+6
   const axis=(value,size,sway)=>Math.round(clamp(clamp(value*viewScale,margin+6,size-margin-6)+sway,margin,size-margin))
   return {
    x:axis(mouse.x,viewW,scope.x+4*(scope.kick||0)),
    y:axis(mouse.y,viewH,scope.y-15*(scope.kick||0))
   }
  }

  function sightPoint(game,p=game.player){
   const mouse=p.input.mouse
   if(p.weaponId!=='mosin'||!p.weapon.scope.fade)return {x:mouse.x*viewScale,y:mouse.y*viewScale}
   const {x,y}=lensCenter(game,p)
   return {x:x+Math.round(p.weapon.scope.panX),y:y+Math.round(p.weapon.scope.panY)}
  }

  function panAxis(value,pointer,size,limit,origin,min,max,dt){
   const edge=mosin.radius+12+size*.07
   const speed=clamp((pointer-clamp(pointer,edge,size-edge))/edge,-1,1)
   return clamp(value+speed*dt*210,Math.max(-limit,min-origin),Math.min(limit,max-origin))
  }

  // Offsets are measured in world canvas pixels, before optical magnification.
  function updateScope(game,dt,p=game.player){
   const mouse=p.input.mouse,keys=p.input.keys,w=p.weapons.mosin,s=w.scope
   const aiming=p.weaponId==='mosin'&&mouse.aiming&&!w.boltReleased&&!(p===game.player&&game.navigation.mapOpen)&&!w.reload&&!w.bolt&&!w.drawTime&&!keys.KeyG&&!p.harvesting.progress
   s.enter=aiming?(s.enter||0)+dt:0
   s.kick=aiming?Math.max(0,(s.kick||0)-dt*3.2):0
   s.fade=aiming?Math.min(1,s.fade+dt/.15):0
   if(aiming){
    s.panX=panAxis(s.panX,mouse.x*viewScale,viewW,mosin.panWidth,ix(p),-game.world.height,game.world.width,dt*s.fade)
    s.panY=panAxis(s.panY,mouse.y*viewScale,viewH,mosin.panHeight,iy(p),0,(game.world.width+game.world.height)/2,dt*s.fade)
   }else s.panX=s.panY=0
   s.recovery=Math.max(0,s.recovery-dt)
   if(!aiming||!keys.ShiftLeft||s.recovery)s.held=0
   else if((s.held+=dt)>=3){
    s.recovery=3
    s.held=0
   }
   s.steady=s.held>0
   const fatigue=s.recovery/3
   const tremor=w.boltPending?0:fatigue
   const strength=s.steady?1-clamp(s.held/.13,0,1):1+2*fatigue+2*tremor
   const t=game.mission.time
   const settle=aiming?clamp((.48-s.enter)/.33,0,1)**2:0
   s.x=strength*(7*settle+s.fade*(3.4*Math.sin(2.1*t)+1.2*Math.sin(4.7*t)+tremor*Math.sin(9*t)))
   s.y=strength*(-5*settle+s.fade*(2.5*Math.cos(2.8*t)+1.5*Math.sin(1.3*t)+tremor*Math.cos(8*t)))
  }

  function startMosinLoad(w,alreadyOpen=false){
   w.clipLoad=w.ammo===0
   w.reloadDuration=w.clipLoad?mosin.clipReloadTime:mosin.reloadTime
   w.reload=w.reloadDuration*(alreadyOpen?.78:1)
   w.scope.fade=0
   w.queueReload=false
  }

  function updateMosinLoad(game,modules,dt,p=game.player){
   const w=p.weapon,keys=p.input.keys
   const before=1-w.reload/w.reloadDuration
   w.reload=Math.max(0,w.reload-dt)
   const progress=1-w.reload/w.reloadDuration
   const crossed=at=>before<at&&progress>=at
   if(crossed(.21))modules.coreEvents.emit('mosinAction',{actorId:p.id,action:'open'})
   if(crossed(mosin.clipSeat)){
    if(modules.systemsWeapons.loadRounds(p,w.clipLoad?mosin.capacity:1))
     modules.coreEvents.emit('mosinAction',{actorId:p.id,action:'clip'})
   }
   // Repeat only the hand movement, keeping the bolt open between rounds.
   if(crossed(.68)&&keys.KeyR&&w.ammo<mosin.capacity&&modules.systemsWeapons.hasAmmo(p))w.reload+=.42*w.reloadDuration
   if(crossed(.91))modules.coreEvents.emit('mosinAction',{actorId:p.id,action:'close'})
  }

  function cycleBolt(game,modules,dt,p=game.player){
   const w=p.weapon
   if(w.hipHop>0)w.hipHop=Math.max(0,w.hipHop-dt)
   if(w.boltPending&&(!p.input.mouse.aiming||w.boltReleased)){
    w.boltReleased=false
    w.boltPending=false
    w.bolt=mosin.boltTime
   }
   if(!w.bolt)return
   const before=w.bolt
   w.bolt=Math.max(0,before-dt)
   const eject=mosin.boltTime*.57
   if(before>eject&&w.bolt<=eject){
    modules.coreEvents.emit('mosinAction',{actorId:p.id,action:'open'})
    if(p===game.player)modules.systemsParticles?.ejectShell()
   }
   if(w.queueReload&&w.bolt<=mosin.boltTime*.52&&before>mosin.boltTime*.48){
    w.queueReload=false
    if(!modules.systemsWeapons.hasAmmo(p))return
    w.bolt=0
    startMosinLoad(w,true)
    modules.coreEvents.emit('weaponReloadStarted',{actorId:p.id,weaponId:'mosin',reloadType:'clip',duration:w.reload})
    return
   }
   const close=mosin.boltTime*.23
   if(before>close&&w.bolt<=close)modules.coreEvents.emit('mosinAction',{actorId:p.id,action:'close'})
   if(!w.bolt&&w.queueReload){
    w.queueReload=false
    modules.systemsWeapons.beginReload(undefined,p)
   }
  }

  Object.assign(Ashfall, { lensCenter, sightPoint, updateScope, startMosinLoad, updateMosinLoad, cycleBolt })
})(window.Ashfall)
