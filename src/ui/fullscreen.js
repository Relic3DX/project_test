(function (Ashfall) {
  'use strict'

  function createUiFullscreen(game, modules, env) {
    function syncScreen(expanded){
     env.document.documentElement.classList.toggle('expanded',expanded)
     game.ui.query('#fullscreen').textContent=expanded?'↙ Späť do okna · F10':'⛶ Celá obrazovka · F10'
    }

    function bindFullscreen(){
      env.document.onfullscreenchange=async()=>{
       const expanded=!!env.document.fullscreenElement
       syncScreen(expanded)
       const keyboard=env.window.navigator?.keyboard
       if(!expanded){keyboard?.unlock?.();return}
       if(keyboard?.lock){
        try{await keyboard.lock(['Escape'])}
        catch{ /* The browser retains Escape when keyboard permission is denied. */ }
       }
      }
    }

    async function toggleScreen(){
     const root=env.document.documentElement
     if(env.document.fullscreenElement){await env.document.exitFullscreen();return}
     if(root.classList.contains('expanded')){syncScreen(false);return}
     try{await root.requestFullscreen()}
     catch{syncScreen(true)}
    }

    async function enterExpedition(){
     if(env.document.fullscreenElement)return
     const root=env.document.documentElement
     try{await root.requestFullscreen()}
     catch{syncScreen(true)}
     if(!game.mission.active&&!game.mission.loading)await leaveExpedition()
    }

    async function leaveExpedition(){
     if(env.document.fullscreenElement){
      try{await env.document.exitFullscreen()}catch{syncScreen(false)}
     }else if(env.document.documentElement.classList.contains('expanded'))syncScreen(false)
    }

    return {
      syncScreen,
      bindFullscreen,
      toggleScreen,
      enterExpedition,
      leaveExpedition
    }
  }

  Object.assign(Ashfall, { createUiFullscreen })
})(window.Ashfall)
