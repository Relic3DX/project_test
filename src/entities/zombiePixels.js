(function (Ashfall) {
  'use strict'

  const { parts, zombieTraits, zombiePose } = Ashfall

  // Ramps run from cold reflected shadow to the sunlit edge.
  const outline='#121b23',blood='#762d32',raw='#be5440',bone='#e5d7ab',eye='#fff68a'
  const skins=[
    ['#453439','#775441','#aa835e','#d2ba84'],
    ['#38393a','#67664f','#97926a','#c6bd86'],
    ['#3b3940','#6f5c58','#a78b76','#d7c6a0'],
    ['#334041','#556a5e','#86987a','#bfca9a']
  ]
  const cloths=[
    ['#192e33','#26504c','#39766a','#63a28a'],
    ['#242b39','#35425a','#516980','#89969a'],
    ['#302b32','#524037','#7d6044','#b59363'],
    ['#252e32','#404c42','#647356','#969d70']
  ]
  const plaid=['#3c2530','#6b3030','#a34431','#da7646']
  const linen=['#38454b','#637b78','#9fafa1','#d2d7b8']
  const boot=['#201f29','#443739','#71553e','#a68963']
  const rag=['#595343','#938465','#cdbe92','#ede1ba']
  const cache=new WeakMap()
  const width=64,origin=42*width+32

  // One labelled raster for drawing, targeting, the fallen body and loose limbs.
  // Overdraw replaces both pigment and label, including the near arm over the ribs.
  function zombieFrame(f,time){
    const tick=Math.floor(time*24)
    const key=[tick,f.missing,f.face,f.walking,f.stride,f.turn,f.attackUntil,f.hit>0,f.hp<=0].join('/')
    const old=cache.get(f)
    if(old?.key===key)return old
    const t=f.traits||zombieTraits(f),p=zombiePose(f,t,tick/24)
    const skin=skins[t.skin],pants=cloths[t.pants]
    const hollow=t.type==='hollow',miner=t.type==='miner',medic=t.type==='medic'
    const shirt=medic?linen:miner?cloths[t.cloth]:hollow?skin:plaid
    const bulk=t.bulk+(!hollow?1:0)
    const labels=new Uint8Array(width*48),colors=[]
    let part=parts.torso
    function dot(x,y,c){
      const i=origin+y*width+x*p.face
      labels[i]=part
      colors[i]=c
    }
    function rect(x,y,w,h,c){
      for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j,c)
    }
    function stroke(x,y,u,v,size,c){
      const steps=Math.max(1,Math.abs(u-x),Math.abs(v-y)),r=size>>1
      for(let i=0;i<=steps;i++){
        const a=x+Math.round((u-x)*i/steps),b=y+Math.round((v-y)*i/steps)
        rect(a-r,b-r,size,size,c)
      }
    }
    function segment(x,y,u,v,w,ramp,shade=0){
      stroke(x,y,u,v,w+2,outline)
      stroke(x,y,u,v,w,ramp[shade])
      stroke(x,y,u,v,w-1,ramp[shade+1])
      stroke(x-(w>>1),y-1,u-(w>>1),v-1,1,ramp[shade+2])
    }
    function stump(x,y){
      rect(x-2,y-1,5,3,'#43232a')
      rect(x-1,y-1,3,2,blood)
      dot(x-1,y,raw);dot(x+1,y+1,bone);dot(x,y+2,blood)
    }

    function drawLeg({leg,z,kneeX:k,kneeY:l,footX:x,footY:y}){
      const a=p.hipX-z*2,b=p.hipY,light=z>0?1:0
      if(f.missing&leg){part=parts.torso;stump(a,b+1);return}
      part=leg
      const calf=hollow||t.tear===light?skin:pants
      segment(k,l,x,y,3,calf,light)
      rect(x-2,y-2,4,3,boot[1]);rect(x-2,y,6,2,boot[0])
      rect(x-2,y,5,1,boot[light+1]);rect(x-2,y-2,2,1,boot[3])
      dot(x+2,y,boot[3])
      if(calf===skin){
        rect(x-1,y-3,3,1,rag[light+1]);dot(x-1,y-4,rag[3])
        dot(k,l+2,blood)
      }
      const w=3+t.bulk
      segment(a,b,k,l-1,w,pants,light)
      rect(k-2,l,3,1,pants[1]);dot(k-2,l+1,pants[2])
      if(t.tear!==2){dot(k,l-1,blood);dot(k+1,l-2,skin[1]);dot(k+2,l-2,pants[0])}
      else rect(k-1,l-2,3,1,pants[3])
    }

    function drawArm({arm,z,shoulderX:a,shoulderY:b,elbowX:k,elbowY:l,handX:x,handY:y}){
      if(f.missing&arm){part=parts.torso;stump(a,b+1);return}
      part=arm
      const light=z>0?1:0,bandaged=t.wrap===light||hollow&&light
      segment(k,l,x,y,3,bandaged?rag:skin,light)
      if(bandaged){
        const mid=Math.round((k+x)/2),row=Math.round((l+y)/2)
        rect(mid-1,row,3,1,rag[1]);dot(mid+1,row-1,rag[3])
        dot(mid-1,row+1,blood);dot(mid,row+2,raw)
      }
      segment(a,b,k,l-1,3+bulk,shirt,light)
      rect(a-1,b-2,3,1,shirt[light+2])
      if(medic){
        rect(a-2,b,5,2,'#ac3b32');rect(a,b-1,1,4,linen[3]);rect(a-1,b,3,1,linen[3])
      }else if(miner){
        rect(a-2,b+1,4,1,'#e3ac45');dot(a-2,b,rag[3])
      }else if(!hollow){
        rect(a-1,b-1,1,4,plaid[0]);rect(a-2,b+1,4,1,plaid[1]);dot(a-1,b+1,outline)
      }else{dot(k,l-2,blood);dot(k+1,l-1,raw)}
      rect(k-1,l,3,1,shirt[0]);dot(k-1,l+1,shirt[2])
      rect(x-1,y,4,2,blood);rect(x-1,y,3,1,skin[light+2])
      for(let i=0;i<3;i++){
        const len=2+(i===1?2:0)+(p.jaw?1:0)
        rect(x-2+2*i,y+1,1,len,skin[0])
        dot(x-2+2*i,y+1,i===1?raw:skin[2])
        dot(x-2+2*i,y+len,i===2?bone:skin[1])
      }
    }

    function drawTrunk(){
      part=parts.torso
      const {hipX:a,hipY:b,chestX:x,chestY:y,headX:h,headY:j}=p
      stroke(x,y,h,j+2,5,skin[0]);stroke(x,y-2,h,j,3,skin[2])
      segment(a,b-2,x,y,6+bulk,shirt,1)
      rect(x-4-bulk,y-2,9+bulk*2,5,shirt[1])
      rect(x-4-bulk,y-2,7+bulk,3,shirt[2]);rect(x-3,y-3,6,1,shirt[3])
      rect(a-4,b-1,9,2,boot[0]);rect(a-3,b-1,5,1,boot[2]);rect(a+2,b-1,2,2,rag[2])
      dot(a-2,b,raw)
      for(let row=0;row<y*-1+b-1;row++){
        const u=x+Math.round((a-x)*row/(b-y)),v=y+row
        if(hollow){
          rect(u-2,v,5,1,skin[1])
          if(row<7){
            rect(u-2,v,5,1,row%2?skin[0]:skin[2])
            if(row%2===0){rect(u,v,2,1,skin[3]);dot(u-2,v+1,blood)}
            dot(u+2,v,skin[1])
          }
        }else if(miner){
          for(const s of [-1,1]){
            rect(u+s*3-1,v,2,1,boot[0])
            dot(u+s*3-1,v,row<4?'#d6983c':boot[2])
          }
          if(row===4)rect(u-3,v,7,1,rag[2])
        }else if(medic){
          rect(u-2,v,5,1,linen[2]);dot(u+1,v,linen[1])
          if(row>4)rect(u-2,v,2,1,row===6?blood:linen[1])
        }else{
          rect(u-3,v,7,1,row%4===2?plaid[0]:plaid[2])
          for(let i=-2;i<4;i+=3)dot(u+i,v,plaid[1])
          dot(u+2,v,boot[0])
        }
        if(row===t.scar+3){rect(u-1,v,3,1,blood);dot(u,v+1,raw);dot(u-1,v-1,outline)}
      }
      if(medic){
        rect(a-5,b-1,2,5,linen[1]);rect(a-4,b+1,2,4,linen[2]);dot(a-3,b+5,blood)
        rect(a+3,b-1,2,4,linen[2])
      }
      if(p.away&&!hollow){
        rect(x-3,y,6,6,boot[0]);rect(x-2,y,4,4,boot[2]);rect(x-2,y,4,1,boot[3])
        if(medic){rect(x-1,y,1,4,raw);rect(x-2,y+1,3,1,raw)}
      }else{
        const scarf=hollow?rag:miner?boot:medic?cloths[0]:cloths[t.cloth]
        rect(x-2,y-2,7,2,scarf[1]);rect(x-2,y-2,5,1,scarf[3])
        stroke(x+3,y-1,x+4,y+4,2,scarf[2]);dot(x+4,y+5,scarf[1])
        if(hollow)rect(x+5,y+2,1,6,cloths[0][1])
      }
    }

    function drawHead(){
      const x=p.headX,y=p.headY
      if(f.missing&parts.head){part=parts.torso;stump(x-1,y+2);return}
      part=parts.head
      rect(x-4,y-2,9,6,skin[0]);rect(x-3,y-3,7,6,skin[2])
      rect(x-2,y-4,5,1,skin[3]);rect(x-4,y-2,4,3,skin[3])
      const hair=t.hair===0?boot:t.hair===1?rag:skins[t.skin]
      if(p.away){
        rect(x-4,y-2,8,5,hair[1]);rect(x-3,y-3,5,4,hair[2])
        rect(x-3,y+1,2,3,hair[0]);dot(x+2,y,blood);dot(x+1,y-1,raw)
      }else{
        const shift=p.front?-1:0
        rect(x-1+shift,y-1,6,3,outline)
        rect(x-1+shift,y-2,3,1,t.scar?skin[1]:blood)
        rect(x+2+shift,y-1,1,2,skin[2])
        dot(x+2+shift,y+1,skin[0])
        if(f.hp>0){
          dot(x+shift,y,eye);dot(x+4+shift,y,eye)
          dot(x+shift+1,y,'#e79c35')
        }
        rect(x-2+shift,y+2,6,3,skin[1]);rect(x+shift,y+2,5,3,outline)
        rect(x-1+shift,y+2,2,1,skin[3]);dot(x+shift,y+3,raw)
        dot(x+shift+1,y+2,skin[1]);dot(x+shift+2,y+2,rag[1])
        dot(x+shift+3,y+2,bone);dot(x+shift+4,y+2,skin[1])
        const jaw=y+(p.jaw?6:5)
        rect(x+shift,jaw,4,1,skin[1]);dot(x+shift+1,jaw-1,bone)
        dot(x+shift,jaw-1,raw);dot(x-1+shift,jaw-1,blood)
        if(!hollow){
          rect(x-4,y-2,2,4,hair[1]);dot(x-3,y+1,skin[3]);dot(x-2,y+2,blood)
        }
      }
      if(hollow){
        rect(x-3,y-4,5,1,rag[3]);rect(x-4,y-3,3,3,rag[2])
        rect(x-3,y-3,2,2,rag[3]);rect(x-4,y,2,4,rag[2]);dot(x-3,y+1,rag[0])
        rect(x-5,y-2,1,7,rag[3]);rect(x-5,y+4,1,3,rag[1])
        rect(x-4,y+6,1,3,rag[2]);dot(x+1,y-3,blood)
      }else if(miner){
        rect(x-5,y-3,10,2,'#9b5626');rect(x-4,y-5,8,3,'#d39033')
        rect(x-3,y-6,5,1,'#ffc460');rect(x-4,y-4,3,1,'#ffd57a')
        rect(x-5,y-2,12,1,'#633822');rect(x-4,y-3,10,1,'#ecad41')
        rect(x+1,y-5,4,4,outline);rect(x+2,y-4,2,2,p.away?boot[1]:linen[2]);dot(x+2,y-4,bone)
      }else if(medic){
        rect(x-4,y-4,8,2,linen[2]);rect(x-3,y-5,7,2,linen[3])
        rect(x+1,y-5,1,3,raw);rect(x,y-4,3,1,raw)
        rect(x-5,y-3,2,5,cloths[0][2]);dot(x-4,y+2,linen[3])
      }else{
        rect(x-5,y-4,9,3,boot[1]);rect(x-3,y-5,6,2,boot[2])
        rect(x-1,y-4,6,3,boot[3]);rect(x,y-2,5,1,boot[2])
        rect(x-5,y-3,3,6,boot[2]);rect(x-5,y-3,1,5,boot[3])
        if(!p.away){rect(x-2,y+3,2,4,hair[0]);rect(x,y+5,3,2,hair[1]);dot(x+1,y+7,hair[2])}
      }
    }

    drawLeg(p.limbs[0]);drawLeg(p.limbs[1]);drawArm(p.limbs[0])
    drawTrunk();drawHead();drawArm(p.limbs[1])
    const pixels=[]
    for(let i=0;i<colors.length;i++){
      if(!labels[i])continue
      for(const n of [i-1,i+1,i-width,i+width]){
        if(!colors[n]){colors[n]=outline;pixels.push([n%width-32,(n>>6)-42,outline,labels[i]])}
      }
      pixels.push([i%width-32,(i>>6)-42,colors[i],labels[i]])
    }
    const frame={key,pixels,pose:p,labels}
    cache.set(f,frame)
    return frame
  }

  function pixelAt(frame,x,y,tolerance=1){
    x=Math.round(x);y=Math.round(y)
    for(let r=0;r<=tolerance;r++){
      for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
        if(Math.abs(x+dx)>=32)continue
        const part=frame.labels[origin+x+dx+(y+dy)*width]
        if(part)return {part,x:x+dx,y:y+dy}
      }
    }
  }

  Object.assign(Ashfall, { zombieFrame, pixelAt })
})(window.Ashfall)
