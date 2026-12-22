(function (Ashfall) {
  'use strict'

  function createIsoPrimitives(game, modules, env) {
    function oval(x,y,r,h,col){
     for(let i=-h;i<=h;i++){
      let b=Math.round(r*Math.sqrt(1-i*i/(h*h)))
      box(x-b,y+i,2*b+1,1,col)
     }
    }

    function diamond(x,y,r,col){
     for(let i=-r/2;i<=r/2;i++)box(x-r+2*Math.abs(i),y+i,2*r-4*Math.abs(i)+1,1,col)
    }

    function block(x,y,r,h,top,left,right){
     for(let i=-r;i<=r;i++)box(x+i,y+Math.floor((r-Math.abs(i))/2)-h,1,h+1,i<0?left:right)
     diamond(x,y-h,r,top)
    }

    function glow(x,y,r,col){
     let gradient=game.render.context.createRadialGradient(x,y,0,x,y,r)
     gradient.addColorStop(0,col);gradient.addColorStop(1,col.slice(0,7)+'00')
     box(x-r,y-r,2*r,2*r,gradient)
    }

    function box(x,y,w,h,color){game.render.context.fillStyle=color;game.render.context.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))}

    function disk(x,y,r,color){game.render.context.fillStyle=color;game.render.context.beginPath();game.render.context.arc(x,y,r,0,7);game.render.context.fill()}

    function line(x,y,a,b,color,w=1){game.render.context.strokeStyle=color;game.render.context.lineWidth=w;game.render.context.beginPath();game.render.context.moveTo(x,y);game.render.context.lineTo(a,b);game.render.context.stroke()}

    function label(s,x,y,col='#f4f3df',size=8,align='left'){game.render.context.font='bold '+size+'px monospace';game.render.context.textAlign=align;game.render.context.fillStyle=col;game.render.context.fillText(s,x,y)}

    return {
      oval,
      diamond,
      block,
      glow,
      box,
      disk,
      line,
      label
    }
  }

  Object.assign(Ashfall, { createIsoPrimitives })
})(window.Ashfall)
