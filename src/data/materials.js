(function (Ashfall) {
  'use strict'

  const grasses=[
   [['#516834','#92a850'],['#638344','#b1c969'],['#a28a48','#e2c47a'],['#396843','#7cb068']],
   [['#3c6554','#7b9980'],['#578575','#9cc4a1'],['#978754','#d8bc73'],['#315952','#73a997']],
   [['#745638','#b18a51'],['#85753c','#c3ae59'],['#b37840','#efb867'],['#695338','#aa9458']]
  ]
  const bloodTones=['#410c17','#580e1b','#741222','#931823','#bd292b']
  const radiationColors=['','#87509e8c','#73418eae','#552769bd','#361c51ce','#b573c991','#ca94e49c','#d897e0a6','#37223962','#472d4754']
  const tracerColors=['#fffce2','#fff7ad','#ffe18e','#ffcf69dc','#ffb54d99','#ff9c3644']
  const flamePalettes=[
   ['#223ecc','#1965ed','#249cff','#55dfff','#b6fbff','#f0ffff'],
   ['#3733b4','#295bec','#299cff','#7bdeff','#fff499','#ffffde'],
   ['#6034ab','#4164db','#ef6531','#ffb737','#ffe974','#fffec3'],
   ['#a72c2a','#ec4214','#fb7016','#ffab21','#ffe250','#fff7ad'],
   ['#981d15','#db3311','#ff6011','#ff9820','#ffd338','#fff498']
  ]

  Object.assign(Ashfall, { grasses, bloodTones, radiationColors, tracerColors, flamePalettes })
})(window.Ashfall)
