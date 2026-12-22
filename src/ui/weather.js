(function (Ashfall) {
  'use strict'

  const { weatherOptions, manualSpeeds } = Ashfall

  function createUiWeather(game, modules, env) {
    function airReadings(a){
     const i=Math.round(a.direction/45)%8
     const trend=a.trend>3?'↑↑':a.trend>.5?'↑':a.trend< -3?'↓↓':a.trend< -.5?'↓':'→'
     return {
      temp:Math.round(a.temp)+' °C',humidity:Math.round(a.humidity)+' %',
      pressure:Math.round(a.pressure)+' hPa '+trend,
      from:['S','SV','V','JV','J','JZ','Z','SZ'][i],
      arrow:['↓','↙','←','↖','↑','↗','→','↘'][i],
      speed:Math.round(a.speed)+' km/h'
     }
    }

    function airPanel(a,detail=false){
     const v=airReadings(a)
     const fog=a.fog>.12?' · Hmla':''
     const extra=detail?'<span>Smer od '+v.from+' · '+Math.round(a.direction)%360+'°</span><span>Nárazy '+Math.round(Math.max(a.speed,a.peak))+' km/h</span>'+
      '<span>Rosný bod '+Math.round(modules.worldClimate.dewPoint(a))+' °C</span><span>Zmena tlaku '+(a.trend>0?'+':'')+a.trend.toFixed(1).replace('.',',')+' hPa/h</span>':''
     return '<div class="airPanel"><span>Teplota <em>'+v.temp+'</em></span><span>Vlhkosť <em>'+v.humidity+'</em>'+fog+'</span><span>Tlak <em>'+v.pressure+'</em></span><span>Vietor <em>'+v.from+' '+v.arrow+' '+v.speed+'</em></span>'+extra+'</div>'
    }

    function weatherMenu(){
     modules.coreInput.resetInput()
     const selection=modules.worldClimate.currentConditions(modules.worldClimate.regionWeather())
     const groups=Object.entries(weatherOptions).map(([key,options])=>{
      const title={cloud:'Oblačnosť',rain:'Zrážky',wind:'Vietor'}[key]
      const choices=options.map((name,i)=>{
       const icon='<canvas aria-hidden="true" width="18" height="18" id="sky-'+key+i+'"></canvas>'
       return '<button aria-pressed="'+(selection[key]===i)+'" data-action="chooseWeatherPart '+key+' '+i+'">'+icon+name+'</button>'
      })
      return '<fieldset class="weatherOptions"><legend>'+title+'</legend>'+choices.join('')+'</fieldset>'
     })
     const admin=game.mission.active&&game.mission.adminProfile
     const time=admin?'<label class="adminTime">Čas výpravy <output id="timeLabel">'+modules.coreClock.clockText()+'</output><input id="adminTime" type="range" min="0" max="1439" step="1" value="'+Math.floor(game.save.world.minutes)+'"></label>':''
     modules.uiDialogs.modal('Počasie','<div class="weatherMenu">'+time+airPanel(modules.worldClimate.regionWeather().air,true)+modules.uiDialogs.button(game.environment.overrides[game.mission.region]?'Automatické počasie':'✓ Automatické počasie',game.mission.active?'chooseWeatherPart auto':'chooseWeather -1',true,game.environment.overrides[game.mission.region]?'':'chosen')+groups.join('')+'</div>')
     if(admin)game.ui.query('#adminTime').oninput=e=>{
      const minutes=Number(e.target.value)
      const delta=2*(minutes-game.save.world.minutes)
      game.save.world.minutes=minutes
      // Rebase weather timers without simulating the hours skipped by the slider.
      for(const state of new Set([...game.save.world.climates,...game.environment.overrides])){
       if(!state)continue
       state.at=modules.coreClock.worldSeconds()
       state.since+=delta
       state.next+=delta
      }
      game.ui.query('#timeLabel').textContent=modules.coreClock.clockText()
      modules.uiStation.stats()
      modules.coreLoop.drawFrame()
     }
     for(const [key,options] of Object.entries(weatherOptions)){
      options.forEach((_,i)=>modules.uiIcons.weatherIcon(game.ui.query('#sky-'+key+i).getContext('2d'),key,i,0,0,2))
     }
    }

    function chooseWeatherPart(key,value){
     chooseWeather(key==='auto'?-1:{...modules.worldClimate.currentConditions(modules.worldClimate.regionWeather()),[key]:value})
     weatherMenu()
    }

    function chooseWeather(type){
     if(type===-1)game.environment.overrides[game.mission.region]=null
     else{
      const at=modules.coreClock.worldSeconds()
      game.environment.overrides[game.mission.region]={type,previous:type,since:at-30,next:Infinity,at,
       snow:modules.worldClimate.weatherParts(type).rain===3?1:0,wetness:modules.worldClimate.regionWeather().wetness,air:{...game.save.world.climates[game.mission.region].air}}
      const a=game.environment.overrides[game.mission.region].air
      a.speed=a.gust=a.peak=manualSpeeds[modules.worldClimate.weatherParts(type).wind]
      a.fog=modules.worldClimate.weatherParts(type).wind===3?1:0
     }
     game.ui.dialog.close()
     if(!game.mission.active){modules.uiStation.home();return}
     modules.systemsExpedition.useRegionWeather()
     game.environment.tracks=[];game.environment.lastStep={x:game.player.x,y:game.player.y}
     modules.coreLoop.drawFrame()
    }

    function weatherLabel(selection,key){
     if(key==='wind'&&selection.wind===4&&selection.rain===3)return 'Fujavica'
     return weatherOptions[key][selection[key]]
    }

    function showRegionWeather(){
     game.ui.query('#regionAir').innerHTML=airPanel(modules.worldClimate.regionWeather().air)
     const selection=modules.worldClimate.currentConditions(modules.worldClimate.regionWeather())
     for(const key of Object.keys(weatherOptions)){
      const ctx=game.ui.query('#region-'+key).getContext('2d')
      ctx.clearRect(0,0,18,18)
      modules.uiIcons.weatherIcon(ctx,key,selection[key],0,0,2)
      game.ui.query('#region-'+key+'-name').textContent=weatherLabel(selection,key)
     }
    }

    return {
      airReadings,
      airPanel,
      weatherMenu,
      chooseWeatherPart,
      chooseWeather,
      weatherLabel,
      showRegionWeather
    }
  }

  Object.assign(Ashfall, { createUiWeather })
})(window.Ashfall)
