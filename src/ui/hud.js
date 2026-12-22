(function (Ashfall) {
  'use strict'

  const {
    viewW, viewH, dist, centerX, clamp, exitSeconds, weaponDefinition, weaponDefinitions, lensCenter, hudGlyphs, goalColors,
    pinColors, countdownDigits, itemDefinitions, materialIds, regionLootIds
  } = Ashfall
  const mosin=weaponDefinitions.mosin

  function createUiHud(game, modules, env) {
    const { box } = modules.isoPrimitives

    function hudBox(x,y,w,h,color){
     const left=Math.round(x*game.render.hudScale),top=Math.round(y*game.render.hudScale)
     game.render.hudContext.fillStyle=color
     game.render.hudContext.fillRect(left,top,Math.round((x+w)*game.render.hudScale)-left,Math.round((y+h)*game.render.hudScale)-top)
    }

    function hudText(text,x,y,color,size,align='left'){
     game.render.hudContext.font='bold '+Math.round(size*game.render.hudScale)+'px Consolas, monospace'
     game.render.hudContext.textAlign=align
     game.render.hudContext.fillStyle=color
     game.render.hudContext.fillText(text,Math.round(x*game.render.hudScale),Math.round(y*game.render.hudScale))
    }

    function hudAnchor(x,y){
     const dx=(game.render.hudCanvas.width-viewW*game.render.hudScale)*x
     const dy=(game.render.hudCanvas.height-viewH*game.render.hudScale)*y
     game.render.hudContext.setTransform(1,0,0,1,Math.round(dx),Math.round(dy))
    }

    function hudIcon(name,x,y,color){
     const rows=hudGlyphs[name]
     for(let j=0;j<7;j++)for(let i=0;i<7;i++){
      if(rows[j]&(64>>i))hudBox(x+i*2,y+j*2,2,2,color)
     }
    }

    function panel(x,y,w,h){
     hudBox(x+3,y,w-6,h,'#09171dee')
     hudBox(x,y+3,3,h-6,'#09171dee')
     hudBox(x+w-3,y+3,3,h-6,'#09171dee')
     hudBox(x+3,y,w-6,1,'#577379aa')
    }

    function keycap(key,x,y){
     hudText(key,x+(key.length>1?15:8),y+12,'#a4b9bf',12,'center')
    }

    function vitals(){
     if(game.mission.adminProfile){
      panel(166,10,60,21)
      hudText('ADMIN',196,25,'#84dec3',13,'center')
     }
     panel(10,10,150,62)
     const values=[game.player.hp,game.player.energy,game.player.food]
     const colors=['#ff846b','#82dfc4','#f4be69']
     values.forEach((value,i)=>{
      const y=17+i*18,color=value<20?'#ff775f':colors[i]
      hudIcon(['heart','bolt','food'][i],18,y,color)
      hudBox(39,y+4,81,6,'#34454b')
      hudBox(39,y+4,Math.round(value*.81),6,color)

      hudText(Math.ceil(value),152,y+12,value<20?color:'#f4f4e9',13,'right')
     })
    }

    function drawPlan(goal){
     const missing=materialIds.filter(id=>goal.left[id])
     panel(10,77,122,28+Math.max(1,missing.length)*16)
     hudIcon('target',18,83,'#ffb766')
     hudText(missing.length?'CHÝBA':'DIELŇA',39,95,'#ffca87',12)
     if(!missing.length)hudText('Nazbierané',18,112,'#8de2c2',13)
     missing.forEach((id,i)=>{
      hudText(itemDefinitions[id].name,18,112+i*16,goalColors[id],13)
      hudText(goal.left[id]+' ks',123,112+i*16,'#ecf1e8',13,'right')
     })
    }

    function conditions(){
     const selection=modules.worldClimate.currentConditions(game.environment.weather)
     panel(393,10,317,27)
     let x=400
     for(const key of ['cloud','rain','wind']){
      const index=selection[key]
      const size=Math.max(1,Math.round(game.render.hudScale*1.6))
      modules.uiIcons.weatherIcon(game.render.hudContext,key,index,Math.round(x*game.render.hudScale),Math.round(23.5*game.render.hudScale-4.5*size),size)
      const label=key==='rain'&&index===6?'Dážď + sneh':modules.uiWeather.weatherLabel(selection,key)
      hudText(label,x+20,28,'#e1eff0',12)
      x+=key==='rain'?108:98
     }
     if(game.environment.weather.air){
      const v=modules.uiWeather.airReadings(game.environment.weather.air)
      panel(365,41,126,26)
      const arrow=['→','↘','↓','↙','←','↖','↑','↗'][(8+Math.round(Math.atan2(game.environment.flow.y,game.environment.flow.x)*4/Math.PI))%8]
      hudText(v.temp,372,59,'#ffcb84',12)
      hudText(arrow+' '+v.speed,485,59,'#84dec3',12,'right')
     }
     panel(495,41,76,26)
     hudIcon('clock',502,47,'#94bebd')
     hudText(modules.coreClock.clockText(),522,59,'#fff5dc',14)
     const marked=game.navigation.pins.filter(Boolean).length
     panel(575,41,135,26+marked*17)
     hudIcon('exit',583,47,'#85e7bf')
     hudText('Odchod',603,59,'#85e7bf',13)
     if(game.world.exit)hudText(Math.round(dist(game.world.exit,game.player))+' m',701,59,'#c7ffe6',13,'right')
     let y=77
     game.navigation.pins.forEach((o,i)=>{
      if(!o)return
      hudText('Bod '+(i+1),584,y,pinColors[i],13)
      hudText(Math.round(dist(o,game.player))+' m',701,y,pinColors[i],13,'right')
      y+=17
     })
    }

    function fireMode(){
     const player=game.player,definition=weaponDefinition(player),mode=player.weapon.mode
     panel(487,341,110,20)
     keycap('B',491,343)
     for(let i=0;i<3;i++){
      const x=510+i*7
      const bright=i===0||mode!=='single'
      hudBox(x+1,345,3,2,bright?'#ffe487':'#8c783e')
      hudBox(x,347,5,8,bright?'#d79a29':'#695733')
      hudBox(x+1,347,2,7,bright?'#ffde56':'#a58a43')
      hudBox(x,356,5,1,bright?'#ffe877':'#90783e')
     }
     hudText(definition.modeLabels?.[mode]??mode.toUpperCase(),563,355,'#ffda99',12,'center')
    }

    function supplies(){
     const player=game.player,weapon=player.weapon,definition=weaponDefinition(player)
     panel(10,341,174,20)
     hudText(game.input.keys.KeyG?'G HOD  Q ZRUŠIŤ':game.player.grenade?'G GRANÁT  X VYMENIŤ':'G MOLOTOV  X VYMENIŤ',18,355,'#ffda99',12)
     panel(10,363,174,32)
     keycap('H',17,371);hudIcon('med',38,372,'#ff8b76');hudText(game.player.med,58,384,'#fff5df',15)
     keycap('J',76,371);hudIcon('food',97,372,'#f9c674');hudText(game.player.meal,117,384,'#fff5df',15)
     keycap('F',138,371);hudIcon('lamp',161,372,game.player.lamp?'#ffe481':'#74868c')
     hudAnchor(1,1)
     panel(487,363,110,32)
     keycap('TAB',494,371)
     const full=modules.systemsInventory.count()>=modules.systemsInventory.capacity()
     hudIcon('bag',531,372,full?'#ff915f':'#a7d6c9')
     hudText(modules.systemsInventory.count()+'/'+modules.systemsInventory.capacity(),589,384,full?'#ffae79':'#fff5df',14,'right')
     panel(601,363,109,32)
     keycap('R',608,371);hudIcon('pulse',630,372,'#ffbd68')
     panel(601,341,109,20)
     if(definition.action==='bolt'){
      panel(487,341,110,20)
      const hint=weapon.boltPending?'PUSŤ PTM':weapon.bolt?'ZÁVER':weapon.scope.recovery?'VÝDYCH':'Ľ SHIFT'
      hudText(hint,542,355,weapon.boltPending||weapon.scope.recovery?'#ff9867':'#a7d6c9',12,'center')
     }else if(definition.modes.length>1)fireMode()
     hudText(definition.slot+'  '+definition.name,609,355,'#ffda99',12)
     const capacity=definition.capacity
     const ammo=weapon.ammo>capacity?capacity+'+1':weapon.ammo+'/'+capacity
     hudText(weapon.reload&&definition.reloadType==='magazine'?'Dobíjam':ammo,702,384,weapon.ammo<=2?'#ff9867':'#fff5df',weapon.reload?12:15,'right')
     if(weapon.reload){
      hudBox(608,390,95,3,'#35494f')
      hudBox(608,390,Math.round(95*(1-weapon.reload/weapon.reloadDuration)),3,'#ffb35e')
     }
    }

    function hudMessage(text,y,color){
     const w=Math.min(292,Math.ceil(text.length*8.6)+22)
     panel(Math.floor((viewW-w)/2),y,w,25)
     hudText(text,centerX,y+17,color,13,'center')
    }

    function drawExitCountdown(){
     const progress=clamp(game.mission.extractionProgress/exitSeconds,0,1)
     const seconds=Math.max(1,Math.ceil(exitSeconds-game.mission.extractionProgress))
     game.render.context.save()
     game.render.context.resetTransform()
     game.render.context.translate(centerX,Math.round(viewH*.31))
     for(const {x,y,r,phase} of game.render.exitRing){
      let color=r<7.5?'#102923cc':'#0c1e20'
      if(r>=8&&r<=10){
       if(phase<progress)color='#29463e'
       else color=r<9?'#3cc780':y<0?'#aff7b1':'#79e99c'
      }
      box(x,y,3,3,color)
     }
     // Dark offset beneath the chunky numerals keeps them legible over smoke.
     for(const shadow of [true,false]){
      countdownDigits[seconds].forEach((row,j)=>{
       for(let i=0;i<7;i++)if(row&(64>>i)){
        const color=shadow?'#134733':j<2?'#e1ffbf':j<6?'#97f6a4':'#63de90'
        box(i*4-14,j*4-19+(shadow?3:0),4,4,color)
       }
      })
     }
     game.render.context.restore()
    }

    function aidPanel(player){
     const down=player.downed,work=player.reviving
     const helper=down?modules.systemsInteractions.reviverOf(player):player
     const helping=work||helper?.reviving
     const duration=Ashfall.interactionDefinitions.revive.seconds
     const color=helping?'#84dec3':'#ff8569'
     const progress=helping?helping.elapsed/duration:down.remaining/Ashfall.bleedSeconds
     const label=helping?'Oživovanie  ·  '+helping.elapsed.toFixed(1).replace('.',',')+' / '+duration+' s':
       'Vykrvácanie  ·  '+Math.ceil(down.remaining)+' s'
     const hint=work?'Drž E  ·  1 liečivo':helping?'Zostaň na mieste':'WASD  ·  Plazenie zrýchli stratu krvi'
     panel(242,344,236,53)
     hudText(label,centerX,361,color,14,'center')
     hudBox(252,367,216,5,'#40595c')
     hudBox(252,367,Math.round(216*clamp(progress,0,1)),5,color)
     hudText(hint,centerX,388,'#d3e4e6',11,'center')
    }

    function interaction(goal){
     const player=game.player
     if(player.downed||player.reviving)return aidPanel(player)
     if(player.hp<=0||player.expeditionResult)return
     if(game.world.cooperative){
      const target=modules.systemsInteractions.findTarget('revive')
      if(target){
       const busy=modules.systemsInteractions.reviverOf(target)
       return hudMessage(busy?'Prebieha oživovanie':player.med?'Drž E · Oživiť':'Chýba liečivo',367,'#84dec3')
      }
      const body=modules.systemsInteractions.findTarget('searchBody')
      if(body)return hudMessage(modules.systemsInventory.crateUser(body)?'Telo je obsadené':'E · Prehľadať telo',367,'#ffcf88')
     }
     const crate=modules.systemsInteractions.findTarget('openCrate')
     const full=modules.systemsInventory.count()>=modules.systemsInventory.capacity()
     if(game.mission.time<game.ui.tipUntil)hudMessage(game.ui.tip,309,'#ffe5ae')
     if(!game.harvesting.target&&!crate){
      if(game.mission.time<5&&game.mission.time>=game.ui.tipUntil&&env.document.documentElement.classList.contains('expanded'))hudMessage('M  Mapa   ·   Tab  Batoh',367,'#d7e8e4')
      return
     }
     if(full&&!crate){hudMessage('Plný batoh · Tab',367,'#ffad79');return}
     const id=game.harvesting.target?modules.systemsHarvesting.resource(game.harvesting.target):regionLootIds[game.mission.region]
     const missing=game.harvesting.target&&goal?goal.left[id]:0
     const actions=[]
     if(crate)actions.push(modules.systemsInventory.crateUser(crate)?'Debna je obsadená':'E  Otvoriť debnu')
     if(game.harvesting.target)actions.push('Drž V  '+itemDefinitions[id].name)
     panel(240,347,240,48)
     hudText(actions.join('   ·   '),centerX,364,'#ffcf88',actions.length>1?11:14,'center')
     if(!game.harvesting.target&&crate.lootState==='opened'){
      hudText('Predmety  '+crate.inventory.slots.filter(Boolean).length+' / '+crate.inventory.slots.length,centerX,381,'#d3e4e6',12,'center')
     }else if(game.harvesting.target||id==='scrap'){
      const info=modules.systemsHarvesting.harvestInfo(game.harvesting.target)
      const free=modules.systemsInventory.capacity()-modules.systemsInventory.count()
      const extra=missing?' · chýba '+missing:free<info.min+info.bonus?' · miesto '+free:''
      hudText(info.min+'–'+(info.min+info.bonus)+' ks · bonus '+info.percent+' %'+extra,centerX,381,'#d3e4e6',12,'center')
     }else hudText(itemDefinitions[id].name,centerX,381,'#d3e4e6',12,'center')
     if(game.harvesting.progress){
      hudBox(248,385,224,4,'#40595c')
      hudBox(248,385,Math.round(224*game.harvesting.progress),4,'#ffbf6b')
     }
    }

    function drawHud(){
     const width=game.render.canvas.clientWidth||viewW,ratio=env.window.devicePixelRatio||1
     const w=Math.round(width*ratio),h=Math.round((game.render.canvas.clientHeight||viewH)*ratio)
     if(game.render.hudCanvas.width!==w||game.render.hudCanvas.height!==h){
      game.render.hudCanvas.width=w;game.render.hudCanvas.height=h
     }
     game.render.hudScale=ratio*Math.min(width/viewW,Math.max(1,Math.min(1.45,width/940)))
     game.render.hudContext.resetTransform()
     game.render.hudContext.clearRect(0,0,w,h)
     modules.uiMap.drawNavigation()
     const goal=game.save.profile.tracked.length?modules.systemsEconomy.plan(modules.systemsInventory.totals()):null
     hudAnchor(0,0)
     vitals()
     if(goal)drawPlan(goal)
     hudAnchor(1,0)
     conditions()
     hudAnchor(0,1)
     supplies()
     if(game.mission.extractionProgress&&!game.player.reviving&&!game.player.downed)return
     hudAnchor(.5,1)
     interaction(goal)
    }

    function drawScope(){
     const g=game.render.context,c=game.render.canvas,p=game.player,s=p.weapon.scope
     const alpha=s.fade*s.fade*(3-2*s.fade)
     const zoom=1+(mosin.zoom-1)*alpha
     const {x,y}=lensCenter(game),r=mosin.radius
     g.save()
     g.resetTransform()
     g.translate(x,y)
     // Two-pixel steps keep both the optical mask and its rim on the pixel grid.
     function disc(radius){
      g.beginPath()
      for(let row=-radius;row<radius;row+=2){
       const width=2*Math.round(Math.sqrt(radius*radius-(row+1)**2)/2)
       g.rect(-width,row,2*width,2)
      }
     }
     function ring(radius,color){
      // Paint only the ends of each scanline, leaving the glass clear.
      for(let row=-radius;row<radius;row+=2){
       const w=2*Math.round(Math.sqrt(radius*radius-(row+1)**2)/2)
       const inner=2*Math.round(Math.sqrt(Math.max(0,(radius-2)**2-(row+1)**2))/2)
       g.fillStyle=color
       g.fillRect(-w,row,w-inner,2);g.fillRect(inner,row,w-inner,2)
      }
     }
     g.save()
     disc(r);g.clip()
     g.imageSmoothingEnabled=false
     g.drawImage(c,x+.5-r/zoom,y+.5-r/zoom,2*r/zoom,2*r/zoom,-r,-r,2*r,2*r)
     g.restore()
     g.globalAlpha=alpha
     disc(r);g.rect(-x,-y,viewW,viewH)
     g.fillStyle='rgba(0,0,0,.75)';g.fill('evenodd')
     ring(r+6,'#080e13');ring(r+4,'#58636a');ring(r+2,'#0c141b')
     ring(r,'#1b272d');ring(r-2,'#08111788')
     g.fillStyle='#080e10'
     for(let i=0;i<4;i++){
      g.fillRect(3,0,39,1);g.fillRect(25,-1,20,3)
      for(let k=1;k<=3;k++)g.fillRect(7*k,-2,1,5)
      g.rotate(Math.PI/2)
     }
     g.fillStyle='#ff623a';g.fillRect(-1,-1,2,2)
     const fatigue=s.recovery>0
     const barX=r+6+clamp(Math.floor((viewW-x-r-12)/2),-7,3)
     const height=Math.round(36*(1-(fatigue?s.recovery:s.held)/3))
     g.fillStyle='#091219';g.fillRect(barX,-20,6,40)
     g.fillStyle=fatigue?'#ff865d':'#84dec3'
     g.fillRect(barX+1,18-height,4,height)
     g.restore()
    }

    function drawCrosshair(){
     if(game.player.weaponId==='mosin'&&game.player.weapon.scope.fade)return drawScope()
     const x=Math.round(game.input.mouse.x),y=Math.round(game.input.mouse.y)
     const gap=Math.round(2+Math.min(16,game.player.weapon.spread*74)+game.player.weapon.kick*2)
     for(const d of [-1,1]){
      const offset=d<0?-gap-3:gap
      box(x+offset-1,y-1,6,3,'#10202ace')
      box(x-1,y+offset-1,3,6,'#10202ace')
      box(x+offset,y,4,1,'#fffce9')
      box(x,y+offset,1,4,'#fffce9')
     }
     box(x,y,1,1,'#fffce9')
    }

    return {
      hudBox,
      hudText,
      hudAnchor,
      hudIcon,
      panel,
      keycap,
      vitals,
      drawPlan,
      conditions,
      supplies,
      hudMessage,
      drawExitCountdown,
      interaction,
      drawHud,
      drawCrosshair
    }
  }

  Object.assign(Ashfall, { createUiHud })
})(window.Ashfall)
