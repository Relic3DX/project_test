(function (Ashfall) {
  'use strict'

  const { clamp, centerX, centerY, weaponDefinitions, sightPoint, workDirection } = Ashfall
  const {shotgun,mosin}=weaponDefinitions

  function ease(t,start,end){
   const u=clamp((t-start)/(end-start),0,1)
   return u*u*(3-2*u)
  }

  // Work follows the resource, free look uses four resting positions.
  function playerPose(game,p=game.player){
   const mouse=p.input.mouse
   const sight=sightPoint(game,p)
   const facing=p.harvesting.progress&&workDirection(p,p.harvesting.target)
   const dx=facing?facing.x:sight.x-centerX
   const dy=facing?facing.y:sight.y-centerY+11
   const side=dx>=0?1:-1
   const angle=Math.atan2(dy,Math.abs(dx))
   const sector=Math.round(angle*8/Math.PI)
   const ready=mouse.down||(p===game.player&&game.effects?.muzzleFlash>0)||p.weapon.kick>0||p.weapon.burstLeft||p.weapon.slideTime>0?1:p.focus
   const lift=ready*ready*(3-2*ready)
   const idle=!mouse.aiming&&!ready&&!p.weapon.reload&&!p.weapon.pump&&!p.weapon.bolt
   const rest=idle?(dy<0?-.34:.31):.31+.65*clamp(angle,-1,0)
   const pose={side,sector,lift,barrel:rest+(angle-rest)*lift}
   if(p.weaponId==='mosin'&&(p.weapon.bolt||p.weapon.reload)){
    const t=p.weapon.bolt?1-p.weapon.bolt/mosin.boltTime:1-p.weapon.reload/p.weapon.reloadDuration
    const turn=ease(t,0,.16)*(1-ease(t,.83,1))
    pose.sector=Math.round(sector*(1-turn))
    pose.barrel*=1-turn
   }
   if((p.weaponId==='shotgun'&&p.weapon.pump>.46)||(p.weaponId==='mosin'&&p.weapon.hipHop>0)){
    // Let the shoulders lead the feet, then absorb the landing at the knees.
    const t=p.weaponId==='mosin'?mosin.hipHopTime-p.weapon.hipHop:shotgun.interval-p.weapon.pump
    const flight=clamp(t/.19,0,1)
    const height=4*flight*(1-flight)
    const back=ease(t,0,.09)*(1-ease(t,.11,.29))
    const brace=ease(t,.15,.21)*(1-ease(t,.21,.32))
    const a=p.weapon.recoilAngle
    pose.hop={
     x:Math.round(-4*back*Math.cos(a)),y:Math.round(-4*back*Math.sin(a)-3*height),
     tuck:Math.round(2*height),bend:Math.round(2*brace),
     lean:Math.round(-2*Math.cos(a)*ease(t,0,.035)*(1-ease(t,.055,.16)))
    }
   }
   return pose
  }

  function weaponTransform(game,barrel,lift){
   const p=game.player
   const progress=p.weapon.reload?1-p.weapon.reload/p.weapon.reloadDuration:0
   const tilt=ease(progress,0,.22)*(1-ease(progress,p.weaponId==='m4a1'&&!p.weapon.ammo?.92:.76,1))
   const x=Math.round((p.weaponId==='pistol'?4:0)*lift*clamp(-Math.sin(barrel),0,1)**4)
   const y=-10-Math.round(lift)
   const angle=barrel*(1-tilt)-.19*p.weapon.kick-tilt*(p.weaponId==='mosin'?.06:p.weaponId==='shotgun'?.16:.36)+p.weapon.drawTime*3
   return {progress,x,y,angle,pull:(p.weaponId==='shotgun'?3:0)+Math.round(3*p.weapon.kick+2*tilt)}
  }

  function weaponPoint(game,u,v){
   const {side,barrel,lift}=playerPose(game)
   const {x,y,angle,pull}=weaponTransform(game,barrel,lift)
   const c=Math.cos(angle),s=Math.sin(angle)
   const bob=Math.round(Math.abs(Math.sin(game.player.stride||0)))
   return {x:side*(x+(u-pull)*c-v*s),y:y-bob+(u-pull)*s+v*c,angle:side*angle}
  }

  Object.assign(Ashfall, { ease, playerPose, weaponTransform, weaponPoint })
})(window.Ashfall)
