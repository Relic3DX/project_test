(function (Ashfall) {
  'use strict'

  const stackLimit=20
  const storageCapacity=28
  const stockDefinitions={
    scrap:{name:'Šrot',price:8,category:'loot'},
    chips:{name:'Čipy',price:18,category:'loot'},
    cores:{name:'Jadrá',price:40,category:'loot'},
    wood:{name:'Drevo',price:5,category:'material'},
    stone:{name:'Kameň',price:7,category:'material'},
    ore:{name:'Ruda',price:14,category:'material'}
  }
  const itemIds=Object.keys(stockDefinitions)
  for(const id of itemIds)Object.assign(stockDefinitions[id],{id,stackLimit,stock:true})
  const ammunition={
    ammo9:{name:'9 mm',bundle:30,cost:6},
    ammo12:{name:'12/70',bundle:6,cost:6},
    ammo556:{name:'5,56 mm',bundle:30,cost:12},
    ammo762:{name:'7,62 × 54 R',bundle:5,cost:5}
  }
  for(const [id,item] of Object.entries(ammunition))Object.assign(item,{id,category:'ammo',stackLimit:item.bundle})
  const itemDefinitions={
    ...ammunition,
    ...stockDefinitions,
    medicine:{id:'medicine',name:'Liečivo',category:'supply',stackLimit},
    meal:{id:'meal',name:'Jedlo',category:'supply',stackLimit},
    ...Ashfall.weaponDefinitions
  }
  const packIds=[...itemIds,'medicine','meal',...Object.keys(ammunition)]
  const isPackItem=id=>packIds.includes(id)
  const isStockItem=id=>Object.hasOwn(stockDefinitions,id)
  const materialIds=itemIds.filter(id=>itemDefinitions[id].category==='material')
  const createItemCounts=()=>Object.fromEntries(itemIds.map(id=>[id,0]))
  const professions=['Rúbanie','Baníctvo','Zber šrotu']

  Object.assign(Ashfall, { ammunition, itemDefinitions, itemIds, storageCapacity, packIds, isPackItem, isStockItem, materialIds, createItemCounts, professions })
})(window.Ashfall)
