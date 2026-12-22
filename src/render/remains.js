(function (Ashfall) {
  'use strict'

  // Project the same rotating trunk axis onto the ground for the shadow.
  function fallingTree(ctx,t,x,y,age,snow,sun,art){
   if(!art?.sprite||age>=1)return
   const progress=Math.min(1,(age/.82)**2)
   const angle=progress*Math.PI/2-.055*Math.sin(Math.PI*Math.max(0,age-.82)/.18)
   ctx.save()
   ctx.globalAlpha=Math.min(1,(1-age)*8)
   ctx.translate(x,y)
   if(t.fallX){
    if(sun)ctx.transform(1,0,-sun.dx,-sun.dy,0,0)
    ctx.rotate(t.fallX*angle)
    ctx.drawImage(art.sprite,0,0,80,104,-40,-104,80,104)
    if(!sun&&snow){ctx.globalAlpha*=snow;ctx.drawImage(art.cap,0,0,80,104,-40,-104,80,104)}
   }else{
    // Pivot at the cut. Keep the canopy's thickness as the axis crosses eye level.
    const reach=Math.sin(angle),height=Math.cos(angle)
    const dx=sun?sun.dx*height:0,dy=t.fallY*reach+(sun?sun.dy*height:-height)
    const crown=Math.max(9,Math.round(t.height*.57))
    const compressed=Math.max(.56,Math.abs(dy))
    for(let h=0;h<104;h+=2){
     const u=Math.round(dx*h)
     const v=Math.round(dy*h)
     ctx.drawImage(art.sprite,0,102-h,80,2,u-40,v-2,80,3)
    }
    if(!sun){
     const rows=Math.min(104,Math.round(t.height*.68))
     const top=Math.max(0,104-crown-Math.floor(rows/2))
     const y0=Math.round(crown*dy-(104-top-crown)*compressed)
     ctx.globalAlpha*=reach*reach
     ctx.drawImage(art.sprite,0,top,80,rows,-40,y0,80,Math.round(rows*compressed))
     if(snow){ctx.globalAlpha*=snow;ctx.drawImage(art.cap,0,top,80,rows,-40,y0,80,Math.round(rows*compressed))}
    }
   }
   ctx.restore()
  }

  function stump(ctx,box,t,x,y,art){
   const w=art.cutWidth??t.trunk
   if(art.sprite)ctx.drawImage(art.sprite,0,104,80,12,x-40,y-8,80,12)
   x+=art.cutCenter||0
   const birch=t.species==='birch'
   box(x-w,y-8,2*w+1,1,birch?'#91846c':'#59392a')
   box(x-w+1,y-9,2*w-1,2,birch?'#f4dfae':'#d89e59')
   box(x,y-8,1,1,'#a36b40')
   if(w>1)box(x-w+1,y-10,1,2,'#efc985')
  }

  function rubble(box,t,x,y,elapsed){
   const count=Math.round(5+t.r*.6)
   for(let i=0;i<count;i++){
    const a=i*2.4+t.variant
    const duration=.19+i%5*.033
    const k=Math.min(1,elapsed/duration)
    const distance=t.r*(.28+i*13%17/14)*(1-(1-k)**2)
    const u=Math.round(x+Math.cos(a)*distance)
    const ground=Math.round(y+Math.sin(a)*distance*.5)
    const h=t.r*((1-k)*.6+2.6*k*(1-k))
    const v=ground-Math.round(h)
    const r=Math.max(1,Math.round(t.r*(.09+.047*(i%4))))
    box(u-r,ground,2*r+1,1,'#17192277')
    for(let j=-r;j<=r;j++){
     const top=Math.max(1,Math.round((r+1)-Math.abs(j+r*.3)*.65))
     box(u+j,v-top,1,top+1,j<0?'#605c64':'#393945')
     box(u+j,v-top,1,1,t.kind==='ore'&&i%3===0?'#e98d48':j<1?'#ada698':'#7b7881')
    }
   }
  }

  Object.assign(Ashfall, { fallingTree, stump, rubble })
})(window.Ashfall)
