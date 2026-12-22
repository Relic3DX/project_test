(function (Ashfall) {
  'use strict'

  const { parts, bothLegs } = Ashfall

  const round=Math.round

  // Local screen coordinates relative to the feet. Mirror only after assigning
  // anatomical sides so a wound stays on the same side through a turn.
  function zombiePose(f,t,time){
    const face=f.face||1,turn=f.turn||0
    const side=Math.sqrt(1-turn*turn)||0
    const gait=f.stride??f.phase??0
    const breath=Math.sin(time*3.1+(f.phase||0))
    const swing=f.walking?Math.sin(gait):0
    const step=f.walking?Math.cos(gait):0
    const attack=Math.max(0,Math.min(1,((f.attackUntil||0)-time)/.55))
    const reach=Math.sin(Math.PI*attack*attack)
    const flinch=f.hit>0?Math.sin(Math.PI*f.hit/.15):0
    const lost=f.missing&bothLegs
    const crawl=lost===bothLegs
    const limp=!!lost&&!crawl
    const bob=round((limp?3:1.6)*Math.abs(swing)+.45*breath)
    const hipY=crawl?-4:-15-t.height+(limp?3:0)+bob
    const hipX=round((crawl?-4:-1)+turn*swing)
    const lean=(t.type==='hollow'?3:1)+t.stoop+reach*3-4*flinch
    const chestX=hipX+round((crawl?7:lean)*side-swing*.8)
    const chestY=hipY-(crawl?5:10)+round(lean*.24+breath*.8+turn*reach)
    const headX=chestX+round(side*(crawl?5:3+t.stoop*.55)-flinch*2)
    const headY=chestY-(crawl?1:4)+round(.8*breath+turn+reach*2+flinch)
    const limbs=[]
    for(const z of [-1,1]){
      const right=z*face>0
      const arm=right?parts.rightArm:parts.leftArm,leg=right?parts.rightLeg:parts.leftLeg
      const stride=swing*z
      const lift=f.walking?Math.max(0,step*z):0
      const footX=round(-z*(limp?1:4+turn)+side*stride*5-side*lift*2)
      const footY=round(-2-(z<0?1:0)+stride*turn*3-lift*3)
      const kneeX=round((hipX+footX)/2+side*(2+lift*2))
      const kneeY=round((hipY+footY)/2-lift)
      const shoulderX=chestX-z*(5+t.bulk)
      const shoulderY=chestY+z
      const forward=z<0?1:-.94
      const stretch=forward*side*6-stride*3+reach*(z>0?12:5)
      let elbowX=shoulderX+round(stretch*.58-1)
      let elbowY=shoulderY+round(6-Math.abs(stretch)*.19+turn*2)
      let handX=shoulderX+round(stretch+side*2+breath*.8)
      let handY=elbowY+round((z>0?5:3)+breath+stride*1.6-reach*6+turn)
      if(crawl){
        handX=shoulderX+round(4+side*(3-stride*4))
        handY=-2-(z<0?2:0)-round(lift*2)
        elbowX=shoulderX+round(1-stride)
        elbowY=handY-3
      }
      limbs.push({arm,leg,z,footX,footY,kneeX,kneeY,shoulderX,shoulderY,elbowX,elbowY,handX,handY})
    }
    return {face,turn,hipX,hipY,chestX,chestY,headX,headY,limbs,crawl,
      jaw:reach>.28||breath>.55,away:turn<-.64,front:turn>.76}
  }

  Object.assign(Ashfall, { zombiePose })
})(window.Ashfall)
