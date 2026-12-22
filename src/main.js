(function (Ashfall) {
  'use strict'

  const { boot } = Ashfall

  const session = boot({
    document, window, Audio, performance,
    get localStorage() { return window.localStorage },
    random: Math.random,
    requestAnimationFrame: callback => window.requestAnimationFrame(callback)
  })

  Object.assign(Ashfall, { session })
})(window.Ashfall)
