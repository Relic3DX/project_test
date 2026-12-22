(function (Ashfall) {
  'use strict'

  const {
    createCoreAudio, createCoreClock, createCoreCommands, createCoreCommandQueue, createCoreCoop, createCoreEvents, createCoreInput, createCoreLoop, createCoreRandom, createCoreSimulation, createCoreSnapshots, createCoreStorage,
    createEntitiesActors, createEntitiesPlayer, createEntitiesTrees, createIsoCamera, createIsoDepth, createIsoPrimitives,
    createRenderActors, createRenderAnimation, createRenderCombat, createRenderDecals, createRenderExit, createRenderFire, createRenderLighting,
    createRenderLightning, createRenderProps, createRenderScene, createRenderShadows, createRenderSnow,
    createRenderTerrain, createRenderVegetation, createRenderWater, createRenderWeather, createSystemsAi,
    createSystemsCombat, createSystemsContainers, createSystemsEconomy, createSystemsQuests, createSystemsDialogue, createSystemsExpedition, createSystemsFire,
    createSystemsHarvesting, createSystemsHealth, createSystemsInteractions, createSystemsInventory, createSystemsLightning, createSystemsMovement, createSystemsNavigation,
    createSystemsParticles, createSystemsSurvival, createSystemsVisibility, createSystemsWeapons, createSystemsWeather,
    createUiDialogs, createUiFullscreen, createUiHud, createUiIcons, createUiInventory, createUiMap,
    createUiShop, createUiStation, createUiWeather, createWorldClimate, createWorldGenerator,
    createWorldLakes, createWorldMaps, createWorldRadiation, createWorldRoads, createWorldSpatial, createWorldWind
  } = Ashfall

  // Factories register methods first. Initialization runs after every service exists.
  function createSimulationModules(game,env){
    const modules={}
    modules.coreClock = createCoreClock(game, modules, env)
    modules.coreCommands = createCoreCommands(game, modules, env)
    modules.coreEvents = createCoreEvents(game, modules, env)
    modules.coreCommandQueue = createCoreCommandQueue(game, modules)
    modules.coreSimulation = createCoreSimulation(game, modules)
    modules.coreSnapshots = createCoreSnapshots(game, modules)
    modules.coreCoop = createCoreCoop(game, modules)
    modules.coreRandom = createCoreRandom(game, modules, env)
    modules.entitiesActors = createEntitiesActors(game, modules, env)
    modules.entitiesPlayer = createEntitiesPlayer(game, modules, env)
    modules.entitiesTrees = createEntitiesTrees(game, modules, env)
    modules.systemsAi = createSystemsAi(game, modules, env)
    modules.systemsCombat = createSystemsCombat(game, modules, env)
    modules.systemsContainers = createSystemsContainers(game, modules, env)
    modules.systemsQuests = createSystemsQuests(game, modules, env)
    modules.systemsDialogue = createSystemsDialogue(game, modules, env)
    modules.systemsExpedition = createSystemsExpedition(game, modules, env)
    modules.systemsFire = createSystemsFire(game, modules, env)
    modules.systemsHarvesting = createSystemsHarvesting(game, modules, env)
    modules.systemsHealth = createSystemsHealth(game, modules, env)
    modules.systemsInteractions = createSystemsInteractions(game, modules, env)
    modules.systemsInventory = createSystemsInventory(game, modules, env)
    modules.systemsMovement = createSystemsMovement(game, modules, env)
    modules.systemsSurvival = createSystemsSurvival(game, modules, env)
    modules.systemsVisibility = createSystemsVisibility(game, modules, env)
    modules.systemsWeapons = createSystemsWeapons(game, modules, env)
    modules.worldClimate = createWorldClimate(game, modules, env)
    modules.worldGenerator = createWorldGenerator(game, modules, env)
    modules.worldLakes = createWorldLakes(game, modules, env)
    modules.worldMaps = createWorldMaps(game, modules, env)
    modules.worldRadiation = createWorldRadiation(game, modules, env)
    modules.worldRoads = createWorldRoads(game, modules, env)
    modules.worldSpatial = createWorldSpatial(game, modules, env)
    modules.worldWind = createWorldWind(game, modules, env)
    return modules
  }

  function createModules(game,env){
    const modules=createSimulationModules(game,env)
    modules.isoPrimitives = createIsoPrimitives(game, modules, env)
    modules.coreAudio = createCoreAudio(game, modules, env)
    modules.coreInput = createCoreInput(game, modules, env)
    modules.coreLoop = createCoreLoop(game, modules, env)
    modules.coreStorage = createCoreStorage(game, modules, env)
    modules.isoCamera = createIsoCamera(game, modules, env)
    modules.isoDepth = createIsoDepth(game, modules, env)
    modules.renderActors = createRenderActors(game, modules, env)
    modules.renderAnimation = createRenderAnimation(game, modules, env)
    modules.renderCombat = createRenderCombat(game, modules, env)
    modules.renderDecals = createRenderDecals(game, modules, env)
    modules.renderExit = createRenderExit(game, modules, env)
    modules.renderFire = createRenderFire(game, modules, env)
    modules.renderLighting = createRenderLighting(game, modules, env)
    modules.renderLightning = createRenderLightning(game, modules, env)
    modules.renderProps = createRenderProps(game, modules, env)
    modules.renderScene = createRenderScene(game, modules, env)
    modules.renderShadows = createRenderShadows(game, modules, env)
    modules.renderSnow = createRenderSnow(game, modules, env)
    modules.renderTerrain = createRenderTerrain(game, modules, env)
    modules.renderVegetation = createRenderVegetation(game, modules, env)
    modules.renderWater = createRenderWater(game, modules, env)
    modules.renderWeather = createRenderWeather(game, modules, env)
    modules.systemsEconomy = createSystemsEconomy(game, modules, env)
    modules.systemsNavigation = createSystemsNavigation(game, modules, env)
    modules.systemsWeather = createSystemsWeather(game, modules, env)
    modules.systemsLightning = createSystemsLightning(game, modules, env)
    modules.systemsParticles = createSystemsParticles(game, modules, env)
    modules.uiDialogs = createUiDialogs(game, modules, env)
    modules.uiFullscreen = createUiFullscreen(game, modules, env)
    modules.uiHud = createUiHud(game, modules, env)
    modules.uiIcons = createUiIcons(game, modules, env)
    modules.uiInventory = createUiInventory(game, modules, env)
    modules.uiMap = createUiMap(game, modules, env)
    modules.uiShop = createUiShop(game, modules, env)
    modules.uiStation = createUiStation(game, modules, env)
    modules.uiWeather = createUiWeather(game, modules, env)
    return modules
  }

  Object.assign(Ashfall, { createModules, createSimulationModules })
})(window.Ashfall)
