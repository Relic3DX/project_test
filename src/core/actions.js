(function (Ashfall) {
  'use strict'

  function bindActions(document, {game, modules}) {
    const actions = {
      storage: modules.uiInventory.toggleStorage,
      closeCrate: () => modules.coreCommands.local('closeCrate'),
      start: (admin=false) => modules.coreCommands.execute({type:'startExpedition',admin}),
      buyAmmo: itemId => modules.uiStation.buyAmmo(itemId),
      sell: modules.uiStation.openSale,
      cycle: modules.uiStation.cycle,
      deliver: () => modules.coreCommands.execute({type:'deliverTask'}),
      shop: modules.uiShop.shop,
      toggleScreen: modules.uiFullscreen.toggleScreen,
      sleepUntil: hour => modules.coreCommands.execute({type:'sleepUntil',hour}),
      sortPack: byPrice => modules.coreCommands.local('sortPack',{byPrice}),
      chooseWeatherPart: modules.uiWeather.chooseWeatherPart,
      chooseWeather: modules.uiWeather.chooseWeather,
      skillsMenu: modules.uiDialogs.skillsMenu,
      sleepMenu: modules.uiDialogs.sleepMenu,
      weatherMenu: modules.uiWeather.weatherMenu,
      help: modules.uiDialogs.help,
      toggleStationMusic: modules.coreAudio.toggleStationMusic,
      toggleMissionAmbience: modules.coreAudio.toggleMissionAmbience,
      toggleGoal: index => modules.coreCommands.execute({type:'toggleGoal',index}),
      buy: index => modules.coreCommands.execute({type:'buyUpgrade',index}),
      close: () => game.ui.dialog.close(),
      abandon: () => { game.ui.dialog.close(); modules.coreCommands.local('abandon') }
    }
    function dispatch(event) {
      if(game.mission.loading)return
      const target = event.target.closest('[data-action]')
      if (!target || (target.type === 'checkbox') !== (event.type === 'change')) return
      const [name,...args] = target.dataset.action.split(' ')
      if (Object.hasOwn(actions,name)) actions[name](...args.map(arg =>
        arg === 'true' ? true : arg === 'false' ? false : /^-?[0-9]+$/.test(arg) ? Number(arg) : arg))
    }
    document.addEventListener?.('click',dispatch)
    document.addEventListener?.('change',dispatch)
  }

  Object.assign(Ashfall, { bindActions })
})(window.Ashfall)
