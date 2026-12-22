(function (Ashfall) {
  'use strict'

  function ammoBox(top,color,shell=false){
    const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>'
    return [2,6,10].map(x=>
      rect(x,top+2,3,9-top,shell?'#ae4133':'#ab723c')+rect(x,top+2,1,9-top,shell?'#ff8b67':'#ffce79')+
      (shell?rect(x,top,3,2,'#de5e41'):rect(x+1,top,1,3,'#de9061'))).join('')+
      rect(0,8,15,7,'#3b4542')+rect(0,8,12,6,color)+rect(0,8,12,1,'#ffe3ae')+
      rect(12,8,3,6,'#00000055')+rect(2,10,8,3,'#253436')+rect(3,11,4,1,'#e6d9ac')+rect(8,11,1,1,'#e6d9ac')
  }

  const itemArt={
   ammo9:ammoBox(4,'#ebbc64'),
   ammo12:ammoBox(2,'#db6148',true),
   ammo556:ammoBox(1,'#9cc384'),
   ammo762:ammoBox(0,'#88b9d1'),
   scrap:'<path fill="#607688" d="M2 5h10v8H2z"/><path fill="#c6d6d3" d="M2 4h10v2H2zM4 8h10v2H4z"/><path fill="#b56641" d="M6 3h3v11H6zM12 7h2v5h-2z"/>',
   chips:'<path fill="#e2bb67" d="M3 1h2v14H3zM7 1h2v14H7zM11 1h2v14h-2z"/><path fill="#408477" d="M1 3h14v10H1z"/><path fill="#142634" d="M4 5h8v6H4z"/><path fill="#8bd4bb" d="M5 6h4v1H5z"/>',
   cores:'<path fill="#7260aa" d="M4 2h8v2h2v8h-2v2H4v-2H2V4h2z"/><path fill="#96dfff" d="M6 4h4v2h2v4h-2v2H6v-2H4V6h2z"/><path fill="white" d="M7 6h2v3H7z"/>',
   wood:'<path fill="#84462e" d="M1 5h13v8H1z"/><path fill="#cb7843" d="M1 4h12v3H1zM2 9h8v1H2z"/><path fill="#ffd18a" d="M10 5h5v7h-5z"/><path fill="#af6343" d="M11 7h2v3h-2z"/>',
   stone:'<path fill="#687689" d="M1 8h2V5h2V3h6v2h2v2h2v6H1z"/><path fill="#b4c6ce" d="M5 3h6v3H8v2H3V5h2z"/><path fill="#445264" d="M9 10h3V7h3v6H9z"/>',
   ore:'<path fill="#834638" d="M1 7h3V4h8v2h2v7H1z"/><path fill="#e68142" d="M3 5h3V3h3v6H6v2H3zM10 7h4v4h-4z"/><path fill="#ffcf77" d="M4 5h2v2H4zM6 3h3v2H6zM10 7h3v2h-3z"/>'
  }
  const weatherGlyphs={
   cloud:[
    ['#ffd573',[16,130,56,124,381,124,56,130,16]],
    ['#ffd573',[32,136,112,248,112,0,0,0,0]],
    ['#cae6ef',[0,0,56,68,130,257,511,0,0]],
    ['#91a7c7',[0,112,248,508,510,511,511,0,0]]
   ],
   rain:[
    ['#a8c9cd',[3,6,12,56,108,204,136,216,112]],
    ['#78ceff',[56,124,254,511,0,146,292,146,292]],
    ['#9addff',[56,124,254,511,0,68,136,16,32]],
    ['#d6f7ff',[16,84,56,146,511,146,56,84,16]],
    ['#98c6dc',[56,124,254,511,0,146,0,292,0]],
    ['#b2eaff',[56,124,254,511,0,204,204,48,48]],
    ['#cbf3ff',[56,124,254,511,0,74,132,42,64]]
   ],
   wind:[
    ['#a3d8bd',[0,0,0,254,0,56,0,0,0]],
    ['#88e0c3',[0,24,4,504,3,510,8,112,0]],
    ['#ffda78',[56,124,254,511,48,124,24,32,64]],
    ['#bfd3db',[0,252,0,127,0,494,0,124,0]],
    ['#7df4e9',[12,2,510,0,255,1,254,32,192]],
    ['#abdac5',[0,0,12,2,254,0,60,0,0]],
    ['#83ede1',[24,4,508,0,255,0,510,2,12]]
   ]
  }
  const stationIcons={
   market:'M1 2h14v2H1zm0 3h14v3H1zm1 4h2v4h5V9h5v6H2z',
   skills:'M1 9h3v5H1zM6 6h3v8H6zM11 2h3v12h-3z',
   sleep:'M7 1h3v2H7v5h2v2h5v-2h1v4h-2v2H5v-2H3v-2H1V5h2V3h4z',
   weather:'M5 3h6v2h2v2h2v5H1V7h2V5h2zM6 5v2H4v2H3v1h10V9h-2V7H9V5z',
   guide:'M1 2h6v1h2V2h6v11H9v1H7v-1H1zM3 4v7h4V4zM9 4v7h4V4z',
   trip:'M7 1h2v2h4v2h2v6h-2v2H9v2H7v-2H3v-2H1V5h2V3h4zM4 5v6h8V5zM7 7h2v2H7z',
   tower:'M7 2h2v2H7zM4 1h2v2H4v4H2V3h2zM10 1h2v2h2v4h-2V3h-2zM7 6h2v3h1v3h2v3H4v-3h2V9h1z',
   stock:'M1 3h14v11H1zM3 5v2h10V5zM3 9v3h10V9h-3v1H6V9z'
  }
  const hudGlyphs={
   heart:[54,127,127,127,62,28,8],
   bolt:[6,12,24,63,12,24,16],
   food:[34,42,42,62,8,8,8],
   med:[28,28,127,127,127,28,28],
   bag:[28,34,62,99,127,65,127],
   lamp:[28,34,34,34,20,28,8],
   clock:[28,42,73,79,65,34,28],
   exit:[60,36,38,103,38,36,60],
   pulse:[73,73,73,73,73,73,73],
   target:[8,62,34,107,34,62,8]
  }
  const countdownDigits={
   1:[12,28,60,12,12,12,12,63,63],
   2:[62,127,99,3,14,56,96,127,127],
   3:[126,127,3,6,30,7,3,127,126]
  }
  const goalColors={wood:'#98ed90',stone:'#cddcff',ore:'#ff9469'}
  const pinColors=['#ff963f','#62caff','#fa89dc']

  Object.assign(Ashfall, { itemArt, weatherGlyphs, stationIcons, hudGlyphs, countdownDigits, goalColors, pinColors })
})(window.Ashfall)
