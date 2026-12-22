(function (Ashfall) {
  'use strict'

  const { professions } = Ashfall

  function createUiDialogs(game, modules, env) {
    function button(txt,action,ok=true,cl=''){return '<button class="'+cl+'" data-action="'+action+'" '+(ok?'':'disabled')+'>'+txt+'</button>'}

    function sleepMenu(){
     const choices=Array.from({length:24},(_,i)=>button(modules.coreClock.clockText(i*60),'sleepUntil '+i+'',true,'slim'))
     modal('Spánok · '+modules.coreClock.clockText(),'<p>Vyber hodinu prebudenia. Ak už dnes bola, zobudíš sa zajtra.</p><div class="hours">'+choices.join('')+'</div>')
    }

    function skillsMenu(){
     const rows=professions.map((name,i)=>{
      const progress=modules.systemsHarvesting.rank(i)===5?'MAX':game.save.profile.practice[i]%5+'/5'
      return '<div class="row"><b>'+name+' · '+modules.systemsHarvesting.rank(i)+'/5</b><em>'+modules.systemsHarvesting.chance(i)+' %</em><small>'+progress+'</small></div>'
     })
     modal('Zručnosti',rows.join('')+'<p>Každých päť dokončených zberov zvýši úroveň. Skúsenosti zostávajú aj po páde. Baníctvo platí pre kameň aj rudu.</p><p>Malé zdroje dajú 1–2 kusy, stredné 2–4 a veľké 3–6. Z debny môžeš získať 1–3 kusy šrotu. Každý kus navyše má uvedenú šancu osobitne. Čo sa nezmestí do batoha, stratíš.</p>')
    }

    let position
    function placeWindow(x,y){
     const dlg=game.ui.dialog
     const left=Math.max(0,Math.min(x,env.window.innerWidth-dlg.offsetWidth))
     const top=Math.max(0,Math.min(y,env.window.innerHeight-dlg.offsetHeight))
     position={left,top}
     dlg.style.setProperty('--panel-x',left+'px')
     dlg.style.setProperty('--panel-y',top+'px')
     dlg.classList.add('placed')
    }

    function enableDrag(){
     const dlg=game.ui.dialog,bar=dlg.querySelector?.('.fieldTitle')
     if(!bar)return
     if(position)placeWindow(position.left,position.top)
     bar.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return
      const rect=dlg.getBoundingClientRect()
      const dx=e.clientX-rect.left,dy=e.clientY-rect.top
      bar.setPointerCapture(e.pointerId)
      bar.onpointermove=move=>{
       if(move.pointerId===e.pointerId)placeWindow(move.clientX-dx,move.clientY-dy)
      }
      bar.onlostpointercapture=()=>{bar.onpointermove=null}
     }
    }

    env.window.addEventListener?.('resize',()=>{
     if(position&&game.ui.dialog.open&&game.ui.dialog.classList.contains('placed'))placeWindow(position.left,position.top)
    })

    function modal(title,body){
     const dlg=game.ui.dialog
     const field=game.mission.active&&(title==='Pauza'||title==='Počasie')
     dlg.className=field?'fieldPanel':''
     const header=field?'<h2 class="fieldTitle">'+title+'<span aria-hidden="true"></span></h2>':'<h2>'+title+'</h2>'
     dlg.innerHTML=header+body+button('Späť','close')
     if(!dlg.open)dlg.showModal()
     if(field)enableDrag()
    }

    function help(){modal('Ako prežiť v opare','<p>Oprav tri časti vysielača. Šípkami vyber oblasť podľa úlohy. Každá výprava má inú mapu.</p><p>Tab otvorí alebo zavrie batoh. Predmety môžeš presúvať a zoradiť podľa názvu alebo ceny.</p><p>Pohyb WASD, beh Shift. Ľavým tlačidlom strieľaš. Drž pravé tlačidlo pre presnejšiu streľbu. Pri mierení chodíš pomalšie. Klávesom 1 vyberieš pištoľ, klávesom 2 brokovnicu a klávesom 3 M4A1. Kláves 4 vyberie Mosin-Nagant. Drž pravé tlačidlo pre optiku. Pri okraji obrazovky posúvaš výhľad, ľavý Shift ustáli optiku na 3 sekundy. Pri dlhšom držaní sa ruka na 3 sekundy roztrasie. Stred kríža na nepriateľovi znamená okamžitý zásah za 5 bodov. Po výstrele pusť pravé tlačidlo pre pohyb záveru. R vloží jeden náboj, podržaním R doplníš ďalšie. Prázdny Mosin sa nabíja päťnábojovým pásikom. Kláves 5 vyberie MP5. B cyklicky prepína jednotlivé výstrely, dávku troch a automatickú streľbu. Pri M4A1 prepína B jednotlivé výstrely a automatickú streľbu pri držaní spúšte. B pri pištoli prepína jednu strelu a dávku troch na kliknutie. Prázdnu zbraň nabi klávesom R. Brokovnicu môžeš nabiť aj čiastočne. X prepína granát a molotov. Podrž G, namier myšou a pusť G. Granát vybuchne o 3 sekundy. Q počas prípravy zruší hod, inak prepne na predošlú zbraň. F prepína lampu, H lieči, J doplní sýtosť.</p><p>Debny a nepriateľov vidíš len v zornom poli 90° podľa smeru myši. Na mape sa nezobrazujú. Pri pohľade na blízku debnu stlač E. Prejdené miesta na mape zostanú svetlejšie. Vyhni sa fialovej pôde s poletujúcimi časticami. M otvorí a zatvorí mapu. Klikni pre pridanie alebo odstránenie bodu. Hra pokračuje aj na mape. V zelenom kruhu vydrž 3 sekundy. Pri páde stratíš nálezy z výpravy. P pozastaví hru. F10 prepína celú obrazovku. Esc zatvorí menu alebo pozastaví hru.</p><p>Pri strome alebo skale podrž V a stoj na mieste. Medené žily označujú rudu. Drevo, kameň a rudu využiješ v dielni. Modré štvorce na mape sú stanice. Kláves T otvorí test počasia. Automatické počasie sa mení počas výpravy. Sivá hmla je neškodná.</p><p>V dielni označ vylepšenia cez Sledovať. Mapa zvýrazní najbližšie potrebné zdroje. Počty zohľadňujú sklad aj batoh.</p><p>Prebytky predaj v sklade. Postup sa ukladá v tomto prehliadači.</p>')}

    function missionAmbienceControl(){
     const checked=game.save.settings.missionAmbienceMuted===true?'':'checked'
     return `<label class="audioOption"><input type="checkbox" data-action="toggleMissionAmbience" ${checked}> Podmaz výpravy</label>`
    }

    function death(returnHome){
     const dlg=game.ui.dialog
     dlg.className='fieldPanel death'
     dlg.innerHTML='<div class="fieldTitle">Koniec výpravy<span aria-hidden="true"></span></div>'+
      '<div class="outcome"><strong>Zomrel si</strong><p>Nálezy zostali v pásme.</p></div>'+
      '<button type="button">Návrat do stanice</button>'
     dlg.oncancel=e=>e.preventDefault()
     dlg.querySelector('button').onclick=()=>{
      dlg.oncancel=null
      dlg.close()
      returnHome()
     }
     if(!dlg.open)dlg.showModal()
    }

    function pause(){
     if(game.mission.loading||!game.mission.active||game.ui.dialog.open)return
     modules.coreInput.resetInput()
     modal('Pauza',
      '<div class="fieldKeys"><div><b>WASD</b> Pohyb <b>Shift</b> Beh</div><div><b>Ľavé</b> Streľba <b>Pravé</b> Mierenie</div><div><b>1–5</b> Zbrane <b>R</b> Nabiť <b>B</b> Režim</div><div><b>Q</b> Predošlá zbraň alebo zrušenie hodu</div><div><b>X</b> Granát / molotov <b>G</b> Hod</div><div><b>E</b> Zbierať <b>V</b> Ťažiť <b>Tab</b> Batoh</div><div><b>H</b> Liečba <b>J</b> Jedlo <b>F</b> Lampa</div><div><b>M</b> Mapa <b>L</b> Blesk <b>F10</b> Celá obrazovka</div></div>'+
      '<details><summary>Výbava a mapa</summary><p>1 Pištoľ · 2 Brokovnica · 3 M4A1 · 4 Mosin-Nagant · 5 MP5. Ľavý Shift ustáli optiku. Pri brokovnici B ukáže hranice priehľadnosti.</p><p>Svetlé miesta si už preskúmal. Zelený kruh označuje odchod. Kliknutím pridáš alebo odstrániš bod. Hra pokračuje aj na mape.</p></details>'+
      '<p>'+missionAmbienceControl()+'</p>'+
      button(game.mission.adminProfile?'T · Počasie a čas':'T · Počasie','weatherMenu')+'<p></p>'+
      button('Vzdať výpravu a stratiť nálezy','abandon')+'<p></p>')
     game.ui.dialog.classList.add('pauseMenu')
    }

    return {
      death,
      button,
      sleepMenu,
      skillsMenu,
      modal,
      help,
      missionAmbienceControl,
      pause
    }
  }

  Object.assign(Ashfall, { createUiDialogs })
})(window.Ashfall)
