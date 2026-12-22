(function (Ashfall) {
  'use strict'

  const { grenadeSprite, clamp, weaponDefinitions, zombieFrame, isRock, ease, playerPose, weaponTransform } = Ashfall
  const {pistol,shotgun,m4a1,mosin}=weaponDefinitions

  function createRenderActors(game, modules, env) {
    const { glow, oval } = modules.isoPrimitives

    function drawShell(x,y,box=modules.isoPrimitives.box){
     box(x-3,y-1,6,3,'#451c20')
     box(x-2,y-1,4,2,'#bc3025');box(x-2,y-1,3,1,'#ff7750')
     box(x+2,y-1,1,3,'#c48236');box(x+2,y-1,1,1,'#ffe694')
    }

    function glove(box,x,y){
     box(x,y,4,3,ink)
     box(x+1,y,3,2,'#927552')
     box(x+1,y,3,1,'#be9c60')
    }

    function triggerHand(box,x,y){
     const t=1-(game.player.weapon.selector||0)/.23
     const reach=ease(t,0,.4)*(1-ease(t,.58,1))
     const u=x+Math.round(2*reach),v=y-Math.round(2*reach)
     if(reach>.5)box(u-1,v,2,1,'#e1a34b')
     glove(box,u,v)
    }

    function supportArm(box,x,y){
     // Keep the cuff joined to the sleeve even as the hand reaches for ammunition.
     const steps=Math.max(1,Math.abs(x),Math.abs(y-4))
     for(let i=0;i<steps;i++){
      const u=Math.round(x*i/steps),v=4+Math.round((y-4)*i/steps)
      box(u,v,2,3,dark)
      box(u,v+1,1,1,i<steps-2?'#a24e27':'#51473c')
     }
    }

    function drawShotgun(progress,box=modules.isoPrimitives.box,barrel=playerPose(game).barrel,flash=game.effects.muzzleFlash,held=true){
     const pump=Math.round(4*ease(.19-Math.abs(game.player.weapon.pump-shotgun.pumpEjectAt),0,.19))
     const stock=1+Math.round(3*Math.abs(Math.cos(barrel)))
     box(-stock,-1,stock+3,4,ink);box(1-stock,0,stock,2,'#935134')
     box(1-stock,0,stock,1,'#d89250')
     box(8,-2,14,3,ink);box(10,-1,11,1,'#8294a0')
     box(21,-2,1,3,'#35424c');box(16,-2,2,1,'#647985')
     box(20,-3,1,1,'#ff9051')
     box(9,1,10,2,dark);box(12,1,6,1,'#526575')
     box(1,-2,9,5,ink);box(2,-1,7,3,'#475461')
     box(2,-1,6,1,'#98a7a9');box(5,0,5,2,'#111921')
     box(5-Math.round(pump/2),0,3,1,'#d0d5c9')
     box(3,0,1,1,'#c89b5d');box(2,-3,2,1,dark)
     box(1-stock,1,1,1,'#663823')
     const grip=10-pump
     box(grip-1,0,8,4,'#231c22');box(grip,1,6,2,'#4b2d23')
     box(grip,1,5,1,'#785039')
     for(let i=0;i<6;i+=2)box(grip+i,1,1,2,'#38241f')

     // Reach to the vest, guide the shell along the receiver, then regrip.
     const reach=ease(progress,0,.32),push=ease(progress,.32,.72),back=ease(progress,.76,1)
     const travel=reach*(1-back)
     const hand=Math.round(grip+(2+6*push-grip)*travel)
     const y=2+Math.round(travel*(2-2*push))
     if(progress>=.29&&progress<.74){
      const x=hand+1
      const width=Math.min(5,10-x)
      box(x,y-1,width,2,'#bc3025');box(x,y-1,width,1,'#ff7750')
      box(x,y-1,1,2,'#ffe694')
     }
     if(held)glove(box,hand,y+Math.round(travel))
     if(pump>0){
      box(5,-1,Math.min(pump,3),2,'#04070a')
      box(4,-1,1,1,'#acb6b2')
     }
     if(flash>0){
      const k=flash/.09
      glow(24,0,46*k,'#ff8b23dd')
      for(let i=-3;i<=3;i++)box(22,2*i,Math.ceil(k*(22-4*Math.abs(i))),2,'#ff9724')
      box(22,-2,15*k,5,'#ffec70');box(22,-1,10*k,3,'#ffffe6')
     }
    }

    const ink='#101e2b',dark='#15222d'
    function backpack(x,w,box){
     box(x,-17,w,11,ink)
     box(x+1,-16,w-2,9,'#574638')
     box(x+1,-16,w-2,4,'#816549')
     box(x+2,-16,w-4,1,'#be9c60')
     box(x+1,-11,w-2,3,'#93734a')
     for(const u of [x+1,x+w-3]){
      box(u,-15,2,8,'#413932')
      box(u,-12,2,1,'#c7ab73')
     }
    }

    function helmet(turn,lean,box){
     const h=lean+Math.round(1.5*Math.cos(turn))
     box(h-5,-24,11,9,ink);box(h-3,-26,7,12,ink)
     box(h-4,-24,9,8,'#944522');box(h-3,-25,7,5,'#cb6127')
     box(h-4,-23,9,3,'#db702e');box(h-3,-24,7,2,'#ffa937')
     box(h-2,-25,4,1,'#ffe175');box(h-4,-22,2,1,'#ffb441')
     box(h-5,-21,11,2,dark)
     const front=Math.sin(turn)
     if(front>-.8){
      const w=front<0?3:5+Math.round(4*front)
      const x=h+Math.round((6-w/2)*Math.cos(turn))-Math.floor(w/2)
      const y=front>.8?-20:-21
      box(x-1,y-1,w+2,6,ink);box(x,y,w,4,'#1c3443')
      box(x,y,w,2,'#46bcbe');box(x+1,y,w-2,1,'#cbfff3')
      if(w>6)box(x+2,y,1,2,'#276474')
      box(x+Math.floor(w/2)-1,y+3,3,2,'#344653')
     }else{
      box(h-3,-18,7,2,'#cb6127');box(h-2,-20,4,1,'#728085')
     }
     if(Math.abs(front)<.95){
      box(h-4,-20,3,4,ink);box(h-3,-19,1,2,'#846449')
     }
    }

    function shadowPixel(x,y,w,h){
     game.render.shadowContext.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))
    }

    function prone(x,y,actor){
     const {box}=modules.isoPrimitives
     const dead=!actor.downed
     const phase=actor.downed?.crawling?Math.round(2*Math.sin(actor.stride)):0
     const angle=actor.proneDirection??0
     const cos=Math.cos(angle),sin=Math.sin(angle)
     // Keep the pack and helmet upright while moving the feet and hands along the ground.
     const b=(dx,dy,w,h,c)=>box(x+(cos<0?-dx-w:dx),y+dy,w,h,c)
     if(Math.abs(sin)>.1){
      const spot=(along,across,lift,w,h,color)=>{
       const u=Math.round(along*cos-across*sin),v=Math.round((along*sin+across*cos)*.65)-lift
       box(x+u-(w>>1),y+v-h,w,h,color)
      }
      for(let i=-11;i<13;i+=3)spot(i,0,-2,9,4,'#080e1660')
      for(const s of [-1,1]){
       const k=s*phase
       for(let i=0;i<4;i++){
        spot(-3-i*2+k,s*2,0,5,4,'#0e151d')
        spot(-3-i*2+k,s*2,1,3,2,'#445056')
       }
       spot(-11+k,s*2,0,4,4,'#0e151d');spot(-11+k,s*2,1,2,2,'#6e5947')
       for(let i=0;i<4;i++){
        spot(2+i*2-k,s*4,0,4,4,'#0e151d')
        spot(2+i*2-k,s*4,1,2,2,i===3?'#43555e':'#df6c26')
       }
      }
      const pack=()=>{
       spot(-1,0,0,11,9,'#0e151d');spot(-1,0,1,9,7,'#604633')
       spot(-1,0,6,7,2,'#ab7945');spot(-1,0,2,7,3,'#835937')
       spot(-1,0,1,1,7,'#363037')
      }
      if(sin>0)pack()
      const z=dead?0:2
      spot(7,0,z,9,8,'#0e151d');spot(7,0,z+2,7,5,'#db6a22')
      spot(7,0,z+5,5,2,'#ffb235')
      if(sin>0){
       spot(8,0,z,8,4,'#0e151d');spot(8,0,z+1,6,2,'#327282');spot(8,0,z+2,4,1,'#92e2dd')
      }else pack()
      return
     }
     const ink='#0e151d',arm=dead?0:phase
     b(-13,-1,26,4,'#080e1699');b(-10,3,18,1,'#080e1644')
     for(const s of [-1,1]){
      const k=arm*s
      b(-12+k,s*2-3,10,4,ink);b(-10+k,s*2-2,7,2,'#445056')
      b(-13+k,s*2-4,4,5,ink);b(-12+k,s*2-3,2,2,'#6e5947')
     }
     b(-6,-6,12,8,ink);b(-5,-5,9,5,'#b95120')
     b(-6,-9,10,8,ink);b(-5,-8,8,6,'#604633');b(-4,-8,6,1,'#ab7945')
     b(-4,-6,6,2,'#835937');b(-3,-8,1,6,'#363037');b(1,-8,1,6,'#363037')
     const h=dead?2:0
     b(4,-9+h,7,8,ink);b(5,-10+h,5,2,ink);b(5,-9+h,5,4,'#db6a22')
     b(6,-9+h,3,1,'#ffd56b');b(5,-8+h,4,1,'#ffb235')
     b(6,-7+h,6,4,ink);b(7,-6+h,4,2,'#327282');b(7,-6+h,3,1,'#92e2dd')
     b(1,-2,6,5,ink);b(2,-1,4,2,'#df6c26');b(5,-1,7+arm,4,ink)
     b(6,0,3+arm,1,'#ff9b38');b(10+arm,0,2,2,'#43555e')
    }

    // Bind weapon art and pose helpers to the actor without switching the local camera or input.
    const teammateArt=new WeakMap()
    function explorer(x,y,light,actor=game.player){
     if(actor!==game.player){
      let art=teammateArt.get(actor)
      if(!art){
       const view=Object.create(game,{
        player:{value:actor},input:{value:actor.input},harvesting:{value:actor.harvesting},
        effects:{value:{get muzzleFlash(){return actor.renderFlash??0}}}
       })
       art=createRenderActors(view,modules,env)
       teammateArt.set(actor,art)
      }
      return art.explorer(x,y,light)
     }
     const {side,sector,lift,barrel,hop}=actor.renderPose??playerPose(game)
     const p=game.player,keys=game.input.keys
     const g=light?game.render.shadowContext:game.render.context
     const box=light?shadowPixel:modules.isoPrimitives.box
     const turn=sector*Math.PI/8,front=Math.sin(turn),profile=Math.cos(turn)
     const stride=Math.sin(p.stride||0)
     const mx=side*((keys.KeyD||0)-(keys.KeyA||0)),my=(keys.KeyS||0)-(keys.KeyW||0)
     const lean=Math.round(profile*lift)
     g.save();g.translate(x,y)
     if(hop)g.translate(hop.x,hop.y)
     if(light){
      // Project the same helmet, pack, shoulders and stepping legs as the visible sprite.
      const {dx,dy}=light,len=Math.hypot(dx,dy/.62)||1
      g.transform(dy/(len*.62),-.5*dx/len,-dx,-dy,0,0)
     }
     g.scale(side,1)
     const stance=3+Math.round(lift)+(hop?.bend||0)
     const spread=mx?clamp(stance-1+Math.round(stride*mx*(my?1:1.5)),2,stance+1):stance
     for(const i of [-1,1]){
      const foot=i*stride
      const u=i*spread+(mx&&stride*mx>.45&&i===mx?i:0)
      const v=Math.round(foot*my*2)-Math.round(Math.max(0,i*Math.cos(p.stride||0))*2*!!p.stride)-(hop&&i>0?hop.tuck:0)
      const knee=Math.round((i*3+u)/2)
      box(knee-2,-10,5,7,dark);box(knee-1,-9,3,5,'#63544a')
      box(u-2,v-6,5,6,ink);box(u-1,v-5,3,2,'#47525a')
      box(u-2,v-2,5+Math.round(profile),3,ink);box(u-1,v-2,3,1,'#78614a')
     }
     if(hop)g.translate(side*hop.lean,hop.bend)
     if(game.harvesting.progress){
      const stroke=modules.renderCombat.swing()
      g.translate(Math.round(3*profile*stroke),Math.round((front*3+(isRock(game.harvesting.target)?2:0))*stroke))
     }
     g.translate(0,-Math.round(Math.abs(stride)))
     const armed=!game.harvesting.progress&&!keys.KeyG&&!(p.releaseUntil>game.mission.time)
     const back=sector<=-2
     if(armed&&back&&!light)weapon(barrel,lift)
     if(!back&&profile>.3)backpack(-8,7,box)
     const w=Math.round(6-2*profile)
     box(-w,-17,2*w+1,11,ink);box(1-w,-16,2*w-1,8,'#db702e')
     box(1-w,-16,2*w-1,2,'#ffb441')
     box(2-w,-15,2*w-3,7,'#39403b')
     for(let i=2-w;i<w-2;i+=3){
      box(i,-12,2,4,'#75614b');box(i,-12,2,1,'#bc985e')
     }
     box(-2,-8,4,2,'#927552')
     for(const i of [-1,1]){
      const shoulder=i*w
      const top=-15-Math.round(2*lift)+i*Math.round(profile)
      box(shoulder-2,top,5,8,ink)
      box(shoulder-1,top+1,3,5,'#a24e27')
      box(shoulder-1,top+1,3,3,'#db702e')
      box(shoulder-1,top+1,2,1,'#ffb441')
      box(shoulder-1,top+5,3,1,'#52483b')
     }
     if(back)backpack(-5-Math.round(2*profile),11,box)
     helmet(turn,back?-Math.round(2*lift):lean,box)
     if(armed&&!back&&!light)weapon(barrel,lift)
     if(game.harvesting.progress){g.restore();return}
     if(keys.KeyG){
      const pull=clamp((game.mission.time-p.windup)*5,0,1)
      const hand=Math.round(6-16*pull)
      box(hand-2,-15-4*pull,6,5,'#c36227')
      if(p.grenade)grenadeSprite(box,hand,Math.round(-16-4*pull),true)
      else if(!light)modules.renderFire.drawBottle(hand,-16-4*pull,-pull*.65)
     }
     g.restore()
     if(light&&armed){
      // The barrel lies across the ground plane, at the height of the hands.
      const height=Math.round(Math.abs(stride))-(hop?.bend||0)
      g.save()
      g.translate(x+(hop?.x||0)+(hop?.lean||0)+height*light.dx,y+(hop?.y||0)+height*light.dy)
      g.scale(side,1)
      weapon(barrel,lift,light,side)
      g.restore()
     }
    }

    // Rotate a single pixel sprite so adjacent rectangles never show antialiased seams.
    let weaponTile,brush
    function weaponPixel(x,y,w,h,color){
     brush.fillStyle=color
     brush.fillRect(Math.floor(x)+12,Math.floor(y)+24,Math.ceil(w),Math.ceil(h))
    }

    function paintWeaponTile(progress,barrel,flash,held=true){
     if(!weaponTile){
      weaponTile=env.document.createElement('canvas')
      weaponTile.width=72;weaponTile.height=46
      brush=weaponTile.getContext('2d')
     }
     brush.clearRect(0,0,weaponTile.width,weaponTile.height)
     weaponArt(progress,barrel,weaponPixel,flash,held)
     return weaponTile
    }

    function weapon(barrel,lift,light,side){
     const g=light?game.render.shadowContext:game.render.context
     g.save()
     const {progress,x,y,angle,pull}=weaponTransform(game,barrel,lift)
     if(light)g.translate(x-side*y*light.dx,-y*light.dy)
     else g.translate(x,y)
     g.rotate(angle)
     g.translate(-pull,0)
     paintWeaponTile(progress,barrel,light?0:game.effects.muzzleFlash)
     if(light){
      brush.globalCompositeOperation='source-in'
      brush.fillStyle='#122139';brush.fillRect(0,0,weaponTile.width,weaponTile.height)
      brush.globalCompositeOperation='source-over'
     }
     g.imageSmoothingEnabled=false
     g.drawImage(weaponTile,-12,-24)
     g.restore()
    }

    // The same native raster, with the human hands and sleeve omitted for
    // equipment previews. The selected weapon's mechanical state is read only.
    function drawWeaponModel(x,y,barrel=0,side=1){
     const g=game.render.context
     g.save()
     g.translate(x,y)
     g.scale(side,1)
     g.rotate(barrel)
     g.imageSmoothingEnabled=false
     g.drawImage(paintWeaponTile(0,barrel,0,false),-12,-24)
     g.restore()
    }

    function drawMagazine(bit,paint){
     if(bit.weaponId==='mp5'){
      paint(-4,0,3,2,'#070b10');paint(-2,-1,6,2,'#080d13')
      paint(-3,0,2,1,'#39424a');paint(-1,-1,4,1,'#2e3842')
      if(bit.loaded)paint(3,-1,1,1,'#ffce6d')
      return
     }
     if(bit.weaponId==='m4a1'){
      paint(-3,-1,7,3,'#06090d')
      paint(-3,0,2,3,'#06090d')
      paint(-2,1,2,1,'#263039')
      paint(0,0,3,1,'#333b43')
      if(bit.loaded){
       paint(3,-1,1,3,'#b67a31')
       paint(3,-1,1,2,'#ffe596')
      }
     }else{
      paint(-2,-1,5,2,'#121b24')
      paint(-1,-1,3,1,'#626e79')
      if(bit.loaded)paint(2,-1,1,1,'#e6b866')
     }
    }

    function drawMP5(progress,box,flash,held){
     // Retractable stock, stamped receiver and hooded front sight.
     box(-6,-1,8,2,'#0a0e12');box(-6,-2,2,6,'#090d12')
     box(-5,-1,1,4,'#323d45');box(-4,-1,6,1,'#59616a')
     box(0,-2,13,4,'#080c11');box(1,-2,10,1,'#485059')
     box(1,-3,2,1,ink);box(3,-1,4,1,'#232e37')
     box(12,-2,5,2,'#0a1016');box(15,-2,2,1,'#46525e')
     box(12,-4,3,3,'#080d12');box(13,-3,1,1,'#829299')
     box(8,-1,6,4,'#0a0e13');box(9,0,4,1,'#303a43')
     box(1,1,3,4,ink);box(3,0,1,1,'#bb573c')
     const fetch=ease(progress,.13,.4),insert=ease(progress,.42,.67)
     const empty=game.player.weapon.ammo===0
     const reach=empty&&ease(progress,.67,.76)*(1-ease(progress,.9,1))
     const pull=empty&&ease(progress,.76,.87)*(1-ease(progress,.87,.94))
     const handle=8-Math.round(6*pull)
     box(2,-3,8,1,'#0c1118');box(handle,-4,2,2,'#59636a')
     box(handle,-4,1,1,'#99a5a9')
     if(pull||game.player.weapon.slideTime>.07)box(4,-2,3,2,'#020305')
     const x=Math.round(9-7*fetch+4*insert),y=Math.round(1+6*fetch-4*insert)
     if(progress<.22||progress>.39){
      const mx=progress>.39&&progress<.67?x:6
      const my=progress>.39&&progress<.67?y-2:1
      box(mx,my,3,5,'#070b10');box(mx+1,my+4,3,3,'#070b10')
      box(mx+1,my+1,1,4,'#3b454d');box(mx+2,my+5,1,1,'#444e58')
     }
     const release=ease(progress,empty?.90:.68,empty?1:.87)
     const hx=x+Math.round(3*release),hy=y-Math.round(2*release)
     if(held){
      glove(box,Math.round(hx+(handle-hx)*reach),Math.round(hy-(hy+4)*reach))
      triggerHand(box,1,2)
     }
     if(flash>0){
      const k=flash/.09
      glow(18,0,21*k,'#ff912dbd')
      box(17,-2,7*k,3,'#ff8b31');box(18,-3,2,5,'#ffbd50')
      box(17,-1,9*k,1,'#fffada')
     }
    }

    function drawM4(progress,box,flash,held){
     const empty=game.player.weapon.ammo===0
     const reach=empty?ease(progress,.69,.79):0
     const rack=reach*ease(progress,.79,.87)*(1-ease(progress,.87,.92))
     const shot=m4a1.slideTime-(game.player.weapon.slideTime||0)
     const bolt=Math.round(3*Math.max(rack,ease(shot,0,.025)*(1-ease(shot,.055,.105))))
     // Stepped stock, raised rear sight, vented handguard and front sight post.
     box(-6,-2,7,3,'#090e13');box(-6,-1,3,5,'#0b1118')
     box(-5,-1,5,1,'#46515b');box(-4,1,3,1,'#202934')
     box(0,-3,9,5,'#070d13');box(1,-2,7,2,'#29333d')
     box(1,-4,5,1,'#0b1016');box(1,-5,1,2,'#59636a')
     box(2,-3,4,1,'#67727a')
     box(4,-1,3,1,'#78838a')
     if(bolt){
      box(7-bolt,-2,bolt,2,'#010204')
      box(6-bolt,-2,1,2,'#88959c')
     }
     if(reach)box(-Math.round(4*rack),-3,2+Math.round(4*rack),1,'#818b91')
     box(14,-2,6,1,'#090d13')
     box(18,-3,2,2,'#10151d');box(14,-4,1,4,'#10151d')
     box(8,-3,6,5,'#10161d');box(8,-3,6,1,'#49555f')
     for(let x=9;x<14;x+=2)box(x,-2,1,3,'#03070c')
     box(1,1,3,4,ink);if(held)triggerHand(box,1,2)
     const fetch=ease(progress,.12,.43),insert=ease(progress,.43,.72)
     const release=ease(progress,empty?.90:.76,.99)
     const x=Math.round(9-6*fetch+2*insert+4*release)
     const y=Math.round(1+5*fetch-3*insert-2*release)
     if(progress<.22||progress>.41){
      const mx=progress>.41&&progress<.72?x+1:6
      const my=progress>.41&&progress<.72?y-2:1
      box(mx,my,3,4,'#080d13');box(mx+1,my+3,3,2,'#080d13')
      box(mx+1,my,1,3,'#44505c');box(mx+2,my+3,1,1,'#44505c')
     }
     const charging=reach*(1-release)
     if(held)glove(box,x-Math.round(6*charging+4*rack),y-Math.round(6*charging))
     if(flash>0){
      const k=flash/.09
      glow(21,0,24*k,'#ff912dbd')
      box(20,-2,8*k,4,'#ff912b');box(21,-3,2,6,'#ffc450')
      box(20,-1,10*k,2,'#fffada')
     }
    }

    function drawMosin(progress,box,flash,held){
     const p=game.player
     const t=p.weapon.bolt?1-p.weapon.bolt/mosin.boltTime:0
     const raise=progress?ease(progress,.02,.10)*(1-ease(progress,.89,.96)):ease(t,.06,.22)*(1-ease(t,.72,.88))
     const draw=ease(t,.22,.48)*(1-ease(t,.52,.76))
     const open=progress?ease(progress,.09,.22)*(1-ease(progress,.76,.91)):draw
     const bolt=Math.round(5*open)
     // Walnut butt, continuous fore-end, steel barrel and hooded front sight.
     box(-7,-1,9,4,ink);box(-7,1,5,3,ink)
     box(-6,0,8,2,'#774128');box(-6,0,6,1,'#c6864a');box(-6,2,3,1,'#99532f')
     box(0,-2,26,2,'#10151b');box(16,-2,9,1,'#71808a')
     box(23,-4,2,2,ink);box(25,-2,1,2,'#353b40')
     box(0,0,19,3,ink);box(1,0,17,2,'#87452a');box(7,0,10,1,'#d39054')
     for(const x of [9,16])box(x,-2,1,5,'#263039')
     box(0,-2,8,3,'#0a0e12');box(1-bolt,-2,6,2,'#53606b')
     box(2-bolt,-2,4,1,'#bbc1bc')
     // The side mount leaves the open receiver accessible from above.
     box(0,-5,9,2,ink);box(-1,-6,2,4,dark);box(8,-6,3,4,ink)
     box(1,-5,6,1,'#596770');box(4,-6,2,1,dark);box(10,-5,1,2,'#72b3ac')
     box(2,-3,1,2,dark)
     const handle=2-bolt,up=Math.round(raise*3)
     box(handle,-1-up,1,3,'#adb1ac');box(handle-1,1-up,3,2,'#141a21')
     if(held)glove(box,10,1)
     const grasp=progress?ease(progress,0,.07)*(1-ease(progress,.93,1)):ease(t,0,.14)*(1-ease(t,.83,1))
     let hx=1-Math.round(grasp*bolt),hy=2-Math.round(grasp*(1+up))
     if(progress){
      const push=ease(progress,mosin.clipSeat-.075,mosin.clipSeat)
      if(p.weapon.clipLoad){
       const reach=ease(progress,.22,.35)*(1-ease(progress,.67,.76))
       const lower=ease(progress,.35,.47),lift=ease(progress,.59,.68)
       const rail=-7-Math.round(3*(1-lower+lift))
       if(progress>=.34&&progress<.68){
        box(3,rail,1,5,'#adb8bc')
        for(let i=0;i<mosin.capacity;i++){
         const y=rail+i+Math.round(5*push)
         if(y>=-2||progress>=mosin.clipSeat)continue
         box(4,y,4,1,i%2?'#9e562b':'#ffce6d')
         box(8,y,1,1,'#ae5925')
        }
       }
       hx+=Math.round((3-hx)*reach)
       hy+=Math.round((rail-2+5*push*(1-lift)-hy)*reach)
      }else{
       const reach=ease(progress,.22,.26)*(1-ease(progress,.68,.76))
       const travel=ease(progress,.30,.48)*(1-ease(progress,.58,.68))
       const x=Math.round(-1+4*travel),y=Math.round(3-8*travel+3*push*travel)
       if(progress>=.29&&progress<mosin.clipSeat){
        box(x,y,5,2,'#552f1e');box(x,y,4,1,'#ffce6d');box(x+4,y,1,1,'#bf6833')
       }
       hx+=Math.round((x-1-hx)*reach)
       hy+=Math.round((y+1-hy)*reach)
      }
     }
     if(held)glove(box,hx,hy)
     if(flash>0){
      const k=flash/.09
      glow(27,0,35*k,'#ff912dbd')
      box(26,-3,12*k,5,'#ff9229');box(27,-5,3,9,'#ffca4e')
      box(26,-2,16*k,2,'#fffada')
     }
    }

    function weaponArt(progress,barrel,box,flash,held){
     if(game.player.weaponId==='mosin')return drawMosin(progress,box,flash,held)
     if(game.player.weaponId==='mp5')return drawMP5(progress,box,flash,held)
     if(game.player.weaponId==='m4a1')return drawM4(progress,box,flash,held)
     if(game.player.weaponId==='shotgun'){
      drawShotgun(progress,box,barrel,flash,held)
      if(held)glove(box,1,2)
      return
     }
     // Bent sleeve, cuff and glove follow the pistol grip through the turn.
     if(held){
      box(-4,-2,7,6,ink);box(-3,-1,5,4,'#cb6127');box(-3,-1,4,1,'#ffb441')
      box(0,1,7,4,dark);box(1,2,4,2,'#db702e')
     }
     // The slide travels independently of the fixed barrel and frame.
     const t=pistol.slideTime-(game.player.weapon.slideTime||0)
     const locked=!game.player.weapon.ammo&&progress<.82
     const slide=Math.round(4*ease(t,0,.025)*(locked?1:1-ease(t,.077,pistol.slideTime)))
     box(2,0,10,2,ink);box(9,-1,5,2,dark);box(10,-1,4,1,'#a5b2b7')
     box(2-slide,-2,12,3,'#13232e');box(3-slide,-2,10,2,'#647985')
     box(11-slide,-2,2,1,'#99ffe6')
     for(let i=4;i<=6;i+=2)box(i-slide,-2,1,2,'#394854')
     if(slide){
      box(10-slide,-2,slide,2,'#060e16')
      box(10-slide,0,slide,1,'#425261')
     }
     box(4,1,3,4,ink)
     if(held)triggerHand(box,3,1)
     if(held&&progress){
      const fetch=ease(progress,.12,.42),insert=ease(progress,.44,.74)
      const returnGrip=ease(progress,.78,.96)
      const x=Math.round(5-4*fetch+3*insert+returnGrip)
      const y=Math.round(2+4*fetch-2*insert-2*returnGrip)
      supportArm(box,x,y)
      if(progress>=.4&&progress<.76){
       box(x+1,y-2,2,4,'#25333d');box(x+1,y-2,1,3,'#85949a')
      }
      glove(box,x,y)
     }else if(held)glove(box,5,2)
     if(flash>0){
      const k=flash/.09
      glow(16,0,10+18*k,'#ff9c36bd')
      box(14,-2,3+9*k,4,'#ff8123')
      box(16,-1-4*k,2,2+8*k,'#ffc438')
      box(14,-1,4+10*k,2,'#fff6ab')
      box(15,-2,4,4,'#fffdea')
     }
    }

    const sprites=new WeakMap()
    function drawZombie(owner,frame,flash=false){
     let sprite=sprites.get(owner)
     if(!sprite){
      const tile=env.document.createElement('canvas')
      tile.width=64;tile.height=48
      sprite={tile,ctx:tile.getContext('2d')}
      sprites.set(owner,sprite)
     }
     if(sprite.frame!==frame||sprite.flash!==flash){
      const ctx=sprite.ctx
      ctx.clearRect(0,0,64,48)
      for(const [x,y,color] of frame.pixels){
       ctx.fillStyle=color
       ctx.fillRect(x+32,y+42,1,1)
      }
      if(flash){
       ctx.globalCompositeOperation='source-atop'
       ctx.fillStyle='#ffcb9c88';ctx.fillRect(0,0,64,48)
       ctx.globalCompositeOperation='source-over'
      }
      sprite.frame=frame;sprite.flash=flash
     }
     game.render.context.drawImage(sprite.tile,-32,-42)
    }

    function drone(x,y,f){
     oval(x,y,10,4,'#0e152466')
     game.render.context.save()
     game.render.context.translate(x,y)
     drawZombie(f,zombieFrame(f,game.mission.time),f.hit>.045)
     game.render.context.restore()
    }

    return {
      drawShell,
      drawMagazine,
      drawShotgun,
      drawWeaponModel,
      explorer,
      prone,
      drawZombie,
      drone
    }
  }

  Object.assign(Ashfall, { createRenderActors })
})(window.Ashfall)
