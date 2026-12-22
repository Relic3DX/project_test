(function (Ashfall) {
  'use strict'

  const {saveVersion,normalizeSave,normalizeLocation,validLocationId,weaponDefinitions}=Ashfall
  const selectableWeapons=Object.values(weaponDefinitions).filter(weapon=>weapon.modes.length>1)

  function createCoreStorage(game, modules, env) {
    let newerSave=false,observed=false,lastRaw=null,loadFailed=false

    function readRecord(key){
      let raw
      try {
        raw=env.localStorage[key]??null
      }catch{return {readable:false,value:{},raw:null}}
      let value={}
      try{
        const parsed=JSON.parse(raw??'{}')
        if(parsed!==null&&typeof parsed==='object'&&!Array.isArray(parsed))value=parsed
      }catch{/* malformed data is recovered by the schema defaults */}
      return {readable:true,value,raw}
    }

    function load() {
      const {readable,value,raw}=readRecord('opar1')
      newerSave=Number.isSafeInteger(value.version)&&value.version>saveVersion
      observed=readable;lastRaw=raw;loadFailed=!readable
      const legacy=Number.isSafeInteger(value.version)&&value.version>0?{}:readRecord('oparFireModes').value
      game.save=normalizeSave(value,legacy)
    }

    function persist() {
      if(game.mission.adminProfile)return false
      const current=readRecord('opar1')
      if(Number.isSafeInteger(current.value.version)&&current.value.version>saveVersion)newerSave=true
      if(newerSave){
        game.ui.query('#note').textContent='Uložená pozícia pochádza z novšej verzie hry. Zmeny sa neuložia.'
        return false
      }
      if(!current.readable){
        game.ui.query('#note').textContent='Ukladanie nie je dostupné.'
        return false
      }
      // Avoid replacing a record changed by another window or after a failed read.
      if((observed&&current.raw!==lastRaw)||(loadFailed&&current.raw!==null)){
        game.ui.query('#note').textContent='Uložená pozícia sa zmenila v inom okne. Zmeny sa neuložia.'
        return false
      }
      try {
        const {profile,settings,world}=game.save
        if(!profile||!settings||!world)throw new Error('Invalid save state')
        const raw=JSON.stringify({version:saveVersion,profile,settings,world})
        env.localStorage.opar1=raw
        lastRaw=raw;observed=true;loadFailed=false
        return true
      } catch {
        game.ui.query('#note').textContent = 'Ukladanie nie je dostupné.'
        return false
      }
    }

    function readLocation(id){
      const locations=game.save.world.locations
      return validLocationId(id)&&Object.hasOwn(locations,id)?structuredClone(locations[id]):null
    }

    // Install a data-only checkpoint and write one complete save. Roll back the
    // persistent record if the write fails; the live map can retry later.
    function commitLocation(record,expectedRevision){
      if(game.mission.adminProfile||!validLocationId(record?.id)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)return null
      const locations=game.save.world.locations,id=record.id
      const previous=Object.hasOwn(locations,id)?locations[id]:null
      if((previous?.revision??0)!==expectedRevision)return null
      const next=normalizeLocation({...record,revision:expectedRevision+1},id)
      if(!next||(previous&&['definitionId','seed','generatorVersion','stateVersion'].some(key=>previous[key]!==next[key])))return null
      Object.defineProperty(locations,id,{value:next,writable:true,enumerable:true,configurable:true})
      if(persist())return next.revision
      if(previous)locations[id]=previous
      else delete locations[id]
      return null
    }

    function rememberFireModes(){
      game.save.settings.fireModes=Object.fromEntries(selectableWeapons.map(weapon=>[weapon.id,game.player.weapons[weapon.id].mode]))
      persist()
    }
    return {load, persist, readLocation, commitLocation, rememberFireModes}
  }

  Object.assign(Ashfall, { createCoreStorage })
})(window.Ashfall)
