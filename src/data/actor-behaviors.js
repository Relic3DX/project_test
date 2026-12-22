(function (Ashfall) {
  'use strict'

  const actorBehaviors={
    zombie:{controller:'meleeWander',baseHp:3,hpPerRegion:1,noticeRange:120,noticePerRegion:12,alertRange:240,
      switchChance:.30,hitResetSeconds:2,shooterFocusSeconds:3,
      chaseSpeed:37,speedPerRegion:7,wanderSpeed:9,wanderTurn:.73,attackRange:11,damage:12,damagePerRegion:2,attackTime:.55},
    idle:{controller:'idle'}
  }
  const actorBehavior=id=>Object.hasOwn(actorBehaviors,id)?actorBehaviors[id]:undefined
  Object.assign(Ashfall,{actorBehaviors,actorBehavior})
})(window.Ashfall)
