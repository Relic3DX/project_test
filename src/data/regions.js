(function (Ashfall) {
  'use strict'

  const zones=['Hmlistý háj','Zatopené depo','Čierny lom']
  const crateLootTables={
    scrap:{itemId:'scrap',skill:2,min:1,bonus:2},
    chips:{itemId:'chips',min:1,max:2},
    cores:{itemId:'cores',min:1,max:2}
  }
  const regionLootIds=Object.keys(crateLootTables)
  const crateMedicineChance=.25
  const crateMealChance=.25

  Object.assign(Ashfall, { zones, regionLootIds, crateLootTables, crateMedicineChance, crateMealChance })
})(window.Ashfall)
