(function (Ashfall) {
  'use strict'

  function worldSecondsAt({day,minutes}){
    return ((day-1)*1440+minutes)*2
  }

  function createCoreClock(game, modules, env) {
    function clockText(minutes=game.save.world.minutes){
     const n=Math.floor(minutes)
     return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
    }

    function advanceClock(seconds){
     const old=Math.floor(game.save.world.minutes)
     const total=game.save.world.minutes+seconds/2
     game.save.world.day+=Math.floor(total/1440)
     game.save.world.minutes=total%1440
     const refreshWeather=modules.worldClimate.advanceRegions(worldSeconds())
     if(!game.mission.active&&refreshWeather)modules.uiWeather.showRegionWeather()
     if(old!==Math.floor(game.save.world.minutes)){
      modules.coreEvents.emit('clockMinuteChanged',{checkpoint:Math.floor(old/10)!==Math.floor(game.save.world.minutes/10)})
     }
    }

    function sleepUntil(hour){
     if(game.mission.active)return
     let minutes=hour*60-game.save.world.minutes
     if(minutes<=0)minutes+=1440
     advanceClock(minutes*2)
     game.ui.dialog.close()
     const saved=modules.coreStorage.persist()
     modules.uiStation.home(saved?'Prebudenie · deň '+game.save.world.day+' · '+clockText():undefined)
    }

    function darkness(){
     const h=game.save.world.minutes/60
     const t=Math.max(0,Math.min(1,(Math.abs(h-12.5)-5)/2.5))
     return .81*t*t*(3-2*t)
    }

    function worldSeconds(){
     return worldSecondsAt(game.save.world)
    }

    return {
      clockText,
      advanceClock,
      sleepUntil,
      darkness,
      worldSeconds
    }
  }

  Object.assign(Ashfall, { createCoreClock, worldSecondsAt })
})(window.Ashfall)
