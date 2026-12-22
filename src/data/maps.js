(function (Ashfall) {
  'use strict'

  const {L,zones}=Ashfall
  const expeditionMaps=Object.freeze(['misty-grove','flooded-depot','black-quarry'].map((id,region)=>Object.freeze({
    id,name:zones[region],type:'expedition',region,width:L,height:L,generatorVersion:1,exitRadius:40
  })))

  Object.assign(Ashfall,{expeditionMaps})
})(window.Ashfall)
