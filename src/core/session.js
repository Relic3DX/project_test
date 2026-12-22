(function (Ashfall) {
  'use strict'

  const { createGameState, bindActions, bindGameEvents } = Ashfall

  function createSession(env) {
    const session = createGameState(env)
    const {game,modules} = session
    bindGameEvents(game,modules)
    modules.coreInput.bindInput()
    modules.uiFullscreen.bindFullscreen()
    bindActions(env.document, session)
    return session
  }

  function boot(env) {
    const session = createSession(env)
    const {modules} = session
    modules.coreAudio.bindMusic()
    modules.coreLoop.beginLoop()
    modules.coreStorage.persist()
    modules.uiStation.home()
    modules.coreAudio.enableStationMusic()
    return session
  }

  Object.assign(Ashfall, { createSession, boot })
})(window.Ashfall)
