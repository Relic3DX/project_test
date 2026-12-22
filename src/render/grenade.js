(function (Ashfall) {
  'use strict'

  const { ix, iy, clamp, centerX, centerY, grenade } = Ashfall

  function grenadeSprite(box,x,y,pinned){
   box(x-3,y-3,7,7,'#0c191a');box(x-2,y-4,5,9,'#0c191a')
   box(x-2,y-3,5,6,'#233d2c');box(x-1,y+3,3,1,'#172a21')
   for(const i of [-2,1]){
    box(x+i,y-2,2,2,i<0?'#61804a':'#405e34')
    box(x+i,y+1,2,2,i<0?'#425b32':'#304525')
   }
   box(x-1,y-3,3,1,'#8da363');box(x-1,y-5,3,2,'#303b3c')
   box(x-1,y-5,3,1,'#a4aaa0')
   if(pinned){
    box(x+2,y-5,2,1,'#7c847c');box(x+3,y-4,1,5,'#67736c')
    box(x-3,y-5,2,1,'#d0ca99');box(x-3,y-4,1,1,'#998f72')
   }
  }

  function sinkingBubbles(box,x,y,t){
   if(t>=.75)return
   for(let i=0;i<5;i++){
    const k=t*1.6-i*.1
    if(k>0&&k<1)box(x+Math.sin(i*9+k*4)*4,y-k*6,1,1,'#c2e9ed')
   }
  }

  function drawGrenade(game,modules,path){
   const {box,oval}=modules.isoPrimitives
   if(path.submerged){
    const t=game.mission.time-path.born-path.duration-grenade.release
    sinkingBubbles(box,ix(path.target),iy(path.target),t)
    return
   }
   const age=game.mission.time-path.born
   const t=clamp((age-grenade.release)/path.duration,0,1)
   const point=modules.systemsFire.bottlePoint(path,t)
   const g=game.render.context
   const u=ix(path),v=iy(path),side=path.side
   if(age<grenade.release){
    const k=age/grenade.release
    const hand=u+side*(6-16*path.pull)*(1-k),y=v-16-4*path.pull-6*Math.sin(k*Math.PI)
    box(hand-3,y+1,6,4,'#a86935')
    grenadeSprite(box,hand,y,false)
    return
   }
   const landed=age-grenade.release-path.duration
   const rolling=clamp(landed/.52,0,1),travel=1-(1-rolling)**2
   point.x+=(ix(path.target)-ix(path.landing))*travel
   point.y+=(iy(path.target)-iy(path.landing))*travel
   const bounce=Math.abs(Math.sin(rolling*9.425))*7*(1-rolling)**2
   const h=point.h+4+bounce
   oval(point.x,point.y,5,2,'#0d161a88')
   g.save()
   g.translate(Math.round(point.x),Math.round(point.y-h))
   g.rotate(t*10+travel*2.7*Math.sign(ix(path.target)-ix(path.landing)))
   grenadeSprite(box,0,0,false)
   g.restore()
   if(t===1){
    const left=clamp(1-age/grenade.fuse,0,1)
    box(point.x-9,point.y-16,18,4,'#101c22')
    box(point.x-8,point.y-15,Math.ceil(16*left),2,left<.3?'#ff633a':'#ffd464')
   }
  }

  // Sample the surface at each pixel so a single crater can straddle a road or shoreline.
  function craterTile(game,modules,env,pit){
   const tile=env.document.createElement('canvas')
   tile.width=113;tile.height=61
   const ctx=tile.getContext('2d')
   const soil=['#635036','#544e40','#77513b'][game.mission.region]
   for(let y=-30;y<=30;y++)for(let x=-56;x<=56;x++){
    const angle=Math.atan2(2*y,x)
    const noise=Math.sin(47*x+137*y+pit.phase)*43758
    const grain=noise-Math.floor(noise)
    const radius=Math.hypot(x,2*y)/Math.SQRT2
    const r=radius+1.6*Math.sin(7*angle+pit.phase)+Math.sin(13*angle)+3*grain
    if(r>36||r>28&&grain<(r-28)/8)continue
    const u=pit.x+y+x/2,v=pit.y+y-x/2
    if(modules.worldLakes.byWater(u,v))continue
    const road=modules.worldRoads.onRoad(u,v,16)
    const rim=pit.snow>.4?'#b7c1bd':road?'#827e74':soil
    const base=road?'#343539':game.environment.wetness>.45?'#302c29':soil
    let color
    if(r<17)color=grain<.2?'#211e1d':'#15171a'
    else if(r<23)color=y<0?'#100f11':grain<.35?base:'#302827'
    else if(r<27)color=y<0&&grain>.25?rim:base
    else color=grain>.7?base+'b0':'#1917198c'
    ctx.fillStyle=color
    ctx.fillRect(x+56,y+30,1,1)
   }
   return tile
  }

  const craterTiles=new WeakMap()

  function drawCraters(game,modules,env,cx,cy){
   for(const pit of game.world.craters){
    const x=Math.round(ix(pit)),y=Math.round(iy(pit))
    if(Math.abs(x-cx)>centerX+57||Math.abs(y-cy)>centerY+31)continue
    if(!craterTiles.has(pit))craterTiles.set(pit,craterTile(game,modules,env,pit))
    game.render.context.globalAlpha=1-.8*Math.max(0,game.environment.snow-pit.snow)
    game.render.context.drawImage(craterTiles.get(pit),x-56,y-30)
    game.render.context.globalAlpha=1
   }
  }

  function drawBlast(game,modules,blast){
   const {box,glow}=modules.isoPrimitives
   const g=game.render.context,age=Math.max(0,game.mission.time-blast.born),water=blast.water
   const wave=1-Math.exp(-age*10),phase=blast.phase
   g.save()
   g.translate(Math.round(ix(blast)),Math.round(iy(blast)))
   if(age<.48){
    g.globalAlpha=1-age/.48
    glow(0,-8,114,water?'#b3edff64':'#ffb331ed')
   }
   if(age<.71){
    const dust=water?['#78a6af','#afd5da','#ecffff']:['#817e79','#b9b8b2','#f7f5ea']
    for(let i=0;i<96;i++){
     const t=(age-i%5*.009)/(.46+i%7*.04)
     if(t<0||t>=1)continue
     const a=i*2.4+phase,r=(grenade.radius*Math.SQRT2+Math.sin(i*17)*8)*(1-(1-t)**4)
     const x=Math.cos(a)*r,y=Math.sin(a)*r*.5
     g.globalAlpha=.87*(1-t)**1.4
     for(let j=0;j<5;j++){
      const drift=Math.sin(i*37+j*11)*t*11
      const lift=(2+j*2)*4*t*(1-t)
      box(x+drift,y-lift+Math.cos(i+j)*3,(2+(i+j)%5)/2,(1+j%3)/2,dust[(i+j)%3])
     }
    }
   }
   // Only the cooling smoke rises above the expanding flash.
   for(let i=0;i<32;i++){
    const a=i*2.4+phase,t=age-i%6*.018
    if(t<0)continue
    const life=t/(1.1+i%7*.11)
    if(life>=1)continue
    const heat=.21+i%5*.055,hot=t<heat
    const spread=wave*(10+i%8*6),rise=Math.max(0,t-heat)*(32+i%5*12)
    const x=Math.round(Math.cos(a)*spread+game.environment.wind*game.environment.flow.x*Math.max(0,t-heat)*25)
    const y=Math.round(Math.sin(a)*spread*.43-rise-3)
    const size=Math.ceil((7+i%6*2.2)*(.3+wave)*(1-life*.58))
    const cell=(water&&!hot?.5:1)*(hot?Math.min(3,Math.ceil(size*.15)):Math.max(1,Math.round(size*.32)))/2
    const extent=hot?5:3
    const shades=water?['#5d7983','#89a6b0','#d3ffff']:hot?['#ac2e1b','#ed541c','#ff9d20','#ffe46a','#fff6b8']:['#302c30','#484348','#655e5a']
    g.globalAlpha=hot?1:clamp((1-life)*1.5,0,1)*.82*(1-life*.55)
    for(let j=-extent;j<=extent;j++)for(let k=-extent;k<=extent;k++){
     const grain=Math.sin(i*53+j*137+k*23)
     const radius=(j*j+k*k)*(hot?.43:1)
     if(radius>9+4*grain||grain<life*1.6-1.8)continue
     const light=j+k*.45+grain
     const index=hot&&!water?clamp(Math.floor(5-radius*.34+grain-t/heat*2.3),0,4):light< -1.7?2:light<1?1:0
     box(x+k*cell+Math.round(1.5*Math.sin(j+age*6)),y+j*cell,cell,cell,shades[index])
    }
   }
   if(age<.24){
    g.globalAlpha=1-age/.24
    glow(0,-7,water?31:79,water?'#ddfbff88':'#fff8bee8')
   }
   if(age<.87){
    g.globalAlpha=1-age/.87
    for(let i=0;i<56;i++){
     const a=i*2.4+phase,d=age*(54+i%11*15)
     const x=d*Math.cos(a),y=d*Math.sin(a)*.5-age*(68+i%7*21)+age*age*132
     if(y>d*Math.sin(a)*.5)continue
     box(x,y,1,2,water?'#b7e6ea':'#ff862b')
     box(x,y,1,1,'#fff9c9')
    }
   }
   g.restore()
  }

  Object.assign(Ashfall, { grenadeSprite, sinkingBubbles, drawGrenade, drawCraters, drawBlast })
})(window.Ashfall)
