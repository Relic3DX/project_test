(function (Ashfall) {
  'use strict'

  const { grenade, zombieFrame, craterDepth, ix, iy, centerX, centerY, clamp, createRandom } = Ashfall

  function createRenderWater(game, modules, env) {
    const { box } = modules.isoPrimitives

    const lakeCache=new WeakMap(),waveCache=new WeakMap()

    // Bake the lake bed once and keep the shallow strip for moving wave crests.
    function lakeArt(lake){
     if(lakeCache.has(lake))return lakeCache.get(lake)
     const rnd=createRandom(game.world.seed^Math.floor(lake.x*73939+lake.y*19391))
     const tile=env.document.createElement('canvas'),h=Math.ceil(lake.r/Math.SQRT2)+14
     tile.width=h*4;tile.height=h*2
     const a=tile.getContext('2d')
     a.translate(h*2,h)
     const ripples=[],banks=[],pads=[],shallows=[],reeds=[]
     const shore=['#99905c','#858369','#bc8858'][game.mission.region]
     for(let y=-h;y<h;y++){
      const wave=Math.sin(y*.23)*2+Math.sin(y*.63)*1.5
      for(let x=-2*h;x<2*h;x++){
       const depth=modules.worldLakes.lakeDepth(lake,y+x/2,y-x/2)
       if(depth< -8)continue
       const grit=rnd(),d=depth+grit*1.6-.8
       if(depth<0){
        if(d< -5-grit*3)continue
        a.fillStyle=d< -4?'#302e2880':d< -2?shore:d< -1?'#79664a':'#403e36'
        if(depth< -2&&grit<.035)banks.push({x,y})
       }else{
        if(depth<6)shallows.push({x,y,depth,phase:x*.081+y*.12+Math.sin(y*.16-x*.04)})
        const band=d+wave+2*Math.sin(x*.078+y*.15)+rnd(2)
        a.fillStyle=depth<1.6?'#90bc9d':depth<4?'#569991':band<10?'#397f80':
         band<20?'#306976':band<33?'#29566b':band<51?'#22495e':'#203f56'
        if(depth>6&&grit<.021){
         a.fillStyle=grit<.012?'#80cec52b':'#132d4433'
         a.fillRect(x-2-Math.floor(rnd(5)),y,5,1)
        }
        if(depth>12&&grit>.997)ripples.push({x,y,phase:rnd(6.28),w:2+Math.floor(rnd(7))})
        if(depth>9&&depth<19&&grit<.0018)pads.push({x,y})
       }
       a.fillRect(x,y,1,1)
      }
     }
     for(const pad of pads)pad.color=rnd()<.24?'#ffdcbc':'#a5b769'
     for(const {x,y} of banks){
      if(rnd()<.55){
       a.fillStyle='#343e3b';a.fillRect(x-2,y,5,2)
       a.fillStyle='#898878';a.fillRect(x-1,y-1,3,2)
       a.fillStyle='#c2b798';a.fillRect(x-1,y-1,2,1)
      }else{
       const blades=Array.from({length:5},()=>2+Math.floor(rnd(7)))
       reeds.push({x,y,blades,phase:x*.034+y*.021,offset:y*.13})
      }
     }
     const art={tile,ripples,shallows,reeds,pads}
     lakeCache.set(lake,art)
     return art
    }

    function lakeTile(lake){return lakeArt(lake).tile}

    // All explosions share the same distorted rings. Only depth depends on the lake.
    let blastRings
    function rings(limit){
     const bands=Array.from({length:limit+3},()=>[])
     let size=0
     for(let v=-Math.floor(limit/2);v<=limit/2;v++)for(let u=-limit;u<=limit;u++){
      const r=Math.hypot(u,2*v)
      if(r>limit)continue
      const texture=Math.sin(u*.21+v*.39)+.5*Math.sin(u*.63-v*.13)
      const distance=r+texture*Math.min(1,limit/55)
      bands[Math.max(0,Math.floor(distance))].push({u,v,distance,texture,index:size++})
     }
     return {bands,size}
    }

    function waveBed(blast,limit=98){
     const depth=modules.worldLakes.lakeDepth
     const lake=game.world.lakes.find(l=>depth(l,blast.x-l.x,blast.y-l.y)>=0)
     if(!lake)return null
     const {bands,size}=limit===98?(blastRings??=rings(limit)):rings(limit)
     return {bands,banks:new Float64Array(size),shore:[],next:0,lake,dx:blast.x-lake.x,dy:blast.y-lake.y}
    }

    const crestColors=['#cff4dc','#90bc9d','#569991']
    const pixels=crestColors.map(()=>[])
    function crestColor(d,p){
     return d<.48&&p.texture>-.45?0:d<1?1:2
    }

    function crest(bed,x,y,radius,fade,scale){
     if(!bed)return
     const {bands,banks,shore,lake,dx,dy}=bed
     // Resolve depth just once as the front reaches each band.
     while(bed.next<=radius&&bed.next<bands.length){
      for(const p of bands[bed.next++]){
       const bank=modules.worldLakes.lakeDepth(lake,dx+p.v+p.u/2,dy+p.v-p.u/2)
       banks[p.index]=bank
       // Maximum wash depth is 1.5 + 1.6 + 1.5*.32 + 1.6.
       if(bank>=0&&bank<5.2)shore.push(p)
      }
     }
     const width=Math.max(1.25,3*scale)
     const ctx=game.render.context
     ctx.globalAlpha=fade
     for(let i=Math.max(0,Math.floor(radius-width));i<=radius&&i<bands.length;i++)for(const p of bands[i]){
      const behind=radius-p.distance
      if(behind<0||behind>width||banks[p.index]<0)continue
      pixels[crestColor(behind*1.65/width,p)].push(p)
     }
     for(let i=0;i<pixels.length;i++){
      ctx.fillStyle=crestColors[i]
      for(const p of pixels[i])ctx.fillRect(Math.floor(x+p.u),Math.floor(y+p.v),1,1)
      pixels[i].length=0
     }
     for(const p of shore){
      const behind=radius-p.distance
      if(behind<=width||behind>47*scale)continue
      const band=1.5+1.6*Math.sin(behind*.095/scale)+p.texture*.32
      const d=Math.abs(banks[p.index]-band)
      if(d>=1.6)continue
      game.render.context.globalAlpha=fade*(1-behind/(47*scale))
      box(x+p.u,y+p.v,1,1,crestColors[crestColor(d,p)])
     }
    }

    function drawLakes(cx,cy){
     for(const lake of game.world.lakes){
      const x=Math.round(ix(lake)),y=Math.round(iy(lake))
      if(Math.abs(x-cx)>centerX+lake.r*1.42+28||Math.abs(y-cy)>centerY+lake.r*.71+14)continue
      const {tile,shallows,ripples,pads,reeds}=lakeArt(lake)
      game.render.context.drawImage(tile,x-tile.width/2,y-tile.height/2)
      const waves=game.combat.blasts.filter(b=>b.water&&modules.worldLakes.lakeDepth(lake,b.x-lake.x,b.y-lake.y)>=0)
      function displacement(item){
       let motion=0
       for(const b of waves){
        const distance=Math.hypot(x+item.x-ix(b),2*(y+item.y-iy(b)))
        if(distance>=96)continue
        const age=game.mission.time-b.born
        const front=14+82*(1-Math.exp(-age*.92))
        if(distance>front)continue
        const amplitude=(1-age/grenade.waveDuration)**2*(1-distance/110)
        motion+=amplitude*Math.sin(age*10-distance*.22)*Math.min(1,(front-distance)/6)
       }
       return motion
      }
      // The crest follows the local depth contour, never crossing onto land.
      const swell=game.mission.time*.85+game.environment.windPhase*.65
      for(const s of shallows){
       const phase=swell+s.phase-(s.x*game.environment.flow.x+s.y*game.environment.flow.y)*.04
       const crest=2.7+(1.45+game.environment.wind)*Math.sin(phase)
       if(Math.abs(s.depth-crest)>.58)continue
       const glint=Math.sin(phase*.63+s.y*.08)
       if(glint>-.35)box(x+s.x,y+s.y,1,1,glint>.55?'#cff4dca8':'#a4dfcd66')
      }
      for(const r of ripples){
       const bob=displacement(r)
       const phase=game.mission.time*1.05+game.environment.windPhase*.3+r.phase+bob*.65
       const w=Math.round(r.w*(.5+.5*Math.sin(phase)))
       if(w)box(x+r.x+Math.round(2*game.environment.flow.x*Math.cos(phase)+bob*4)-Math.floor(w/2),y+r.y+Math.round(game.environment.flow.y*Math.cos(phase)+bob*2),w,1,w>5?'#b8eee99c':'#94d9d766')
      }
      for(const pad of pads){
       const bob=displacement(pad)
       const phase=swell-(pad.x*game.environment.flow.x+pad.y*game.environment.flow.y)*.1
       const u=x+pad.x+Math.round(Math.cos(phase)*(.65+game.environment.wind)+bob*3)
       const v=y+pad.y+Math.round(.6*Math.sin(phase)+bob*2)
       box(u-3,v,6,2,'#153e46')
       box(u-3,v-1,6,1,'#668954');box(u-2,v,4,1,'#668954')
       box(u-1,v-2,2,1,pad.color)
      }
      for(const tuft of reeds){
       const bend=modules.renderTerrain.grassBend(tuft)+displacement(tuft)*1.4,base=y+tuft.y
       for(let j=0;j<tuft.blades.length;j++){
        const len=tuft.blades[j],root=x+tuft.x+j-2
        const tip=Math.round(bend*len*.52)
        game.render.context.fillStyle=j%2?'#768342':'#475531'
        for(let k=1;k<=len;k++)game.render.context.fillRect(root+Math.round(tip*(k/len)**2),base-k,1,1)
        box(root+tip,base-len-1,1,2,len>7?'#a56539':'#b3b962')
       }
      }
     }
     for(const blast of game.combat.blasts){
      if(!blast.water)continue
      const age=game.mission.time-blast.born,x=ix(blast),y=iy(blast)
      if(Math.abs(x-cx)>centerX+110||Math.abs(y-cy)>centerY+60)continue
      if(!waveCache.has(blast))waveCache.set(blast,waveBed(blast))
      const fade=Math.max(0,1-age/grenade.waveDuration)**1.25
      game.render.context.save()
      for(let n=0;n<4;n++){
       const t=age-n*.54
       if(t<0)continue
       const radius=14+82*(1-Math.exp(-t*.92))
       crest(waveCache.get(blast),x,y,radius,fade*(1-.14*n),1)
      }
      game.render.context.restore()
     }
     for(const bit of game.effects.debris){
      if(bit.kind!=='splash'||bit.age>=.42||Math.abs(bit.x-cx)>centerX+40||Math.abs(bit.y-cy)>centerY+20)continue
      const limit=Math.ceil(12*bit.scale)
      if(!waveCache.has(bit))waveCache.set(bit,waveBed({x:bit.y+bit.x/2,y:bit.y-bit.x/2},limit))
      const t=bit.age/.42
      game.render.context.save()
      crest(waveCache.get(bit),Math.round(bit.x),Math.round(bit.y),limit*(.15+.85*t),1-t,limit/98)
      game.render.context.restore()
     }
    }

    function drawMoisture(cx,cy,sun,visibleEnemies=[]){
     const wet=game.environment.wetness*(1-game.environment.snow)
     const moisture=game.environment.weather.air?clamp(1-(game.environment.weather.air.temp-modules.worldClimate.dewPoint(game.environment.weather.air))/4,0,1)*clamp(game.environment.weather.air.temp,0,1):1
     const dew=moisture*clamp(1-Math.abs(game.save.world.minutes-410)/110,0,1)*sun.direct*(1-game.environment.snow)*(1-wet)
     if(wet>.03){
      const opacity=wet*(1-modules.coreClock.darkness()*.65)
      const actors=[game.player,...visibleEnemies].map(actor=>({
       actor,x:Math.round(ix(actor)),y:Math.round(iy(actor))+Math.round(craterDepth(game,actor))
      }))
      const trees=game.world.obstacles.filter(t=>t.kind==='tree'&&Math.abs(ix(t)-cx)<centerX+65&&Math.abs(iy(t)-cy)<centerY+105)
      for(const pool of game.environment.puddles){
       const {x,y,phase}=pool
       if(Math.abs(x-cx)>centerX+24||Math.abs(y-cy)>centerY+12)continue
       const r=Math.round(pool.size*Math.sqrt(wet)),h=Math.max(1,Math.round(r*.37))
       if(r<2)continue
       const nearby=actors.filter(a=>Math.abs(a.x-x)<r+32&&a.y<=y+h+2&&a.y>=y-h-28)
       if(nearby.length)game.render.context.beginPath()
       const reflections=trees.filter(t=>iy(t)<=y+h&&iy(t)+t.height*.67>=y-h&&Math.abs(ix(t)-x)<r+t.radius)
       for(let j=-h;j<=h;j++){
        const span=Math.max(1,Math.round(r*Math.sqrt(1-(j/(h+.35))**2)+Math.sin(phase*3+j)*1.6))
        const left=x-span+Math.round(Math.sin(phase+j*.76)*2)
        const width=span*2
        game.render.context.globalAlpha=opacity
        box(left-1,y+j,width+2,1,'#293a3e86')
        box(left,y+j,width,1,j===-h?'#233c46bb':j===h?'#7b9b9899':'#4a7885a8')
        if(span<3)continue
        if(nearby.length)game.render.context.rect(left+1,y+j,width-2,1)
        box(left+2,y+j,width-4,1,j<0?'#24485685':'#578d9a64')
        const ripple=Math.sin(phase+game.mission.time*1.8+j*.9)
        game.render.context.globalAlpha=opacity*.26
        for(const tree of reflections){
         const row=112-Math.round((y+j-iy(tree))*1.5)
         if(row<0||row>=112)continue
         const base=Math.round(ix(tree)+ripple)-40
         const start=Math.max(base,left+1),end=Math.min(base+80,left+width-1)
         if(end>start)game.render.context.drawImage(modules.renderVegetation.buildTree(tree).sprite,start-base,row,end-start,1,start,y+j,end-start,1)
        }
        game.render.context.globalAlpha=opacity
        if((j+h)%3===1)box(left+Math.floor(span*(.65+.42*ripple)),y+j,Math.ceil(span*.48),1,'#badfe18f')
        if(j%2===0)box(left+width-2,y+j,1,1,'#c5e1ce94')
       }
       if(nearby.length){
        const g=game.render.context
        g.save()
        g.clip()
        g.globalAlpha=opacity*.36
        for(const a of nearby){
         g.save()
         g.translate(a.x+Math.round(Math.sin(game.mission.time*2+phase)*.7),a.y)
         g.scale(1,-.68)
         if(a.actor===game.player)modules.renderActors.explorer(0,0)
         else{
          g.globalAlpha*=modules.renderAnimation.alpha(a.actor)
          modules.renderActors.drawZombie(a.actor,zombieFrame(a.actor,game.mission.time),a.actor.hit>.045)
         }
         g.restore()
        }
        g.restore()
        g.beginPath()
       }
      }
     }
     if(dew>.01)for(let i=0;i<game.render.grassTips.length;i+=7){
      const tuft=game.render.grassTips[i]
      if(Math.abs(tuft.x-cx)>centerX||Math.abs(tuft.y-cy)>centerY)continue
      const shine=Math.sin(game.mission.time*2+tuft.phase+i)
      if(shine<.86)continue
      game.render.context.globalAlpha=dew*(shine-.86)/.14
      box(tuft.x,tuft.y-3,1,1,'#e4fffd')
      if(shine>.99)box(tuft.x-1,tuft.y-3,3,1,'#d7fff780')
     }
     game.render.context.globalAlpha=1
    }

    return {
      lakeTile,
      drawLakes,
      drawMoisture
    }
  }

  Object.assign(Ashfall, { createRenderWater })
})(window.Ashfall)
