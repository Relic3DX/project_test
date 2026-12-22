(function (Ashfall) {
  'use strict'

  const { weatherGlyphs, stationIcons } = Ashfall

  function createUiIcons(game, modules, env) {
    function weatherIcon(ctx,key,index,x,y,size){
     const [color,rows]=weatherGlyphs[key][index]
     function paint(bits,tint){
      ctx.fillStyle=tint
      bits.forEach((row,j)=>{
       for(let i=0;i<9;i++){
        if(row&(256>>i))ctx.fillRect(x+i*size,y+j*size,size,size)
       }
      })
     }
     paint(rows,color)
     if(key==='cloud'&&index===1)paint([0,0,0,14,31,127,255,255],'#d2ebf5')
     if(key==='wind'&&index===2)paint([56,124,254,511],'#9fb5df')
    }

    function stationIcon(id){
     return '<svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="'+stationIcons[id]+'"/></svg>'
    }

    return {
      weatherIcon,
      stationIcon
    }
  }

  Object.assign(Ashfall, { createUiIcons })
})(window.Ashfall)
