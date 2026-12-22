(function (Ashfall) {
  'use strict'

  const { createEntity, createItemContainer, entityDefinitions, packIds, regionLootIds } = Ashfall
  const supplyKinds={wood:'supplyWood',barrel:'supplyBarrel',olive:'supplyOlive'}

  function createStation(point, r=24, game) {
    return createEntity('station',point,{r},game)
  }
  function createSupply(point, supply, game) {
    return createEntity(supplyKinds[supply],point,{},game)
  }
  function createCrate(point, game=Ashfall.session.game) {
    const lootTableId=regionLootIds[game.world.region]
    const capacity=entityDefinitions.crate.capacity
    const crate=createEntity('crate',point,{lootTableId,lootState:'sealed'},game)
    crate.inventory=createItemContainer(game,crate.id,'crate',capacity,packIds)
    return crate
  }

  Object.assign(Ashfall, { createStation, createSupply, createCrate })
})(window.Ashfall)
