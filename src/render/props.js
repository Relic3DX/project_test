(function (Ashfall) {
  'use strict'

  const { pressure, clamp, ix, iy, createRandom } = Ashfall

  function createRenderProps(game, modules, env) {
    const { box, block, line, diamond, glow, oval } = modules.isoPrimitives

    function conifer(x,y,h,amber=false,paint=box,rnd=createRandom(51)){
     const pal=amber?['#452d34','#873e31','#bf592f','#eb8b38','#ffca62']:['#102830','#153c3b','#216055','#408160','#88ad64']
     paint(x-3,y-20,6,21,'#19242b');paint(x-2,y-18,2,17,'#845640')
     for(let j=0;j<5;j++){
      let w=Math.round(h*(.32-.042*j)),base=y-9-Math.round(j*h*.143)
      for(let i=-w;i<=w;i++){
       let edge=Math.abs(i)/w, b=base-Math.floor(edge*w*.32+rnd(4)),n=Math.round((1-edge)*h*.38+3+rnd(3))
       paint(x+i,b-n,1,n+2,pal[0])
       paint(x+i,b-n,1,n*.81,pal[i>1?1:2])
       paint(x+i,b-n,1,n*.54,pal[i>1?2:3])
       if(i<0&&rnd()<.6)paint(x+i,b-n,1,2,pal[4])
      }
     }
    }

    function cabin(x,y,cover=0){
     let dark='#192431'
     block(x,y,36,5,'#615653','#38404a',dark)
     block(x,y-5,32,25,'#958977','#966049','#43373a')
     for(let i=0;i<5;i++){
      line(x-32,y-29+i*5,x,y-13+i*5,'#573d39')
      line(x,y-13+i*5,x+32,y-29+i*5,'#2b2c33')
     }
     for(let i of [-32,-2,29])box(x+i,y-31+(32-Math.abs(i))/2,3,26,dark)
     for(let i of [-26,6,18]){
      for(let n=0;n<10;n++){
       let u=i+n,b=y-23+Math.floor((32-Math.abs(u))/2)
       box(x+u,b-2,1,13,dark)
       if(n!==4&&n!==9){box(x+u,b,1,9,'#fe8835');box(x+u,b,1,5,'#ffe391')}
      }
     }
     box(x-13,y-12,9,18,dark);box(x-12,y-11,6,16,'#485058');box(x-8,y-4,2,2,'#ffb545')
     block(x,y-30,36,4,'#58616c',dark,'#2b3340')
     for(let j=-32;j<34;j+=5)line(x+(j-32)/2,y-34-(j+32)/4,x+(j+32)/2,y-34+(32-j)/4,'#394353')
     if(cover){game.render.context.save();game.render.context.globalAlpha*=cover*.95;diamond(x,y-35,36,'#e6f4ff');game.render.context.restore()}
     block(x+12,y-36,8,7,'#959690','#545460','#383949')
     for(let j=0;j<3;j++)line(x+8+j*2,y-44-j,x+13+j*2,y-42-j,dark)
     for(let i of [-1,1]){
      line(x-9+i*6,y-36,x-9,y-83,dark,2)
      for(let j=0;j<5;j++)line(x-9+i*(6-j),y-37-j*8,x-9-i*(5-j),y-45-j*8,'#202933')
     }
     box(x-10,y-91,2,16,dark);box(x-19,y-74,20,2,dark)
     box(x-10,y-92,3,3,'#ff5743');glow(x-9,y-91,10,'#ff4322a0')
     for(let i of [-21,11,23])glow(x+i,y-11,18,'#ff983838')
    }

    function chest(x,y){
     block(x,y,11,9,'#ea9d40','#a85527','#663930')
     block(x,y-8,12,3,'#ffce60','#ffac38','#be682f')
     for(let i of [-8,6])box(x+i,y-7,2,10,'#413233')
     line(x-7,y-13,x+4,y-8,'#6f5030',2);box(x-2,y-5,4,4,'#fff6a6')
    }

    function tarpLift(phase,t){
     const wave=Math.sin(phase*1.6-t*4)+.4*Math.sin(phase*2.7-t*7)
     return t*t*(game.environment.wind*6+(.7+2.6*game.environment.wind)*wave)
    }

    function oilPool(barrel){
     const age=game.mission.time-barrel.leak.born
     const k=Math.sqrt(clamp((age-.16)/4,0,1))
     if(!k)return
     const outward=Math.sign(ix(barrel)-ix(game.world.exit))||1
     const x=ix(barrel)+barrel.leak.offset+outward*11*k,y=iy(barrel)+4+4*k
     for(let i=0;i<12*k;i++){
      const u=ix(barrel)+barrel.leak.offset+outward*i
      box(u,iy(barrel)+3+i*.4,2,3,'#10151ce8')
     }
     for(let j=-7;j<=7;j++){
      const row=j/(8*k)
      if(Math.abs(row)>=1)continue
      const span=Math.round(k*(17+2*Math.cos(j*2.7))*Math.sqrt(1-row*row))
      const left=x-span+Math.round(k*3*Math.sin(j*.83))
      box(left-1,y+j,2*span+2,1,'#30232a91')
      box(left,y+j,span*2,1,'#10151ce8')
      if(j===-1||j===3)box(left+2,y+j,span*.7,1,'#55465f')
      if(j===2)box(left+span,y+j,span*.6,1,'#345052')
      if(j===-3&&span>6)box(left+span-4,y+j,4,1,'#797c8b')
     }
    }

    function supplyBarrel(x,y,barrel){
     // Blue-black painted steel, rolled rims and a worn ochre stripe.
     for(let i=-9;i<=9;i++){
      const v=y+Math.round(Math.sqrt(81-i*i)/2)
      const color=i<-7?'#243338':i<-4?'#485859':i<0?'#344649':i<5?'#273539':'#16232b'
      box(x+i,v-18,1,18,color)
      box(x+i,v-10,1,2,i<0?'#bb9253':'#795b39')
      for(const band of [1,6,14]){
       box(x+i,v-band,1,2,'#101d24')
       box(x+i,v-band,1,1,i<-2?'#647171':'#394749')
      }
     }
     oval(x,y-18,9,4,'#75817b')
     oval(x,y-18,8,3,'#18262d')
     oval(x,y-17,7,2,'#3b4c4e')
     box(x-5,y-19,3,2,'#101d24');box(x-5,y-19,2,1,'#a49473')
     if(barrel.leak){
      const {born,offset,row}=barrel.leak,age=game.mission.time-born
      const length=Math.min(5-row,age*60)
      box(x+offset,y+row,2,length,'#0d1016')
      if(age<4)box(x+offset,y+row+length*(age*4%1),1,2,'#80747e')
     }
    }

    function supplyCrate(x,y,crate){
     const covered=crate.kind!=='supplyWood',r=covered?15:12,h=covered?15:11
     block(x,y,r,h,'#cc9351','#96572f','#60382a')
     for(let side of [-1,1])for(let i=0;i<r;i++){
      const u=x+side*i,v=y+Math.floor((r-i)/2)
      const timber=side<0?'#d89b55':'#a26438'
      if(i%4===0)box(u,v-h,1,h,'#422a2880')
      if(i<2||i===r-1)box(u,v-h,1,h,timber)
      box(u,v-2,1,2,timber)
      box(u,v,1,1,'#452e28')
      box(u,v-h,1,2,timber)
      if(side<0)box(u,v-3-Math.floor(i*(h-5)/r),1,2,timber)
      if(i===1||i===r-2)box(u,v-2,1,1,'#473a34')
     }
     for(const i of [4,8]){
      const v=y+Math.floor((r-i)/2)-h+4
      box(x+i,v,1,4,'#f3d9a1');box(x+i-1,v+1,3,1,'#f3d9a1')
     }
     if(!covered){
      for(let i=-8;i<=8;i+=4)line(x+i-3,y-h-3,x+i+3,y-h+3,'#714128',1)
      return
     }
     const [top,lit,fold,shade]=['#829264','#b4bf81','#586c4c','#35483a']
     const wave=pressure(game,ix(crate),iy(crate))
     const phase=game.environment.windPhase+ix(crate)*.034+iy(crate)*.019
     diamond(x,y-h,r+1,top)
     // The top stays lashed down. Each row of the loose flap moves more than the last.
     for(let i=0;i<=r;i++){
      const v=y-h+Math.floor((r-i)/2)
      box(x+i,v,1,2+i%3,shade)
      box(x+i,v,1,1,lit)
      const len=5+Math.floor(i*.38+Math.sin(i*.8))
      for(let j=0;j<=len;j++){
       const t=j/len,lift=tarpLift(phase+i*.1,t)+Math.abs(wave)*t*t*6
       const u=x-i+Math.round(wave*9*t*t+game.environment.flow.x*(t*t*game.environment.wind*9+lift*.5))
       const row=v+j-Math.round(lift*(1-game.environment.flow.y*.38))
       const color=j===len?lit:i%6<2?shade:i%6===3?top:fold
       box(u,row,2,2,color)
      }
     }
     for(const offset of [-6,6]){
      const u=x+offset,v=y-h
      line(u-5,v-2.5,u+5,v+2.5,'#373630',2)
      line(u-5,v-3,u+5,v+2,'#ceb57c',1)
     }
    }

    function stone(x,y,t){
     const rnd=createRandom(t.variant+97)
     let r=Math.round(t.r),h=Math.floor(r*.9)
     if(t.kind==='container'){
      block(x,y,r+3,h+8,'#928478','#95563c','#553337')
      for(let i=-r;i<r;i+=4)box(x+i,y-h-8+(r+3-Math.abs(i))/2,1,h+8,'#321f2c99')
      box(x-1,y-h-2,2,h+6,'#cf8751')
      return
     }
     for(let i=-r;i<=r;i++){
      let w=Math.floor(Math.sqrt(r*r-i*i)*.56)
      let a=y-w-Math.floor(h*(1-Math.abs(i/r)*.5)+rnd(2))
      box(x+i,a,1,y+w-a+1,i<0?'#555365':'#343644')
      box(x+i,a,1,w+2,i<4?'#969495':'#72717c')
      if(i<-2)box(x+i,a,1,2,'#c4b498')
     }
     if(game.environment.snow){
      game.render.context.save();game.render.context.globalAlpha*=game.environment.snow*.95
      oval(x,y-h-2,Math.floor(r*.82),Math.ceil(r*.32),'#d8e8f7')
      oval(x-2,y-h-3,Math.floor(r*.55),2,'#f4fcff');game.render.context.restore()
     }
     if(t.kind==='ore'){
      for(let j=-5;j<=5;j++){
       let b=y-h-2+Math.floor(j/2)+Math.round(Math.sin(j))
       box(x+j,b,2,4,'#a34425');box(x+j,b,2,2,'#ffb05c')
      }
      box(x-6,y-5,3,2,'#ff9651')
     }
     block(x+r-3,y+4,5,4,'#847e79','#575361','#353541')
    }

    return {
      conifer,
      cabin,
      chest,
      tarpLift,
      oilPool,
      supplyBarrel,
      supplyCrate,
      stone
    }
  }

  Object.assign(Ashfall, { createRenderProps })
})(window.Ashfall)
