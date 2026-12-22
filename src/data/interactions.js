(function (Ashfall) {
  'use strict'

  const interactionDefinitions=Object.freeze({
    revive:Object.freeze({trigger:'hold',collection:'players',range:24,rangeMode:'center',sight:false,selection:'nearest',control:'KeyE',seconds:4}),
    searchBody:Object.freeze({trigger:'press',collection:'players',range:24,rangeMode:'center',sight:true,selection:'nearest'}),
    openCrate:Object.freeze({trigger:'press',collection:'crates',range:24,rangeMode:'center',sight:true,selection:'first'}),
    harvest:Object.freeze({trigger:'hold',collection:'obstacles',range:18,rangeMode:'edge',sight:false,selection:'nearest',control:'KeyV'}),
    talk:Object.freeze({trigger:'press',collection:'npcs',range:24,rangeMode:'center',sight:true,selection:'nearest'})
  })

  Object.assign(Ashfall,{interactionDefinitions})
})(window.Ashfall)
