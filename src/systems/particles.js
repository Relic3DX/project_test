(function (Ashfall) {
  'use strict'

  const { clamp, weaponDefinition, ix, iy, bloodTones, isObstacle, isRock, isSupply, weaponPoint, harvestStrike } = Ashfall

  function createSystemsParticles(game, modules, env) {
    function resetCombatEffects(){
     game.effects.debris=[]
     game.effects.chips=[]
     game.effects.muzzleFlash=0
     game.render.pendingDecals.length=0
    }

    function splashAt(point,scale,bubbles=false){
     const splash=waterSplash(ix(point),iy(point),scale)
     if(bubbles)splash.bubbles=true
     game.effects.debris.push(splash)
    }

    function scatterBlast(at,blast,wood){
     for(let i=0;i<12;i++){
      const a=blast.phase+i*2.4,speed=35+modules.coreRandom.effects()*96
      const color=wood?['#543221','#bf8d50','#71422a']:['#242527','#79746a','#555046']
      game.effects.debris.push({kind:'fragment',x:ix(at),y:iy(at),h:4,wood,
       vx:Math.cos(a)*speed,vy:Math.sin(a)*speed*.5,vz:48+modules.coreRandom.effects()*97,spin:a,color:color[i%3]})
     }
    }

    function blastSoil(blast){
     const tones=['#38291f','#503629','#805539','#64402c','#a4774d','#473328']
     for(let i=0;i<78;i++){
      const a=blast.phase+i*2.4,speed=49+37*Math.sin(i*53)+i%4*10
      game.effects.debris.push({kind:'fragment',soil:1+i%3,x:ix(blast),y:iy(blast),h:3,
       vx:Math.cos(a)*speed,vy:Math.sin(a)*speed*.5,vz:105+i*47%114,
       spin:a,color:tones[(i+Math.floor(i/5))%tones.length]})
     }
    }

    function grenadePin(path,seed){
      const a=seed*7,speed=19+8*Math.sin(seed*5)
      game.effects.debris.push({kind:'fragment',pin:true,x:ix(path)+path.side*(3-16*path.pull),
       y:iy(path),h:21+4*path.pull,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed*.5,
       vz:34,spin:a,color:'#c9bd92'})
    }

    function prepareFire(fire){
     for(let i=0;i<23;i++){
      const angle=i*2.4,r=i?Math.sqrt(i/22)*23:0
      const x=fire.x+r*Math.cos(angle),y=fire.y+r*Math.sin(angle)
      if(x<0||x>game.world.width||y<0||y>game.world.height||modules.worldLakes.byWater(x,y,2))continue
      fire.patches.push({x,y,delay:Math.max(0,r-13)*.09,phase:modules.coreRandom.effects()*6})
     }
     fire.patches.sort((a,b)=>iy(a)-iy(b))
    }

    function charFire(fire,age){
      for(const patch of fire.patches){
       if(!patch.charred&&age>=patch.delay){
        scorchGround(patch,true)
        patch.charred=true
       }
      }
    }

    function fireBurst(point){
     for(let i=0;i<16;i++){
      const a=i*2.4,speed=38+modules.coreRandom.effects()*64
      game.effects.debris.push({kind:'fragment',x:ix(point),y:iy(point),h:3,vx:Math.cos(a)*speed,
       vy:Math.sin(a)*speed*.5,vz:32+modules.coreRandom.effects()*67,spin:a,wood:true,
       color:['#7bd8c3','#427466','#e0fff3','#386057'][i%4]})
     }
     for(let i=0;i<48;i++){
      const angle=i*2.4,speed=40+modules.coreRandom.effects()*85
      game.effects.debris.push({kind:'spark',born:game.mission.time,x:ix(point),y:iy(point),h:2,vx:Math.cos(angle)*speed,
       vy:Math.sin(angle)*speed*.5,vz:48+modules.coreRandom.effects()*85,life:.2+modules.coreRandom.effects()*.32})
     }
    }

    function fireEffects(angle=modules.systemsVisibility.facing()){
     const definition=weaponDefinition(game.player),pellets=definition.pellets>1
     game.effects.muzzleFlash=.09
     const dx=Math.cos(angle),dy=Math.sin(angle)
     const x=Math.round(ix(game.player)),y=Math.round(iy(game.player))
     const height=11+Math.abs(Math.round(Math.sin(game.player.stride||0)*2))
     const length=definition.muzzle
     const mx=x+length*dx,my=y+length*dy
     for(let i=0;i<(pellets?21:10);i++){
      const a=angle+(modules.coreRandom.effects()-.5)*1.5,speed=65+modules.coreRandom.effects()*110
      game.effects.debris.push({kind:'spark',x:mx,y:my,h:height,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,
       vz:modules.coreRandom.effects()*24,life:.07+modules.coreRandom.effects()*.13})
     }
     for(let i=0;i<(pellets?12:6);i++){
      const speed=16+modules.coreRandom.effects()*45
      game.effects.debris.push({kind:'smoke',x:mx,y:my,h:height,vx:dx*speed+modules.coreRandom.effects()*18-9,
       vy:dy*speed+modules.coreRandom.effects()*12-6,vz:12+modules.coreRandom.effects()*14,life:.38+modules.coreRandom.effects()*.36,age:0})
     }
    }

    function ejectShell(){
     const definition=weaponDefinition(game.player),heavy=definition.casing==='shell'
     const angle=modules.systemsVisibility.facing(),dx=Math.cos(angle),dy=Math.sin(angle)
     const kick=(35+modules.coreRandom.effects()*26)*(heavy?.56:1)
     const back=(13+(modules.coreRandom.effects()-.5)*21)*(heavy?.65:1)
     const port=weaponPoint(game,...definition.ejectionPort)
     const h=Math.max(2,11-3*dy)
     game.effects.debris.push({kind:'brass',casing:definition.casing,x:ix(game.player)+port.x,y:iy(game.player)+port.y+h,h,
      vx:-dy*kick-dx*back,vy:(dx*kick-dy*back)*.5,vz:(52+modules.coreRandom.effects()*20)*(heavy?.62:1),spin:modules.coreRandom.effects()*6,bounces:0})
    }

    function dropMagazine(){
     const definition=weaponDefinition(game.player)
     const slot=weaponPoint(game,...definition.magazinePort)
     game.effects.debris.push({kind:'magazine',weaponId:definition.id,loaded:game.player.weapon.ammo>1,x:ix(game.player)+slot.x,y:iy(game.player),h:-slot.y,
      vx:0,vy:0,vz:0,spin:slot.angle-Math.PI/2,bounces:0})
    }

    function surfaceHit(object,shot){
     const trunk=object.kind==='tree',station=object.kind==='station',barrel=object.kind==='supplyBarrel'
     const wood=trunk||station||(!isObstacle(object)&&!barrel)
     const radius=trunk?object.trunk||4:station?32:barrel?8:object.r||10
     const offset=Math.round(clamp(ix(shot)-ix(object),1-radius,radius-1))
     const face=station||!isObstacle(object)||object.kind==='container'
     const depth=face?(radius-Math.abs(offset))*.5:0
     const height=trunk?11:station?13:isRock(object)?Math.round(object.r*.62):6
     const row=Math.round(depth-height+modules.coreRandom.effects()*2-1)
     // Store local pixel coordinates so marks follow the sprite and its opacity.
     object.holes??=new Map()
     object.holes.set(offset+','+row,{offset,row,wood})
     if(barrel){
      object.leak??={born:game.mission.time,offset:clamp(offset,-7,7),row}
      return
     }
     const rim=face?depth:Math.sqrt(radius*radius-offset*offset)*.5
     const x=ix(object)+offset,y=iy(object)+rim
     const outward=Math.atan2(-shot.dy,-shot.dx)
     const palette=wood?['#e3ac68','#ffd591','#bb804a']:['#85838a','#bcbbc1','#696774']
     const count=5+Math.floor(modules.coreRandom.effects()*4)
     for(let i=0;i<count;i++){
      const angle=outward+(modules.coreRandom.effects()-.5)*2.8
      const speed=16+modules.coreRandom.effects()*32
      const u=Math.cos(angle)*speed,v=Math.sin(angle)*speed
      game.effects.debris.push({kind:'fragment',x,y,h:rim-row,vx:u-v,vy:Math.abs(u+v)/2,vz:modules.coreRandom.effects()*32,
       color:palette[i%3],wood,spin:modules.coreRandom.effects()*6})
     }
     if(!wood){
      for(let i=-1;i<=1;i++)game.effects.debris.push({kind:'spark',x,y,h:rim-row,
       vx:i*44,vy:0,vz:30+modules.coreRandom.effects()*30,life:.09})
     }
    }

    function hitBody(target){
     target.body.jolt=game.mission.time
     for(let i=0;i<16;i++){
      const angle=modules.coreRandom.effects()*Math.PI*2,speed=4+modules.coreRandom.effects()*19
      game.effects.debris.push({kind:'blood',body:target.body,x:target.x,y:target.y,h:3,age:0,
       vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.5,vz:45+modules.coreRandom.effects()*43,
       size:i%5?1:2,tone:Math.floor(modules.coreRandom.effects()*bloodTones.length)})
     }
    }

    function stain(object,x,y,bit){
     object.stains??=new Map()
     x=Math.round(x);y=Math.round(y)
     object.stains.set(x+','+y,{x,y,color:bloodTones[bit.tone],size:bit.size})
    }

    function catchBlood(bit){
     if(bit.body&&bit.vz<0&&bit.h<=3){
      const body=bit.body
      const dx=bit.x-ix(body)-body.slideX,dy=bit.y-iy(body)-body.slideY
      if(Math.abs(dx)<9&&Math.abs(dy)<4){
       stain(body,dx*body.side,dy-3,bit)
       return true
      }
     }
     for(const {object} of modules.worldSpatial.projectedAt(bit.x,bit.y)){
      const dx=bit.x-ix(object),dy=bit.y-iy(object)
      if(Math.abs(dx)>34||Math.abs(dy)>18)continue
      const tree=object.kind==='tree',station=object.kind==='station',rock=isRock(object)
      const radius=tree?object.trunk||4:station?32:object.r||11
      const height=tree?object.height:station?30:rock?object.r*.9:11
      if(bit.h>height||Math.abs(dx)>radius)continue
      const edge=tree||rock?Math.sqrt(radius*radius-dx*dx)/2:(radius-Math.abs(dx))/2
      if(Math.abs(dy)>edge)continue
      stain(object,dx,clamp(dy-bit.h,edge-height,edge-1),bit)
      return true
     }
     return false
    }

    function scatterLimb(enemy,shot,part,pixels){
     const x=Math.round(pixels.reduce((sum,p)=>sum+p[0],0)/pixels.length)
     const y=Math.round(pixels.reduce((sum,p)=>sum+p[1],0)/pixels.length)
     game.effects.debris.push({kind:'limb',part,x:ix(enemy)+x,y:iy(enemy),h:Math.max(2,-y),
      vx:(shot.dx-shot.dy)*38+x,vy:(shot.dx+shot.dy)*19,vz:46,spin:0,
      pixels:pixels.map(([u,v,c])=>[u-x,v-y,c])})
    }

    function sprayBlood(enemy,shot,height=11,offset=0){
     const angle=Math.atan2(shot.dy,shot.dx)+(modules.coreRandom.effects()-.5)*.42
     const spread=.46+modules.coreRandom.effects()*.44
     const force=49+modules.coreRandom.effects()*32
     const count=21+Math.floor(modules.coreRandom.effects()*10)
     for(let i=0;i<count;i++){
      const a=angle+(modules.coreRandom.effects()-.5)*(i%4?spread:1.55)
      const speed=force*(.28+.65*modules.coreRandom.effects())
      const dx=Math.cos(a)*speed,dy=Math.sin(a)*speed
      game.effects.debris.push({kind:'blood',x:ix(enemy)+offset,y:iy(enemy),h:height,
       vx:dx-dy,vy:(dx+dy)/2,vz:modules.coreRandom.effects()*39-18,age:0,
       size:i%4?1:2,tone:Math.floor(modules.coreRandom.effects()*bloodTones.length)})
     }
    }

    function bloodPool(){
     const pool=[]
     // Fixed lobes let the pool spread without changing shape on every frame.
     for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,radius=3+modules.coreRandom.effects()*5
      pool.push({x:Math.cos(angle)*radius,y:Math.sin(angle)*radius*.55,r:3+modules.coreRandom.effects()*3})
     }
     return pool
    }

    function harvestImpact(t){
     const {side,offset,height}=harvestStrike(game.player,t)
     t.cuts=Math.min(4,(t.cuts||0)+1)
     t.cutSide=side
     t.cutOffset=offset
     const x=ix(t)-offset,y=iy(t)
     if(t.leaves)for(let i=0;i<6;i++){
      const a=game.mission.time*9+i*2.4
      game.effects.debris.push({kind:'leaf',x:ix(t)+Math.cos(a)*t.radius*.65,y:iy(t)+Math.sin(a)*5,
       h:t.height*(.43+.06*i),vx:Math.cos(a)*14,vy:Math.sin(a)*6,spin:a,
       color:t.leaves[2+i%2],shade:t.leaves[1]})
     }
     const rock=isRock(t),ore=t.kind==='ore'
     const colors=ore?['#c86c37','#f5b963','#65606a']:rock?['#797984','#b1aba0','#595463']:['#ac6937','#f4bd71','#ce9050']
     for(let i=0;i<10;i++){
      const a=game.mission.time*13+i*2.4,speed=23+i*7%40
      game.effects.debris.push({kind:'fragment',x,y,h:height,vx:Math.cos(a)*speed-side*16,
       vy:Math.sin(a)*speed*.5,vz:21+i*17%44,spin:a,wood:!rock,color:colors[i%3]})
      if(rock&&i%2)game.effects.chips.push({born:game.mission.time,x,y:y-height,vx:Math.cos(a)*67,
       vy:-21-i*17%52,color:ore?'#ffb456':'#ffe6aa',spark:true})
     }
    }

    function settleDebris(bit){
     game.render.pendingDecals.push({type:'debris',bit:{...bit},snow:game.environment.snow,wetness:game.environment.wetness,seed:modules.coreRandom.effects(4294967296)})
    }

    function scorchGround(point,burnt=false){
     const mark={point:{x:point.x,y:point.y},x:Math.round(ix(point)),y:Math.round(iy(point)),
      born:game.mission.time,snow:game.environment.snow,burnt,seed:modules.coreRandom.effects(4294967296)}
     if(burnt)game.render.pendingDecals.push({type:'scorch',mark})
     else game.effects.scorchMarks.push(mark)
    }

    function playCasingContact(bit,speed){
     if(bit.kind==='brass'&&bit.casing!=='shell')modules.coreEvents.emit('casingImpact',{speed})
    }

    function deflectBrass(bit,object,previousHeight){
     // Undo the vertical compression of the ground before reflecting velocity.
     const dx=bit.x-ix(object),dy=2*(bit.y-iy(object))
     if(Math.abs(dx)>38||Math.abs(dy)>38)return
     const barrel=object.kind==='supplyBarrel',tree=object.kind==='tree',rock=isRock(object),container=object.kind==='container'
     const round=tree||barrel||(rock&&!container)
     let radius=12,height=11
     if(tree){radius=object.trunk||4;height=object.height}
     else if(object.kind==='station'){radius=34;height=50}
     else if(rock){
      radius=object.r+(container?3:0)
      height=object.r*.9+(container?8:0)
     }else if(barrel){radius=9;height=19}
     else if(isSupply(object)){radius=object.kind==='supplyWood'?12:15;height=15}
     if(bit.h>height)return
     const distance=round?Math.hypot(dx,dy):Math.abs(dx)+Math.abs(dy)
     if(distance>=radius+1)return
     const nx=round?(distance?dx/distance:1):Math.sign(dx||1)*Math.SQRT1_2
     const ny=round?dy/(distance||1):Math.sign(dy||1)*Math.SQRT1_2
     if(previousHeight>height&&bit.vz<0){
      playCasingContact(bit,-bit.vz)
      // Give the casing enough outward velocity to clear the rim on this bounce.
      const normalSpeed=bit.vx*nx+2*bit.vy*ny
      const edge=(radius+2-distance)*(round?1:Math.SQRT1_2)
      bit.h=height+.5
      bit.vz=Math.max(bit.kind==='magazine'?25:31,-bit.vz*.42)
      const outward=Math.max(32,edge*370/(2*bit.vz-16))
      bit.vx=(bit.vx-normalSpeed*nx)*.5+nx*outward
      bit.vy=(bit.vy-normalSpeed*ny*.5)*.5+ny*outward*.5
      return
     }
     const push=(radius+1.1-distance)*(round?1:Math.SQRT1_2)
     bit.x+=nx*push
     bit.y+=ny*push*.5
     const approach=bit.vx*nx+2*bit.vy*ny
     if(approach>=0)return
     playCasingContact(bit,-approach)
     const impulse=(bit.kind==='magazine'?1.3:1.48)*approach
     bit.vx-=impulse*nx
     bit.vy-=impulse*ny*.5
     bit.vz*=.72
    }

    function deflectEjected(bit,previousHeight){
     let candidates=modules.worldSpatial.projectedAt(bit.x,bit.y),order=-1
     for(let i=0;i<candidates.length;i++){
      const entry=candidates[i]
      if(entry.order<=order)continue
      order=entry.order
      const x=bit.x,y=bit.y
      deflectBrass(bit,entry.object,previousHeight)
      // A bounce can carry the casing into another cell. Continue in the original object order.
      if(bit.x!==x||bit.y!==y){
       const next=modules.worldSpatial.projectedAt(bit.x,bit.y)
       if(next!==candidates){candidates=next;i=-1}
      }
     }
    }

    function waterSplash(x,y,scale,soil=false){
     modules.coreEvents.emit('surfaceImpact',{soil,scale})
     return {kind:'splash',x,y,h:0,age:0,scale}
    }

    function updateCombatEffects(dt){
     game.effects.muzzleFlash=Math.max(0,game.effects.muzzleFlash-dt)
     if(game.effects.chips.length)game.effects.chips=game.effects.chips.filter(a=>game.mission.time-a.born<.48)
     if(!game.effects.debris.length)return
     const splashes=[]
     game.effects.debris=game.effects.debris.filter(bit=>{
      if(bit.kind==='splash'){
       bit.age+=dt
       return bit.age<(bit.bubbles?.75:.42)
      }
      if(bit.kind==='leaf'){
       bit.spin+=dt*6
       bit.h-=dt*(21+6*Math.cos(bit.spin))
       bit.x+=dt*(bit.vx+game.environment.wind*game.environment.flow.x*17+Math.sin(bit.spin)*19)
       bit.y+=dt*(bit.vy+game.environment.wind*game.environment.flow.y*8)
       if(bit.h>0)return true
       settleDebris(bit)
       return false
      }
      const fragment=bit.kind==='fragment'
      const magazine=bit.kind==='magazine'
      const ejected=magazine||bit.kind==='brass'
      const step=bit.kind==='blood'||fragment&&!bit.soil&&!bit.pin?dt*1.65:dt
      if(bit.kind==='limb')bit.spin+=dt*(bit.vx<0?-9:9)
      if(bit.kind==='smoke'){
       bit.age+=dt
       bit.vx+=(game.environment.flow.x*game.environment.wind*32-bit.vx)*dt*4
       bit.vy+=(game.environment.flow.y*game.environment.wind*25-bit.vy)*dt*4
      }else bit.vz-=step*370
      const previousHeight=bit.h
      bit.h+=bit.vz*step
      // Stop spray at the exact ground crossing, even on a slow frame.
      let flight=step
      if(fragment||bit.kind==='blood'){
       if(bit.h<0)flight*=previousHeight/(previousHeight-bit.h)
       if(fragment)bit.spin+=flight*18
       else bit.age+=flight
      }
      bit.x+=bit.vx*flight
      bit.y+=bit.vy*flight
      if(bit.kind==='blood'&&catchBlood(bit))return false
      if(bit.life!==undefined)return (bit.life-=dt)>0&&bit.h>0
      if(ejected){
       bit.spin+=dt*(magazine?0:(bit.casing==='shell')?19:31)
       deflectEjected(bit,previousHeight)
      }
      if(bit.h>0)return true
      if((bit.soil||ejected||bit.kind==='limb')&&modules.worldLakes.byWater(bit.y+bit.x/2,bit.y-bit.x/2)){
       splashes.push(waterSplash(bit.x,bit.y,bit.soil?.28+.32*bit.soil:magazine?1.65:(bit.casing==='shell')?1.28:1,!!bit.soil))
       return false
      }
      if((bit.soil||bit.pin)&&!bit.bounces&&!modules.worldLakes.byWater(bit.y+bit.x/2,bit.y-bit.x/2)){
       bit.bounces=1;bit.h=0
       bit.vz*=-.19;bit.vx*=.29;bit.vy*=.29
       return true
      }
      playCasingContact(bit,Math.abs(bit.vz))
      if(ejected&&!magazine&&bit.bounces<2&&game.environment.snow<.5){
       bit.h=0
       bit.vz*=magazine||(bit.casing==='shell')?-.23:-.34
       bit.vx*=.56
       bit.vy*=.56
       bit.bounces++
       return true
      }
      settleDebris(bit)
      return false
     })
     game.effects.debris.push(...splashes)
    }

    return {
      resetCombatEffects,splashAt,scatterBlast,blastSoil,grenadePin,prepareFire,charFire,fireBurst,
      fireEffects,
      ejectShell,
      dropMagazine,
      surfaceHit,
      hitBody,
      stain,
      catchBlood,
      sprayBlood,
      bloodPool,
      scatterLimb,
      harvestImpact,
      settleDebris,
      scorchGround,
      deflectBrass,
      waterSplash,
      updateCombatEffects
    }
  }

  Object.assign(Ashfall, { createSystemsParticles })
})(window.Ashfall)
