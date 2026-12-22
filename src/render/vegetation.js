(function (Ashfall) {
  'use strict'

  const { pressure, ix, iy, clamp, createRandom, foliage } = Ashfall

  function createRenderVegetation(game, modules, env) {
    const sprites=new WeakMap()

    function buildTree(t){
     if(sprites.has(t))return sprites.get(t)
     const rnd=createRandom(t.treeSeed)
     const h=t.height,r=t.radius,k=t.species,slant=Math.round(rnd(7))-3
     const tile=env.document.createElement('canvas'),cap=env.document.createElement('canvas')
     tile.width=cap.width=80;tile.height=cap.height=116
     const ctx=tile.getContext('2d'),frost=cap.getContext('2d')
     const birch=k==='birch',bare=k==='snag'
     const bark=birch?['#3c4143','#a09e87','#ede2c6']:bare?['#232733','#574945','#a58a69']:['#1b262a','#644432','#a37045']
     const palette=foliage(k,rnd())
     function paint(x,y,w,b,color){
      ctx.fillStyle=color;ctx.fillRect(Math.round(40+x),Math.round(112+y),w,b)
     }
     function snowLine(x,y,w,b){
      frost.fillStyle=x<0?'#edf9ff':'#b0c9df'
      frost.fillRect(Math.round(40+x),Math.round(112+y),w,b)
     }
     function branch(x,y,u,v,size){
      const n=Math.max(Math.abs(x-u),Math.abs(y-v),1)
      for(let i=0;i<=n;i++){
       const a=x+(u-x)*i/n,b=y+(v-y)*i/n
       paint(a-size,b-size,2*size+1,2*size+1,bark[0])
       paint(a-size+1,b-size,Math.max(1,size),size+1,bark[1])
      }
     }
     let cutCenter,cutWidth
     const top=bare?h-3:h*.81
     for(let i=0;i<top;i++){
      const w=Math.max(1,Math.round(t.trunk*(1-i/h*.85)))
      const x=slant*i/h+Math.sin(i*.14)*.6
      if(i===8){cutCenter=Math.round(x);cutWidth=w}
      paint(x-w,-i,2*w+1,1,bark[0])
      paint(x-w+1,-i,w+1,1,bark[1])
      if(!birch||i%7>1)paint(x-w+1,-i,w,1,bark[2])
     }
     for(const d of [-1,1])branch(0,-4,d*(t.trunk+2),0,1)
     // Stagger the lit edges and shadows of individual leaf clusters.
     function leaves(x,y,w,b){
      w=Math.max(2,Math.round(w));b=Math.max(2,Math.round(b))
      for(let i=-w;i<=w;i++){
       const arc=Math.sqrt(1-i*i/(w*w))
       const a=y-Math.round(arc*b+rnd(3)),n=Math.round(arc*b*1.86+rnd(3))+2
       paint(x+i,a,1,n,palette[0])
       paint(x+i,a,1,Math.ceil(n*.82),palette[1])
       paint(x+i,a,1,Math.ceil(n*(i<0?.65:.44)),palette[2])
       paint(x+i,a,1,Math.ceil(n*(i<0?.37:.16)),palette[3])
       if(rnd()<.52)paint(x+i,a,1,1+Math.floor(rnd(2)),palette[4])
       if(rnd()<.92)snowLine(x+i,a-1,1,1+Math.round(arc*b*.32))
      }
      for(let i=0;i<w;i++){
       const a=x+(rnd(1.6)-.8)*w
       paint(a,y+(rnd(1.2)-.7)*b,2,1,palette[a<x?3:2])
      }
     }
     if(['spruce','fir','larch'].includes(k)){
      const tiers=k==='fir'?7:k==='larch'?6:5
      const base=k==='larch'?.25:.14
      for(let j=0;j<tiers;j++){
       const f=j/tiers,w=Math.max(2,Math.round(r*(1-.82*f)*(.9+rnd(.18))))
       const bottom=-h*(base+(.80-base)*f)
       const length=h*(1-base)*(.33-.11*f)
       for(let i=-w;i<=w;i++){
        const edge=Math.abs(i/w),x=i+slant*f
        const a=bottom-length*(1-edge*.77)-rnd(2)
        const n=Math.ceil(length*(1-.82*edge)+rnd(3))
        paint(x,a,1,n+1,palette[0])
        paint(x,a,1,Math.ceil(n*.82),palette[i>0?1:2])
        paint(x,a,1,Math.ceil(n*.47),palette[i>1?2:3])
        if(i<0&&rnd()<.52)paint(x,a,1,2,palette[4])
        snowLine(x,a-1,1,Math.ceil(n*.22))
       }
      }
     }else{
      const pine=k==='pine'
      const start=pine?.52:bare?.25:birch?.31:.24
      const groups=[]
      for(let j=0;j<9;j++){
       if(bare&&rnd()<.17)continue
       const d=j%2?1:-1,f=j/9
       const y=-h*(start+(.84-start)*f)+(bare?rnd(6)-3:0)
       const w=d*r*(bare?.26+rnd(.6):.48+rnd(.24))*(1-f*.52)
       const x=slant*(-y/h),b=y-h*(.065+rnd(.07))
       branch(x,y,w*.55,y-3,1);branch(w*.55,y-3,w,b,1)
       if(bare){
        branch(w*.55,y-3,w*.52,b-4,0)
        branch(w,b,w+d*3,b-4,0)
        snowLine(w*.55,y-5,2,1)
       }else groups.push([w,b,r*(pine?.41:.39),h*(pine?.064:birch?.125:.11)])
      }
      for(const group of groups)leaves(...group)
      if(!bare)leaves(slant,-h*.87,r*.49,h*.12)
     }
     const art={sprite:tile,cap,cutCenter,cutWidth}
     sprites.set(t,art)
     return art
    }

    function treeBend(t,depth=false){
     const phase=game.environment.windPhase+ix(t)*.011+iy(t)*.006
     const gust=.66+.25*Math.sin(phase)+.09*Math.sin(phase*2.2+t.variant)
     const bend=game.environment.wind*gust*t.height*.19
     return t.flex*(pressure(game,ix(t),iy(t),depth)*(depth?8:17)+(depth?game.environment.flow.y*bend*.45:1.1*Math.sin(phase+t.variant*.1)+game.environment.flow.x*bend))
    }

    function shadowTree(t){
     const art=buildTree(t)
     if(!art.shadow){
      const tile=env.document.createElement('canvas')
      tile.width=art.sprite.width;tile.height=art.sprite.height
      const ctx=tile.getContext('2d')
      ctx.drawImage(art.sprite,0,0)
      ctx.globalCompositeOperation='source-in'
      ctx.fillStyle='#122139';ctx.fillRect(0,0,tile.width,tile.height)
      art.shadow=tile
     }
     return art.shadow
    }

    function drawTree(t,x,y){
     const {sprite,cap}=buildTree(t)
     const bend=treeBend(t),depth=treeBend(t,true)
     game.render.context.save()
     game.render.context.translate(x,y)
     game.render.context.scale(1,1-depth/t.height)
     const top=Math.max(0,112-t.height-9)
     const shake=t===game.harvesting.target&&game.harvesting.progress*3%1>.75?Math.round(2*Math.sin(game.mission.time*85)):0
     for(let row=top;row<116;){
      const rows=Math.min(5,(row<104?104:116)-row)
      const reach=clamp((112-row-3)/t.height,0,1)
      const offset=Math.round(bend*reach*reach)+(row<104?shake:0)
      game.render.context.drawImage(sprite,0,row,80,rows,-40+offset,-112+row,80,rows)
      if(game.environment.snow){
       const alpha=game.render.context.globalAlpha
       game.render.context.globalAlpha=alpha*game.environment.snow
       game.render.context.drawImage(cap,0,row,80,rows,-40+offset,-112+row,80,rows)
       game.render.context.globalAlpha=alpha
      }
      row+=rows
     }
     game.render.context.restore()
    }

    return {
      buildTree,
      shadowTree,
      treeBend,
      drawTree
    }
  }

  Object.assign(Ashfall, { createRenderVegetation })
})(window.Ashfall)
