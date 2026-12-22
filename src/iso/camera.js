(function (Ashfall) {
  'use strict'

  const { ix, iy } = Ashfall

  function cameraForActor(actor){
    const scope=actor.weapon?.scope
    const cx=Math.round(ix(actor)),cy=Math.round(iy(actor))
    if(!scope?.fade)return {cx,cy}
    return {cx:cx+Math.round(scope.panX),cy:cy+Math.round(scope.panY)}
  }

  function createIsoCamera(game, modules, env) {
    function worldCamera(){
      return cameraForActor(game.player)
    }

    return {
      worldCamera
    }
  }

  Object.assign(Ashfall, { createIsoCamera, cameraForActor })
})(window.Ashfall)
