(function (Ashfall) {
  'use strict'

  const { near, dist, ix, iy } = Ashfall

  function createSystemsNavigation(game, modules, env) {
    function resetSurvey(){
     game.navigation.surveyPoints=[]
     game.navigation.lastSurvey=null
     survey()
    }

    function survey(){
     if(game.navigation.lastSurvey&&near(game.navigation.lastSurvey,game.player,6))return
     game.navigation.lastSurvey={x:game.player.x,y:game.player.y}
     game.navigation.surveyPoints.push(game.navigation.lastSurvey)
    }

    function toggleMap(){
     game.navigation.mapOpen=!game.navigation.mapOpen
     modules.coreInput.resetInput()
     game.render.canvas.style.cursor=game.navigation.mapOpen?'pointer':'crosshair'
    }

    function mapScale(){return 392/(game.world.width+game.world.height)}

    function mapPixel(o){
     const scale=mapScale()
     return {x:44+(ix(o)+game.world.height)*scale,y:36+iy(o)*scale}
    }

    function markMap(x,y,remove=false){
     const scale=mapScale(),u=((x-44)/scale-game.world.height)/2,v=(y-36)/scale
     const point={x:v+u,y:v-u}
     const index=game.navigation.pins.findIndex(o=>o&&dist(mapPixel(o),{x,y})<=7)
     if(index>=0){game.navigation.pins[index]=null;return}
     if(remove||point.x<0||point.x>game.world.width||point.y<0||point.y>game.world.height)return
     const slot=game.navigation.pins.indexOf(null)
     if(slot>=0)game.navigation.pins[slot]=point
    }

    return {
      resetSurvey,
      survey,
      toggleMap,
      mapPixel,
      mapScale,
      markMap
    }
  }

  Object.assign(Ashfall, { createSystemsNavigation })
})(window.Ashfall)
