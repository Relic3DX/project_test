(function (Ashfall) {
  'use strict'

  const { isRock } = Ashfall

  // World axes project onto the two diagonals. Heights are in screen pixels.
  function ix(o){return o.x-o.y}
  function iy(o){return (o.x+o.y)/2}

  function workDirection(player,target){
   const dx=ix(target)-ix(player),dy=2*(iy(target)-iy(player))
   return Math.abs(dx)>=Math.abs(dy)?{x:dx<0?-1:1,y:0}:{x:0,y:Math.sign(dy)}
  }

  function harvestStrike(player,t){
   const direction=workDirection(player,t)
   const side=direction.x||1
   const rock=isRock(t)
   const offset=direction.y<0&&rock?-Math.round(t.r*.42):direction.x*(rock?Math.round(t.r*.38):Math.min(2,t.trunk))
   return {side,offset,direction,height:rock?Math.round(t.r*.86):8}
  }

  Object.assign(Ashfall, { ix, iy, workDirection, harvestStrike })
})(window.Ashfall)
