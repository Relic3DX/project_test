(function (Ashfall) {
  'use strict'

  const { weatherDefaults, windPower, windLevels, microclimates, manualSpeeds, clamp, createRandom } = Ashfall

  function createWorldClimate(game, modules, env) {
    function regionWeather(){
     return game.environment.overrides[game.mission.region]||game.save.world.climates[game.mission.region]
    }

    function syncFieldConditions(){
     game.environment.wetness=game.environment.weather.wetness??game.environment.wetness
     game.environment.snow=game.environment.weather.snow
    }

    function selectRegionWeather(){
     game.environment.weather=regionWeather()
     syncFieldConditions()
    }

    function currentConditions(state){
     return weatherParts(weatherMix(state)<.5?state.previous:state.type)
    }

    function weatherParts(type){
     return typeof type==='number'?weatherDefaults[type]:type
    }

    function windFor(type){
     return typeof type==='number'?windPower[type]:windLevels[type.wind]
    }

    function weatherAmount(key,value,state=game.environment.weather){
     const mix=weatherMix(state)
     return (weatherParts(state.previous)[key]===value?1-mix:0)+(weatherParts(state.type)[key]===value?mix:0)
    }

    function skyNoise(i,channel){
     let n=game.save.world.skySeed^Math.imul(i,374761393)^Math.imul(channel,668265263)
     n=Math.imul(n^(n>>>16),0x7feb352d)
     n=Math.imul(n^(n>>>15),0x846ca68b)
     return ((n^(n>>>16))>>>0)/4294967296
    }
    // Jitter each shared keyframe by up to 30% of its period.
    function skyCurve(at,period,channel){
     const t=at/period
     let i=Math.floor(t)
     const key=k=>k+.6*skyNoise(k,channel+1)-.3
     if(key(i)>t)i--
     else if(key(i+1)<=t)i++
     const f=(t-key(i))/(key(i+1)-key(i))
     const start=skyNoise(i,channel)
     return start+(skyNoise(i+1,channel)-start)*f*f*(3-2*f)
    }

    function pressureAt(at,zone){
     const t=at-microclimates[zone].lag
     return clamp(974+68*skyCurve(t,1800,1)+6*skyCurve(t,800,3+zone*2)-3,970,1045)
    }

    function airRandom(a){
     a.seed=(Math.imul(a.seed,1664525)+1013904223)>>>0
     return a.seed/4294967296
    }

    function windClass(speed){
     return speed<5.5?0:speed<15.5?5:speed<35.5?1:speed<55.5?6:4
    }

    function windTurn(from,to){return (to-from+540)%360-180}

    function precipitation(a,kind){
     if(!kind)return 0
     if(a.temp<0)return 3
     if(a.temp<=2)return 6
     if(kind===5&&a.temp>15)return 5
     return kind===2||kind===4?kind:1
    }

    function nextConditions(previous,a){
     const roll=()=>airRandom(a)
     const instability=clamp((1028-a.pressure)/43-a.trend*.038,0,1)
     const target=Math.round(clamp(3*instability+(a.humidity-70)/50+roll()*1.4-.7,0,3))
     const cloud=previous?previous.cloud+Math.sign(target-previous.cloud):target
     const chance=clamp(.05+.58*instability+(a.humidity-65)/100+(cloud-2)*.24+(previous?.rain ? .12 : 0),0,.96)
     const wet=cloud>0&&roll()<chance
     const storm=wet&&cloud===3&&a.temp>15&&roll()<.6*instability
     const kind=storm?(roll()<.28?5:1):cloud===1||roll()<.3?4:roll()<.33?2:1
     return {cloud,rain:wet?precipitation(a,kind):0,wind:storm?2:windClass(a.speed)}
    }

    function snowfallStrength(state=game.environment.weather){
     return weatherAmount('rain',3,state)+.5*weatherAmount('rain',6,state)
    }

    function rainLevel(type,at){
     if(type===5)return 1
     const rain=weatherParts(type).rain
     if(rain===1)return .58
     if(rain===2)return .41*clamp((Math.sin(at*.12)+.35)*1.3,0,1)
     if(rain===4)return .19
     if(rain===6)return .28
     return 0
    }

    function rainStrength(state=game.environment.weather){
     const at=state.at??game.mission.time,mix=weatherMix(state)
     return rainLevel(state.previous,at)*(1-mix)+rainLevel(state.type,at)*mix
    }
    // Approximate the dew point near saturation for fog and morning dew.
    function dewPoint(a){
     const gamma=Math.log(Math.max(1,a.humidity)/100)+17.62*a.temp/(243.12+a.temp)
     return 243.12*gamma/(17.62-gamma)
    }

    function updateAir(state,initial=false){
     const a=state.air,local=microclimates[a.zone],at=Math.floor(state.at)
     const manual=state.next===Infinity
     const hour=at%2880/120
     const phase=hour<5?(hour+9)/14:hour<15?(15-hour)/10:(hour-15)/14
     const warmth=Math.cos(Math.PI*phase)
     a.pressure=pressureAt(at,a.zone)
     a.trend=a.pressure-pressureAt(at-120,a.zone)
     const low=clamp((1025-a.pressure)/45,0,1)
     const light=daylightFactor(state)
     const wet=rainStrength(state)+snowfallStrength(state)+weatherAmount('rain',5,state)
     const mass=skyCurve(at-local.lag,7200,10)
     const base=10+Math.sign(mass-.5)*Math.pow(Math.abs(mass*2-1),2)*23
     const target=base+local.temp+warmth*local.range*(2+5*light)-wet*2
     const before=a.temp??target
     a.temp=clamp(before+(target-before)*(initial?1:.016),-20,35)
     const humidity=63+local.humidity+low*18-(a.temp-10)*1.35+state.wetness*12+wet*24+(1-light)*6
     a.humidity=clamp(initial?humidity:a.humidity+(humidity-a.humidity)*.021,0,100)
     const storm=weatherAmount('wind',2,state)
     const speed=manual?manualSpeeds[weatherParts(state.type).wind]:
      clamp((2+low*low*37+Math.abs(a.trend)*2.1+skyCurve(at,470,12+a.zone*2)*9+storm*20)*local.wind,0,90)
     a.speed=initial?speed:a.speed+(speed-a.speed)*.045
     if(!initial)a.direction=(a.direction+a.turn+360)%360
     if(at>=a.turnAt||initial){
      const bearing=360*skyCurve(at-local.lag,1800,20)+(airRandom(a)-.5)*75
      const duration=20+Math.floor(airRandom(a)*41)
      a.turnAt=at+duration
      a.turn=windTurn(a.direction,bearing)/duration
     }
     if(at>=a.gustAt||initial){
      a.gustAt=at+5+Math.floor(airRandom(a)*21)
      a.peak=Math.min(90,a.speed*(1.08+airRandom(a)*.5))
     }
     const pulse=Math.max(0,1-Math.abs(a.gustAt-at-2)/2)
     a.gust=clamp(a.speed+(a.peak-a.speed)*pulse,a.speed,90)
     const saturation=a.humidity>90?clamp(1-(a.temp-dewPoint(a))/1.85,0,1):0
     const fog=manual?(weatherParts(state.type).wind===3?1:0):
      saturation*clamp((16-a.speed)/10,0,1)*(a.temp<before||hour<7?1:.48)
     a.fog=initial?fog:a.fog+(fog-a.fog)*.035
    }

    function weatherMix(state=game.environment.weather){
     const duration=weatherParts(state.type).wind===2?30:18
     const t=clamp(((state.at??game.mission.time)-state.since)/duration,0,1)
     return t*t*(3-2*t)
    }

    function forecast(type,previous,at=game.mission.time,air){
     const random=air?airRandom(air):createRandom(game.save.world.skySeed^Math.floor(at))()
     return {type,previous,since:at,next:at+120+(air?Math.floor(random*91):random*90)}
    }

    function initAir(state,zone){
     state.air={zone,seed:(game.save.world.skySeed+Math.imul(zone+1,2654435761))>>>0,direction:360*skyCurve(state.at,1800,20)}
     updateAir(state,true)
    }

    function loadClimate(state,zone,at){
     const validType=type=>Number.isInteger(type)?type>=0&&type<weatherDefaults.length:
      type&&['cloud','rain','wind'].every((key,i)=>Number.isInteger(type[key])&&type[key]>=0&&type[key]<[4,7,7][i])
     if(state&&state.at===at&&Number.isFinite(state.next)&&state.next>Math.floor(at)&&Number.isFinite(state.since)&&state.since<=at&&
        validType(state.type)&&validType(state.previous)&&[state.snow,state.wetness].every(value=>Number.isFinite(value)&&value>=0&&value<=1)){
      const air=state.air
      if(!air||air.zone!==zone||!['seed','direction','pressure','trend','temp','humidity','speed','turnAt','turn','gustAt','peak','gust','fog'].every(key=>Number.isFinite(air[key])))initAir(state,zone)
      delete state.lastFlashCycle
      return state
     }
     const type={cloud:1,rain:0,wind:0}
     state={type,previous:type,since:at,at,snow:0,wetness:0}
     initAir(state,zone)
     const first=nextConditions(null,state.air)
     Object.assign(state,forecast(first,first,at,state.air))
     state.snow=first.rain===3?.38:0
     return state
    }

    function climateWind(state){
     if(state.air&&state.next!==Infinity)return Math.min(1.65,state.air.gust/34)
     const from=windFor(state.previous)
     const boost=state.air&&state.air.speed?state.air.gust/state.air.speed:1
     return Math.min(1.65,(from+(windFor(state.type)-from)*weatherMix(state))*boost)
    }

    function daylightFactor(state){
     const lightFor=type=>typeof type==='number'?[1,.23,.17,.19,.78,.055,.32][type]:[1,.78,.5,.32][type.cloud]
     const mix=weatherMix(state)
     return lightFor(state.previous)*(1-mix)+lightFor(state.type)*mix
    }
    // Integrate only completed seconds so sleep, reloads and frame rates agree.
    function advanceClimate(state,until){
     while(Math.floor(state.at)<Math.floor(until)){
      state.at=Math.floor(state.at)+1
      const a=state.air
      if(a)updateAir(state)
      const rain=rainStrength(state),falling=snowfallStrength(state)
      const melt=a?clamp((a.temp+.5)/9,0,2):1
      const accumulation=a&&state.next!==Infinity?clamp((2-a.temp)/2,0,1):1
      const melted=Math.min(state.snow,melt*(1-falling)*(1+rain)/54)
      state.snow=clamp(state.snow+falling*accumulation/21-melted,0,1)
      const moisture=rain+weatherAmount('rain',5,state)*.4
      const sun=Math.max(0,-Math.cos(state.at*Math.PI/1440))
      const drying=a?microclimates[a.zone].drying*(.15+sun*daylightFactor(state)+climateWind(state)*.38)
        *clamp((a.temp+6)/18,.1,2)*(1-a.humidity*.008)/90:.01
      state.wetness=clamp(state.wetness+moisture/7+melted*.7-drying,0,1)
      if(a&&state.next!==Infinity){
       if(state.at>=state.next){
        const type=nextConditions(weatherParts(state.type),a)
        Object.assign(state,forecast(type,state.type,state.at,a))
       }else if(weatherMix(state)===1&&state.next-state.at>=18){
        const current=weatherParts(state.type)
        const rain=precipitation(a,current.rain)
        const wind=current.wind===2&&a.temp>15?2:windClass(a.speed)
        if(rain!==current.rain||wind!==current.wind){
         state.previous=state.type
         state.type={...current,rain,wind}
         state.since=state.at
        }
       }
      }
     }
     state.at=until
     if(!state.air&&until>=state.next){
      initAir(state,0)
      Object.assign(state,forecast(nextConditions(weatherParts(state.type),state.air),state.type,until,state.air))
     }
    }

    function advanceRegions(until){
     const refresh=Math.floor(regionWeather().at)!==Math.floor(until)
     for(const state of game.save.world.climates)advanceClimate(state,until)
     for(const state of game.environment.overrides)if(state)advanceClimate(state,until)
     return refresh
    }

    return {
      regionWeather,
      selectRegionWeather,
      syncFieldConditions,
      currentConditions,
      weatherParts,
      windFor,
      weatherAmount,
      skyNoise,
      skyCurve,
      pressureAt,
      airRandom,
      windClass,
      windTurn,
      precipitation,
      nextConditions,
      snowfallStrength,
      rainStrength,
      dewPoint,
      updateAir,
      weatherMix,
      forecast,
      initAir,
      loadClimate,
      climateWind,
      daylightFactor,
      advanceClimate,
      advanceRegions
    }
  }

  Object.assign(Ashfall, { createWorldClimate })
})(window.Ashfall)
