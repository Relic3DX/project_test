(function (Ashfall) {
  'use strict'

  const { W, H, weaponByKey, weaponDefinition, commandControls } = Ashfall
  const controlsByKey=Object.fromEntries(Object.entries(commandControls).map(([control,key])=>[key,control]))
  const actionsByKey={
    KeyQ:'previousOrCancelThrow',KeyX:'toggleThrowable',KeyL:'manualLightning',
    KeyF:'toggleLamp',KeyH:'heal',KeyJ:'eat',KeyE:'interact'
  }

  function createCoreInput(game, modules, env) {
    function aim(e){
      const r=game.render.canvas.getBoundingClientRect()
      const x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height
      if(game.player)modules.coreCommands.local('cursor',{x,y})
      else modules.coreCommands.pointCursor(x,y)
    }

    function resetInput(){
      modules.coreCommands.resetInput()
    }

    function sendHeld(code,pressed){
      if(Object.hasOwn(controlsByKey,code)){
        modules.coreCommands.local('control',{control:controlsByKey[code],pressed})
        return true
      }
      if(code==='KeyE'&&!pressed&&game.player?.reviving){
        modules.coreCommands.local('interact',{actionId:'revive',pressed:false})
        return true
      }
      if(code==='KeyR'||code==='KeyG'){
        modules.coreCommands.local(code==='KeyR'?'reload':'throw',{pressed})
        return true
      }
      return false
    }

    function bindInput(){
      env.window.onblur=()=>{if(game.mission.active&&!game.mission.loading)resetInput()}
      env.window.onkeydown=e=>{
       if(game.mission.loading)return
       if(e.code==='KeyT'&&!game.ui.dialog.open){
        if(!e.repeat)modules.uiWeather.weatherMenu()
        return
       }
       if(e.code==='Tab'&&!game.mission.active&&!e.shiftKey&&(!game.ui.dialog.open||game.ui.dialog.classList?.contains('storage'))){
        e.preventDefault()
        if(!e.repeat)modules.uiInventory.toggleStorage()
        return
       }
       if(e.code==='Tab'&&game.mission.active&&(!game.ui.dialog.open||modules.uiInventory.inventoryOpen())){
        e.preventDefault()
        if(!e.repeat)modules.uiInventory.toggleInventory()
        return
       }
       if(e.code==='F10'){
        e.preventDefault()
        if(!e.repeat)modules.uiFullscreen.toggleScreen()
        return
       }
       if(game.ui.dialog.open&&game.ui.dialog.classList?.contains('death')){
        if(e.code==='Escape')e.preventDefault()
        return
       }
       if(e.code==='Escape'){
        e.preventDefault()
        if(e.repeat)return
        if(game.player?.lootTarget)modules.coreCommands.local('closeCrate')
        else if(game.ui.dialog.open)game.ui.dialog.close()
        else if(game.mission.active&&game.navigation.mapOpen)modules.systemsNavigation.toggleMap()
        else if(game.mission.active)modules.uiDialogs.pause()
        return
       }
       if(e.code==='KeyP'&&game.mission.active&&!game.ui.dialog.open){modules.uiDialogs.pause();return}
       if(!game.mission.active||game.ui.dialog.open)return
       if(e.repeat)return
       const player=game.player
       if(e.code==='KeyM'){modules.systemsNavigation.toggleMap();return}
       if(e.code==='KeyB'){
        const definition=weaponDefinition(player)
        if(definition.action==='bolt')return
        if(!game.navigation.mapOpen&&definition.modes.length>1)modules.coreCommands.local('changeFireMode')
        else game.render.showOcclusionBounds=!game.render.showOcclusionBounds
        return
       }
       if(game.navigation.mapOpen)return
       if(Object.hasOwn(weaponByKey,e.code)){
        modules.coreCommands.local('selectWeapon',{weaponId:weaponByKey[e.code]})
        return
       }
       if(sendHeld(e.code,true))return
       if(Object.hasOwn(actionsByKey,e.code))modules.coreCommands.local(actionsByKey[e.code])
      }
      env.window.onkeyup=e=>{
       sendHeld(e.code,false)
      }

      game.render.canvas.onmousemove=aim
      game.render.canvas.oncontextmenu=e=>{if(game.mission.active)e.preventDefault()}
      game.render.canvas.onmousedown=e=>{
        if(game.mission.loading||!game.mission.active||game.ui.dialog.open)return
        aim(e)
        if(game.navigation.mapOpen){
          modules.systemsNavigation.markMap(game.input.mouse.x,game.input.mouse.y,e.button!==0)
          return
        }
        if(e.button===0)modules.coreCommands.local('trigger',{pressed:true})
        if(e.button===2)modules.coreCommands.local('aim',{pressed:true})
      }
      env.window.onmouseup=e=>{
        if(e.button===0)modules.coreCommands.local('trigger',{pressed:false})
        if(e.button===2)modules.coreCommands.local('aim',{pressed:false})
      }
    }

    return {
      aim,
      resetInput,
      bindInput
    }
  }

  Object.assign(Ashfall, { createCoreInput })
})(window.Ashfall)
