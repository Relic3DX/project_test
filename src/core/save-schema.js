(function (Ashfall) {
  'use strict'

  const {itemIds,campaignTasks,professions,upgrades,weaponDefinitions,normalizeQuests,campaignProgress,setCampaignProgress}=Ashfall
  const saveVersion=4
  const {storageCapacity,stackEntry,countItem,itemAmount,itemIdOf}=Ashfall
  const legacyStockIds=['scrap','chips','cores','wood','stone','ore']
  const integer=(value,fallback,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(value)&&value>=0&&value<=max?value:fallback
  const isRecord=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  const selectableWeapons=Object.values(weaponDefinitions).filter(weapon=>weapon.modes.length>1)
  const sections={
    profile:['cash','task','wins','stock','practice',...upgrades,'tracked'],
    settings:['stationMusicMuted','missionAmbienceMuted','fireModes'],
    world:['day','minutes','skySeed','climates']
  }

  function normalizeSlots(raw,capacity){
    const slots=Array(capacity).fill(null)
    if(!Array.isArray(raw))return slots
    for(let i=0;i<Math.min(capacity,raw.length);i++){
      const id=Ashfall.itemIdOf(raw[i]),quantity=integer(Ashfall.itemAmount(raw[i]),0)
      if(Ashfall.isPackItem(id)&&quantity&&quantity<=Ashfall.itemDefinitions[id].stackLimit)slots[i]=stackEntry(id,quantity)
    }
    return slots
  }

  // A v3 warehouse had no size limit. Retain any excess without allocating
  // unbounded arrays and bring it into the visible slots as space opens up.
  function refillStorage(profile){
    if(!profile.reserve)return
    for(const id of itemIds){
      const amount=profile.reserve[id]
      if(!amount)continue
      const left=addToStorage(profile.storage,id,amount)
      if(left)profile.reserve[id]=left
      else delete profile.reserve[id]
    }
    if(!Object.keys(profile.reserve).length)delete profile.reserve
  }

  function addToStorage(slots,id,amount){
    for(const empty of [false,true]){
      for(let i=0;i<slots.length&&amount>0;i++){
        if(empty?slots[i]!==null:itemIdOf(slots[i])!==id)continue
        const n=itemAmount(slots[i])
        const add=Math.min(amount,Ashfall.itemDefinitions[id].stackLimit-n)
        if(add>0)slots[i]=stackEntry(id,n+add)
        amount-=add
      }
    }
    return amount
  }

  // Shops and quests use a derived count view. Only slots and legacy overflow are stored.
  function attachStock(profile){
    if(Object.hasOwn(profile,'stock'))return
    const counts={}
    for(const id of itemIds)Object.defineProperty(counts,id,{
      enumerable:true,
      get(){return countItem(profile.storage,id)+(profile.reserve?.[id]??0)},
      set(value){
        if(!Number.isSafeInteger(value)||value<0)throw new RangeError('Invalid stock count')
        const slots=profile.storage
        let delta=value-this[id]
        if(delta>0){
          const left=addToStorage(slots,id,delta)
          if(left){
            profile.reserve??={}
            profile.reserve[id]=(profile.reserve[id]??0)+left
          }
          return
        }
        if(profile.reserve?.[id]){
          const take=Math.min(-delta,profile.reserve[id])
          profile.reserve[id]-=take
          if(!profile.reserve[id])delete profile.reserve[id]
          delta+=take
        }
        for(let i=0;i<slots.length&&delta<0;i++){
          if(itemIdOf(slots[i])!==id)continue
          const amount=itemAmount(slots[i]),take=Math.min(-delta,amount)
          slots[i]=stackEntry(id,amount-take)
          delta+=take
        }
        refillStorage(profile)
      }
    })
    Object.defineProperty(profile,'stock',{value:counts})
  }

  // The legacy console properties are accessors, never a second saved copy.
  function createSaveState(record){
    attachStock(record.profile)
    Object.defineProperty(record.profile,'task',{
      get(){return campaignProgress(this)},set(value){setCampaignProgress(this,value)}
    })
    for(const [section,keys] of Object.entries(sections))for(const key of keys){
      Object.defineProperty(record,key,{
        get(){return this[section][key]},set(value){this[section][key]=value}
      })
    }
    return record
  }

  function cloneSaveState(save){return createSaveState(structuredClone(save))}

  function migrateSave(stored,legacyFireModes={}){
    const version=integer(stored.version,0)
    if(version>=2)return stored
    let flat=stored
    if(version===0){
      const stock=Array.isArray(stored.stock)?Object.fromEntries(legacyStockIds.map((id,i)=>[id,stored.stock[i]])):stored.stock
      flat={...stored,stock,fireModes:isRecord(stored.fireModes)?stored.fireModes:legacyFireModes}
    }
    const select=section=>Object.fromEntries(sections[section].map(key=>[key,flat[key]]))
    return {version:2,profile:select('profile'),settings:select('settings'),world:{...select('world'),locations:{}}}
  }

  function normalizeFireModes(stored){
    const modes=isRecord(stored)?stored:{}
    const legacy={
      pistol:modes.burst===true?'burst':'single',
      m4a1:modes.fullAuto===true?'full':'single',
      mp5:['single','burst','full'][integer(modes.mp5Mode,0,2)]
    }
    return Object.fromEntries(selectableWeapons.map(weapon=>[
      weapon.id,weapon.modes.includes(modes[weapon.id])?modes[weapon.id]:legacy[weapon.id]??weapon.modes[0]
    ]))
  }

  const validLocationId=id=>typeof id==='string'&&id.length>0&&id.trim()===id

  // Persistent location payloads are explicit JSON values, not runtime entity,
  // Canvas, Audio, Map, cyclic references or objects with getters.
  function copyJson(value,ancestors=new Set()){
    if(value===null||typeof value==='string'||typeof value==='boolean'||Number.isFinite(value))return value
    if(!value||typeof value!=='object'||ancestors.has(value))throw new Error('Invalid location state')
    const prototype=Object.getPrototypeOf(value)
    if(!Array.isArray(value)&&prototype!==null&&Object.getPrototypeOf(prototype)!==null)throw new Error('Invalid location state')
    if(Object.getOwnPropertySymbols(value).some(key=>Object.prototype.propertyIsEnumerable.call(value,key)))throw new Error('Invalid location state')
    ancestors.add(value)
    let result
    if(Array.isArray(value)){
      const entries=Object.keys(value)
      if(entries.length!==value.length)throw new Error('Invalid location state')
      result=Array.from({length:value.length},(_,index)=>{
        const descriptor=Object.getOwnPropertyDescriptor(value,String(index))
        if(!descriptor||!Object.hasOwn(descriptor,'value'))throw new Error('Invalid location state')
        return copyJson(descriptor.value,ancestors)
      })
    }else{
      const entries=Object.entries(Object.getOwnPropertyDescriptors(value)).filter(([,descriptor])=>descriptor.enumerable)
      if(entries.some(([,descriptor])=>!Object.hasOwn(descriptor,'value')))throw new Error('Invalid location state')
      result=Object.fromEntries(entries.map(([key,descriptor])=>[key,copyJson(descriptor.value,ancestors)]))
    }
    ancestors.delete(value)
    return result
  }

  function normalizeLocation(record,id=record?.id){
    if(!isRecord(record)||!validLocationId(id)||record.id!==id||!validLocationId(record.definitionId)||
      integer(record.seed,undefined,4294967295)===undefined||!Number.isSafeInteger(record.generatorVersion)||record.generatorVersion<1||
      !Number.isSafeInteger(record.stateVersion)||record.stateVersion<1||!Number.isSafeInteger(record.revision)||record.revision<1||!isRecord(record.state))return null
    try{
      return {id,definitionId:record.definitionId,seed:record.seed,generatorVersion:record.generatorVersion,
        stateVersion:record.stateVersion,revision:record.revision,state:copyJson(record.state)}
    }catch{return null}
  }

  function normalizeLocations(stored){
    const locations=Object.create(null)
    for(const [id,value] of Object.entries(isRecord(stored)?stored:{})){
      const record=normalizeLocation(value,id)
      if(record)locations[id]=record
    }
    return locations
  }

  function normalizeSave(stored,legacyFireModes){
    const migrated=migrateSave(isRecord(stored)?stored:{},legacyFireModes)
    const profile=isRecord(migrated.profile)?migrated.profile:{}
    const settings=isRecord(migrated.settings)?migrated.settings:{}
    const world=isRecord(migrated.world)?migrated.world:{}
    const personal={
      cash:integer(profile.cash,40),quests:normalizeQuests(profile.quests),wins:integer(profile.wins,0),
      storage:normalizeSlots(profile.storage,storageCapacity),
      practice:professions.map((_,i)=>integer(Array.isArray(profile.practice)?profile.practice[i]:undefined,0))
    }
    if(isRecord(profile.loadedAmmo)){
      for(const {id,capacity,reloadType} of Object.values(weaponDefinitions)){
        const rounds=integer(profile.loadedAmmo[id],0,capacity+Number(reloadType==='magazine'))
        if(rounds)(personal.loadedAmmo??={})[id]=rounds
      }
    }
    attachStock(personal)
    for(const id of itemIds){
      const old=Array.isArray(profile.storage)?profile.reserve?.[id]:profile.stock?.[id]
      const extra=integer(old,0,Number.MAX_SAFE_INTEGER-personal.stock[id])
      if(extra)personal.stock[id]+=extra
    }
    if(migrated.version<3)setCampaignProgress(personal,integer(profile.task,0,campaignTasks.length))
    upgrades.forEach((key,i)=>personal[key]=integer(profile[key],0,i===0?5:3))
    if(Array.isArray(profile.pack)){
      const pack=normalizeSlots(profile.pack,8+4*personal.bag)
      if(pack.some(Boolean))personal.pack=pack
    }
    personal.tracked=upgrades.filter((key,i)=>Array.isArray(profile.tracked)&&profile.tracked.includes(key)&&personal[key]<(i===0?5:3))
    return createSaveState({
      version:saveVersion,
      profile:personal,
      settings:{stationMusicMuted:settings.stationMusicMuted===true,missionAmbienceMuted:settings.missionAmbienceMuted===true,fireModes:normalizeFireModes(settings.fireModes)},
      world:{
        day:Math.max(1,integer(world.day,1,Math.floor(Number.MAX_SAFE_INTEGER/2880))),
        minutes:Number.isFinite(world.minutes)&&world.minutes>=0&&world.minutes<1440?world.minutes:480,
        skySeed:integer(world.skySeed,undefined,4294967295),
        climates:Array.isArray(world.climates)?world.climates:[],locations:normalizeLocations(world.locations)
      }
    })
  }

  Object.assign(Ashfall,{saveVersion,refillStorage,attachStock,createSaveState,cloneSaveState,normalizeSave,normalizeLocation,validLocationId})
})(window.Ashfall)
