(function (Ashfall) {
  'use strict'

  function createCoreLoop(game, modules, env) {
    const {stepSeconds,tick}=modules.coreSimulation

    function advanceSimulation(elapsed){
      if(modules.coreSimulation.paused()){game.loop.accumulator=0;return}
      game.loop.accumulator+=Math.min(.25,Math.max(0,elapsed))
      while(game.mission.active&&game.loop.accumulator+1e-9>=stepSeconds){
        game.loop.accumulator=Math.max(0,game.loop.accumulator-stepSeconds)
        if(!modules.coreSimulation.step()){game.loop.accumulator=0;break}
      }
      if(!game.mission.active)game.loop.accumulator=0
    }

    function drawFrame(){
      modules.worldSpatial.sync()
      const data=game.navigation.mapOpen?undefined:modules.renderAnimation.prepare()
      modules.renderScene.draw(data)
    }

    function countFrame(now){
     if(game.loop.fpsStart===null){
      game.loop.fpsStart=now
      game.loop.fpsFrames=0
      return
     }
     game.loop.fpsFrames++
     const duration=now-game.loop.fpsStart
     if(duration>=500){
      game.ui.fpsDisplay.textContent=Math.round(1000*game.loop.fpsFrames/duration)+' FPS'
      game.loop.fpsStart=now
      game.loop.fpsFrames=0
     }
    }

    function updateFrame(now){
     const elapsed=Math.max(0,(now-game.loop.lastFrame)/1000)
     game.loop.lastFrame=now
     modules.coreAudio.syncMissionAmbience()
     if(game.mission.active&&!game.mission.loading&&!modules.coreSimulation.paused()){
       advanceSimulation(elapsed)
       if(game.mission.active&&!env.document.hidden){
         drawFrame()
         countFrame(now)
         return
       }
     }else{
       game.loop.accumulator=0
       if(!game.mission.active&&!game.mission.loading&&!env.document.hidden&&!game.ui.dialog.open){
         const old=game.save.world.minutes
         modules.coreClock.advanceClock(elapsed)
         if(Math.floor(old)!==Math.floor(game.save.world.minutes)){
           game.render.canvas.style.filter='brightness('+(1-modules.coreClock.darkness()*.52)+')'
         }
       }
     }
     game.loop.fpsStart=null
    }

    function frame(now){
     if(now>=game.loop.lastFrame)updateFrame(now)
     env.requestAnimationFrame(frame)
    }

    function beginLoop(){
      game.loop.lastFrame=env.performance.now()
      env.requestAnimationFrame(frame)
      env.window.onpagehide=modules.coreStorage.persist
      let backgroundTimer
      env.document.onvisibilitychange=()=>{
        if(backgroundTimer!==undefined){
          env.window.clearInterval(backgroundTimer)
          backgroundTimer=undefined
        }
        game.loop.lastFrame=env.performance.now()
        game.loop.accumulator=0
        game.loop.fpsStart=null
        modules.coreAudio.syncMissionAmbience()
        modules.coreAudio.syncStationMusic()
        if(env.document.hidden){
          if(game.mission.active)modules.coreCommands.resetInput()
          // Browsers can suspend animation frames while the tab is hidden.
          backgroundTimer=env.window.setInterval(()=>{
            if(game.mission.active&&env.document.hidden)updateFrame(env.performance.now())
          },1000*stepSeconds)
          modules.coreStorage.persist()
        }
      }
    }

    return {
      tick,
      advanceSimulation,
      drawFrame,
      countFrame,
      frame,
      beginLoop
    }
  }

  Object.assign(Ashfall, { createCoreLoop })
})(window.Ashfall)
