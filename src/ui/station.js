(function (Ashfall) {
  'use strict'

  const { zones, regionLootIds, itemArt, itemDefinitions, itemIds, campaignTasks, weatherOptions, createRandom } = Ashfall

  function createUiStation(game, modules, env) {
    const { box, block, glow } = modules.isoPrimitives

    function art(){
     const rnd=createRandom(51)
     game.render.canvas.width=560;game.render.canvas.height=164
     box(0,0,560,164,'#243745')
     for(let i=0;i<1800;i++)box(rnd(560),rnd(164),rnd(33),1,'#73a8a82b')
     for(let i=0;i<3;i++)block(350,114-i*5,180-i*5,7,'#495f46','#55413d','#292d35')
     for(let i=0;i<2300;i++){
      let x=rnd(320)-160,y=(rnd()-.5)*(160-Math.abs(x))
      box(350+x,100+y,rnd(6),2,rnd()<.5?'#788447':'#324f43')
     }
     for(let i=0;i<54;i++)modules.renderProps.conifer(rnd(570),rnd(47)+6,32+rnd(50),rnd()<.16,undefined,rnd)
     for(let i=0;i<48;i++)modules.renderProps.conifer(rnd(273),58+rnd(135),40+rnd(70),rnd()<.22,undefined,rnd)
     for(let i=0;i<14;i++)modules.renderProps.conifer(456+rnd(63),62+rnd(46),40+rnd(48),rnd()<.24,undefined,rnd)
     game.render.context.save();game.render.context.translate(373,112);game.render.context.scale(1.15,1.15);modules.renderProps.cabin(0,0);game.render.context.restore()
     modules.renderProps.chest(316,113);modules.renderProps.chest(338,124);modules.renderProps.conifer(426,152,59,true,undefined,rnd);modules.renderProps.conifer(456,168,88,false,undefined,rnd)
     for(let i=0;i<8;i++)modules.renderProps.conifer(226+rnd(80),162+rnd(26),46+rnd(46),false,undefined,rnd)
     let shade=game.render.context.createLinearGradient(0,0,330,0)
     shade.addColorStop(0,'#081622eb');shade.addColorStop(.63,'#0e1c29b0');shade.addColorStop(1,'#11203200')
     box(0,0,560,164,shade)
     glow(329,64,130,'#ffb74c25')
     for(let i=0;i<66;i++)box(rnd(560),rnd(164),1,1,'#ffdc84')
    }

    function stats(){
     game.ui.query('#stats').innerHTML='Deň '+game.save.world.day+' · '+modules.coreClock.clockText()+' &nbsp; <strong>'+game.save.profile.cash+' Kr</strong>'
    }

    function stockCell(id){
     const amount=game.save.profile.stock[id],{name,price}=itemDefinitions[id]
     return `<div class="stockCell"><div><svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${itemArt[id]}</svg><b>${amount}</b></div>
     <span>${name}</span><button aria-label="Vybrať množstvo · ${name} za ${price} Kr/ks" data-action="sell ${id}" ${amount?'':'disabled'}>+${price} Kr</button></div>`
    }

    function openSale(itemId){
      const dialog=game.ui.dialog
      if(game.mission.active||game.mission.loading||dialog.open||!Ashfall.isStockItem(itemId))return
      const max=game.save.profile.stock[itemId]
      if(!max)return
      const {name,price}=itemDefinitions[itemId]
      dialog.className='sale'
      dialog.innerHTML=`<div class="saleTitle"><svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${itemArt[itemId]}</svg>
        <h2>Predaj · ${name}</h2><strong>${price} Kr / ks</strong></div>
        <div class="saleAmount"><div><b>Množstvo</b><div>
          <button aria-label="Ubrať kus">−</button>
          <input type="text" inputmode="numeric" aria-label="Počet na predaj" value="1">
          <b>/ ${max}</b><button aria-label="Pridať kus">+</button>
        </div></div>
        <input type="range" min="1" max="${max}" value="1" aria-label="Vybrať množstvo"></div>
        <button class="sellSelected"></button><button class="sellAll">Predať všetko · +${max*price} Kr</button>
        <button data-action="close">Späť</button>`
      const [minus,plus,selected,all]=dialog.querySelectorAll('button')
      const [field,slider]=dialog.querySelectorAll('input')
      function update(value){
        const valid=Number.isSafeInteger(value)&&value>=1&&value<=max
        selected.disabled=!valid
        selected.textContent=valid?'Predať '+value+' ks · +'+value*price+' Kr':'Zadaj počet od 1 do '+max
        if(valid)slider.value=value
      }
      function set(value){
        const amount=Math.max(1,Math.min(max,value))
        field.value=amount
        update(amount)
      }
      function sell(amount){
        if(!dialog.open||!selected.isConnected)return
        dialog.close()
        modules.coreCommands.execute({type:'sellItem',itemId,amount})
      }
      field.oninput=()=>update(/^\d+$/.test(field.value)?Number(field.value):NaN)
      field.onkeydown=e=>{if(e.key==='Enter'&&!selected.disabled){e.preventDefault();selected.click()}}
      slider.oninput=()=>set(slider.valueAsNumber)
      minus.onclick=()=>set(slider.valueAsNumber-1)
      plus.onclick=()=>set(slider.valueAsNumber+1)
      selected.onclick=()=>sell(Number(field.value))
      all.onclick=()=>sell(max)
      update(1)
      dialog.showModal()
    }

    function ammoCard({id,name,bundle,cost}){
      const guns=Object.values(Ashfall.weaponDefinitions).filter(w=>w.ammoId===id)
        .map(w=>/\d/.test(w.name)?w.name:w.name[0]+w.name.slice(1).toLowerCase()).join(', ')
      return `<div class="ammoCard"><div><svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${itemArt[id]}</svg>
        <div>${guns}<div>${name}</div></div></div>
        <button data-action="buyAmmo ${id}" aria-label="Kúpiť ${name} pre ${guns} · ${bundle} ks za ${cost} Kr" ${game.save.profile.cash<cost?'disabled':''}>
        <span>+${bundle} ks</span>${cost} Kr</button></div>`
    }

    function buyAmmo(itemId){
      if(!Object.hasOwn(Ashfall.ammunition,itemId)||game.mission.active||game.mission.loading)return
      const {name,bundle,cost}=Ashfall.ammunition[itemId]
      if(game.save.profile.cash<cost)return
      const note=game.ui.query('#note')
      note.textContent='V batohu nie je miesto na celé balenie.'
      if(modules.coreCommands.execute({type:'buyAmmo',itemId}))
        home(`Kúpené · ${name} · ${bundle} ks za ${cost} Kr. Vo výprave nabi zbraň klávesom R.`)
    }

    function stationMenu(s,t){
     const task=campaignTasks[t],done=!task
     const progress=done?100:Math.min(100,s.stock[task.itemId]*100/task.amount)
     const links=[['skills','Zručnosti','skillsMenu'],['sleep','Spánok','sleepMenu'],['weather','Počasie · '+(game.environment.overrides[game.mission.region]?'Vlastné':'Auto'),'weatherMenu'],['guide','Príručka','help']]
     return `<nav aria-label="Stanica">${links.map(([icon,name,action])=>modules.uiDialogs.button(modules.uiIcons.stationIcon(icon)+name,action)).join('')}
     <div class="stationAudio">
      <label class="audioOption"><input type="checkbox" data-action="toggleStationMusic" ${game.save.settings.stationMusicMuted===true?'':'checked'}> Hudba stanice</label>
      ${modules.uiDialogs.missionAmbienceControl()}
     </div></nav>
     <article class="trip">
     <h3>${modules.uiIcons.stationIcon('trip')}Výprava <small>0${game.mission.region+1} / 03</small></h3>
     <div class="row zone"><button aria-label="Predošlá oblasť" data-action="cycle 2">‹</button><h2>${zones[game.mission.region]}</h2><button aria-label="Ďalšia oblasť" data-action="cycle 1">›</button></div>
     <div class="regionWeather" aria-label="Počasie v oblasti">${Object.keys(weatherOptions).map(key=>`<span><canvas aria-hidden="true" id="region-${key}" width="18" height="18"></canvas><span id="region-${key}-name"></span></span>`).join('')}</div>
     <div id="regionAir"></div>
     <div class="row"><span>Riziko</span><strong class="risk${game.mission.region}">${['Nízke','Stredné','Vysoké'][game.mission.region]}</strong></div>
     <div class="row"><span>Korisť</span><b>${itemDefinitions[regionLootIds[game.mission.region]].name}</b></div>
     <div class="kit">Batoh <b>${modules.systemsInventory.capacity()} ks</b> · Liečivá <b>${Ashfall.countItem(s.pack??[],'medicine')}</b></div>
     ${modules.uiDialogs.button('Vyraziť &nbsp; →','start',true,'go')}
     ${modules.uiDialogs.button('Admin výprava · bez uloženia','start true',true,'adminTrip')}</article>
     <article>
     <h3>${modules.uiIcons.stationIcon('tower')}Vysielač <small>${t} / ${campaignTasks.length}</small></h3>
     <h2>${task?.name||'Signál obnovený'}</h2>
     <p>${done?'Údolie má spojenie so svetom. Ďalšie výpravy sú voľné.':'Oblasť · '+zones[t]}</p>
     <div class="row mission"><b>${done?'Úspešné návraty':itemDefinitions[task.itemId].name}</b><em>${done?s.wins:s.stock[task.itemId]+' / '+task.amount}</em></div>
     <div class="meter"><div style="width:${progress}%"></div></div>
     ${done?'':'<div class="row"><span>Odmena</span><strong>80 Kr</strong></div>'+modules.uiDialogs.button('Odovzdať','deliver',progress===100,'push')}</article>
     <div class="stationTrade"><article class="store"><h3>${modules.uiIcons.stationIcon('stock')}Sklad <button class="storageButton" data-action="storage">Tab · Batoh</button></h3>
     <div class="stockGrid">${itemIds.map(stockCell).join('')}</div>
     ${modules.uiDialogs.button('Vylepšenia &nbsp; +','shop',true,'push')}</article>
     <article class="market"><h3>${modules.uiIcons.stationIcon('market')}Obchod <small>Munícia do batoha</small></h3>
     <div class="ammoGrid">${Object.values(Ashfall.ammunition).map(ammoCard).join('')}</div></article></div>`
    }

    function showField(width,height){
      game.ui.query('main').className='playing'
      game.render.canvas.style.filter=''
      game.render.canvas.width=width
      game.render.canvas.height=height
      game.render.canvas.style.cursor='crosshair'
      game.ui.fpsDisplay.textContent='— FPS'
    }

    function showMissionLoading(admin){
      const main=game.ui.query('main')
      main.inert=true
      main.setAttribute('aria-busy','true')
      game.ui.query('#missionLoadingTitle').textContent=admin?'Načítavanie admin výpravy':'Načítavanie výpravy'
      game.ui.query('#missionLoadingRegion').textContent=zones[game.mission.region]
      setMissionProgress(0,'Príprava výpravy…')
      game.ui.query('#missionLoading').hidden=false
    }

    function setMissionProgress(percent,stage){
      const label=game.ui.query('#missionLoadingStage')
      if(label.textContent!==stage)label.textContent=stage
      game.ui.query('#missionLoadingPercent').textContent=percent+'%'
      game.ui.query('#missionLoadingBar').setAttribute('aria-valuenow',percent)
      game.ui.query('#missionLoadingFill').style.width=percent+'%'
    }

    function hideMissionLoading(){
      game.ui.query('#missionLoading').hidden=true
      const main=game.ui.query('main')
      main.inert=false
      main.removeAttribute('aria-busy')
    }

    function home(msg){
     game.ui.query('main').className='';game.render.canvas.style.cursor='';art()
     stats();game.render.canvas.style.filter="brightness("+(1-modules.coreClock.darkness()*.52)+")"
     if(msg)game.ui.query('#note').textContent=msg
     refreshGrid()
    }

    function refreshGrid(){
     const s=game.save.profile
     game.ui.query('#grid').innerHTML=stationMenu(s,s.task)
     modules.uiWeather.showRegionWeather()
    }

    function cycle(i){game.mission.region=(game.mission.region+i)%3;home()}

    return {
      art,
      stats,
      stockCell,openSale,buyAmmo,
      stationMenu,refreshGrid,
      home,
      showField,
      showMissionLoading,
      setMissionProgress,
      hideMissionLoading,
      cycle
    }
  }

  Object.assign(Ashfall, { createUiStation })
})(window.Ashfall)
