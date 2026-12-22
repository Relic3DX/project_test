(function (Ashfall) {
  'use strict'

  const magazineAction={
    action:'slide', reloadType:'magazine', reloadTime:1.2,
    slideTime:.13, slideEjectAt:.105, pellets:1, damage:1,
    shotSound:'pistol', shotPitch:1, recoilKick:1, casing:'pistol'
  }

  const weaponDefinitions={
    pistol:{
      ...magazineAction, id:'pistol', ammoId:'ammo9', name:'PIŠTOĽ', slot:1,
      capacity:16, muzzle:14, interval:.13,
      modes:['single','burst'], modeLabels:{single:'JEDNA',burst:'DÁVKA'},
      ejectionPort:[8,-2], magazinePort:[5,5], pistolGrip:true
    },
    shotgun:{
      id:'shotgun', ammoId:'ammo12', name:'BROKOVNICA', slot:2, capacity:6, muzzle:19,
      interval:.78, damage:5/8, pellets:8, modes:['single'],
      action:'pump', reloadType:'shell', reloadTime:.48, pumpEjectAt:.43,
      recoilKick:1.2, spreadBonus:.118, aimSpreadReduction:.038,
      shotSound:'shotgun', shotPitch:1, dryPitch:.84,
      casing:'shell', ejectionPort:[6,-1]
    },
    m4a1:{
      ...magazineAction, id:'m4a1', ammoId:'ammo556', name:'M4A1', slot:3,
      capacity:30, muzzle:20, interval:.13, damage:1.25,
      modes:['single','full'], shotPitch:1.12,
      casing:'rifle', ejectionPort:[5,-1], magazinePort:[7,6]
    },
    mosin:{
      id:'mosin', ammoId:'ammo762', name:'MOSIN', slot:4, capacity:5, muzzle:26,
      interval:.18, damage:5, pellets:1, modes:['single'],
      action:'bolt', reloadType:'clip', reloadTime:1.45, clipReloadTime:2.1,
      boltTime:.84, hipHopTime:.32, clipSeat:.56, zoom:2, radius:48, panWidth:300, panHeight:156,
      recoilKick:1, shotSound:'shotgun', shotPitch:1,
      casing:'mosin', ejectionPort:[4,-1]
    },
    mp5:{
      ...magazineAction, id:'mp5', ammoId:'ammo9', name:'MP5', slot:5,
      capacity:30, muzzle:17, interval:.13/1.25,
      modes:['single','burst','full'], carryBurst:true, partialReloadSound:'mp5',
      ejectionPort:[5,-1], magazinePort:[8,7]
    }
  }

  for(const definition of Object.values(weaponDefinitions))Object.assign(definition,{category:'weapon',stackLimit:1,unique:true})
  const weaponByKey=Object.fromEntries(Object.values(weaponDefinitions).map(weapon=>['Digit'+weapon.slot,weapon.id]))
  const weaponDefinition=player=>weaponDefinitions[player.weaponId]

  Object.assign(Ashfall, { weaponDefinitions, weaponByKey, weaponDefinition })
})(window.Ashfall)
