(function (Ashfall) {
  'use strict'

  const { ix, iy, clamp, bothLegs, isRock } = Ashfall

  function createIsoDepth(game, modules, env) {
    function occlusionSize(object){
     if(object.kind==='station')return {width:36,height:50}
     if(isRock(object))return {width:object.r+(object.kind==='container'?3:0),height:object.kind==='container'?object.r*.9+8:object.r*1.5}
     return {width:object.radius||20,height:object.height}
    }

    function actorOverlap(object,actor){
     const dx=ix(actor)-ix(object)
     const depth=iy(object)-iy(actor)
     if(depth<=0)return 0
     const {width,height}=occlusionSize(object)
     const offsets=actor===game.player?[-23,-17,-11]:(actor.missing&bothLegs)===bothLegs?[-14,-9,-5]:[-27,-18,-8]
     const actorWidth=actor===game.player?5:7
     let overlap=0
     for(const offset of offsets)for(const side of [-1,0,1]){
      const x=Math.abs(dx+side*actorWidth),y=depth-offset
      let distance=Math.min(width-x,y,height-y)
      if(isRock(object)&&object.kind!=='container'){
       const ellipse=Math.hypot(x/width,(y-height/2)/(height/2))
       distance=(1-ellipse)*Math.min(width,height/2)
      }
      overlap+=clamp((distance+2)/4,0,1)
     }
     return overlap/9
    }

    return {
      occlusionSize,
      actorOverlap
    }
  }

  Object.assign(Ashfall, { createIsoDepth })
})(window.Ashfall)
