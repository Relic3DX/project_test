(function (Ashfall) {
  'use strict'

  // Content is added here when NPCs and their story are designed.
  const dialogueDefinitions={}
  const dialogueDefinition=id=>Object.hasOwn(dialogueDefinitions,id)?dialogueDefinitions[id]:undefined
  Object.assign(Ashfall,{dialogueDefinitions,dialogueDefinition})
})(window.Ashfall)
