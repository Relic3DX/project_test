(function (Ashfall) {
  'use strict'

  const exitSeconds=3
  const W=480,H=270,L=1200,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),near=(a,b,r)=>dist(a,b)<r
  // World rendering stays at one pixel per sprite pixel. UI coordinates stay at 480 × 270.
  const viewScale=1.5,viewW=W*viewScale,viewH=H*viewScale
  const centerX=viewW/2,centerY=Math.round(viewH/2),aimY=(centerY-11)/viewScale
  const halfView=Math.PI/4
  Object.assign(Ashfall, { exitSeconds, W, H, L, dist, clamp, near, viewScale, viewW, viewH, centerX, centerY, aimY, halfView })
})(window.Ashfall)
