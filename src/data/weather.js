(function (Ashfall) {
  'use strict'

  const weatherOptions={cloud:['Jasno','Polojasno','Oblačno','Zamračené'],rain:['Bez zrážok','Dážď','Prehánky','Sneženie','Mrholenie','Krupobitie','Dážď so snehom'],wind:['Bezvetrie','Veterno','Búrka','Hmla','Víchrica','Slabý vietor','Silný vietor']}
  const windLevels=[.05,.79,1,.015,1.35,.3,1.12]
  const manualSpeeds=[2,25,48,1,69,10,44]
  const weatherDefaults=[{cloud:0,rain:0,wind:0},{cloud:2,rain:1,wind:0},{cloud:2,rain:0,wind:3},{cloud:2,rain:3,wind:0},{cloud:1,rain:0,wind:1},{cloud:3,rain:1,wind:2},{cloud:3,rain:0,wind:0}]
  const windPower=[.05,.38,.015,.27,.79,1,.24]
  const microclimates=[
   {temp:-2,humidity:12,wind:.75,drying:.7,range:.85,lag:0},
   {temp:0,humidity:20,wind:1,drying:.48,range:1,lag:95},
   {temp:3,humidity:-15,wind:1.35,drying:1.55,range:1.35,lag:185}
  ]

  Object.assign(Ashfall, { weatherOptions, windLevels, manualSpeeds, weatherDefaults, windPower, microclimates })
})(window.Ashfall)
