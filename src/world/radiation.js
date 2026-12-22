(function (Ashfall) {
  'use strict'

  const { ix, iy, createRandom } = Ashfall

  function createWorldRadiation(game, modules, env) {
    // The stained soil, map and damage check share one isometric pixel mask.
    function radiationPatch(center,r){
     const rnd=createRandom(game.world.seed^Math.imul(Math.floor(center.x),73939)^Math.imul(Math.floor(center.y),19391))
     const rx=Math.ceil(r*2.35),ry=Math.ceil(rx/2)
     const width=2*rx+1,height=2*ry+1,mask=new Uint8Array(width*height),colors=new Uint8Array(width*height)
     const originX=Math.round(ix(center)),originY=Math.round(iy(center))
     const angle=rnd(Math.PI),cos=Math.cos(angle),sin=Math.sin(angle)
     const field=Float32Array.from({length:4096},()=>rnd()-.5)
     function noise(x,y){
      const u=Math.floor(x),v=Math.floor(y)
      const at=(i,j)=>field[(i&63)+64*(j&63)]
      const mix=(l,h,t)=>l+(h-l)*t*t*(3-2*t)
      return mix(mix(at(u,v),at(u+1,v),x-u),mix(at(u,v+1),at(u+1,v+1),x-u),y-v)
     }
     const lobes=[[0,0,.74]]
     for(let j=0;j<7;j++){
      const t=j*2.4+rnd(.65),reach=.48+rnd(.42)
      lobes.push([Math.cos(t)*reach,Math.sin(t)*reach*.77,.29+rnd(.32)])
     }
     const wet=[]
     for(let y=-ry;y<=ry;y++)for(let x=-rx;x<=rx;x++){
      const u=originY+y+(originX+x)/2,v=originY+y-(originX+x)/2
      if(u<0||v<0||u>=game.world.width||v>=game.world.height)continue
      const dx=(u-center.x)/r,dy=(v-center.y)/r
      const s=dx*cos+dy*sin,t=dy*cos-dx*sin
      let depth=-2
      for(const [sx,sy,size] of lobes){
       const b=s-sx,c=t-sy
       const d2=b*b+c*c
       if(d2<(size-depth)*(size-depth)&&size>depth)depth=size-Math.sqrt(d2)
      }
      if(depth<-.52||modules.worldRoads.onRoad(u,v,19)||(game.world.exit&&(u-game.world.exit.x)**2+(v-game.world.exit.y)**2<game.world.exitRadius**2))continue
      const grain=noise(u/4,v/4),pool=noise(u/13,v/13)
      const warp=.41*pool+.19*grain+.075*noise(u/1.6,v/1.6)
      depth+=warp
      if(depth<-.18)continue
      const index=(y+ry)*width+x+rx
      if(depth>=0){
       mask[index]=1
       wet.push(index)
       const damp=depth+.23*noise(u/8,v/8)+.12*grain
       colors[index]=damp<.12?1:damp<.27?2:damp<.48?3:4
       if(grain>.28&&pool>.02)colors[index]=5
       if(depth>.22&&Math.abs(noise(x/9,y/1.7))<.035)colors[index]=6
       if(depth<.09&&rnd()<.12)colors[index]=7
      }else{
       // Damp earth fades out beyond the purple, hazardous ground.
       if(rnd()>1+depth*5)continue
       colors[index]=grain>0?8:9
      }
     }
     const motes=[]
     for(let i=0;i<32&&wet.length;i++){
      const id=wet[Math.floor(rnd(wet.length))]
      motes.push({x:id%width-rx,y:Math.floor(id/width)-ry,phase:rnd(22),speed:6+rnd(5)})
     }
     return {...center,r,rx,ry,width,height,originX,originY,colors,mask,motes}
    }

    function contaminated(f,o){
     const x=Math.round(ix(o))-f.originX+f.rx,y=Math.round(iy(o))-f.originY+f.ry
     return x>=0&&y>=0&&x<f.width&&y<f.height&&f.mask[y*f.width+x]===1
    }

    return {
      radiationPatch,
      contaminated
    }
  }

  Object.assign(Ashfall, { createWorldRadiation })
})(window.Ashfall)
