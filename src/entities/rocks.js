(function (Ashfall) {
  'use strict'

  const { createEntity } = Ashfall

  function createRock(point, r, ore=false, container=false, game) {
    return createEntity(container?'container':ore?'ore':'rock',point,{r},game)
  }

  Object.assign(Ashfall, { createRock })
})(window.Ashfall)
