(function (Ashfall) {
  'use strict'

  const { createActor } = Ashfall
  const zombieTypes = {
    hollow: 'Vyhladnutý',
    miner: 'Baník',
    forester: 'Drevorubač',
    medic: 'Sanitár'
  }

  const parts = {torso:1,head:2,leftArm:4,rightArm:8,leftLeg:16,rightLeg:32}
  const bothLegs = parts.leftLeg|parts.rightLeg

  // Appearance must never advance the map or weapon random streams.
  function zombieTraits({x,y,phase=0}) {
    let seed=Math.imul(Math.round(x*37),1597334677)^Math.imul(Math.round(y*37),3812015801)^Math.round(phase*65535)
    function pick(n){
      seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
      return (seed>>>0)%n
    }
    return {type:Object.keys(zombieTypes)[pick(4)],skin:pick(4),cloth:pick(4),pants:pick(4),
      height:pick(3)-1,bulk:pick(2),stoop:pick(3),wrap:pick(4),scar:pick(3),hair:pick(3),tear:pick(3)}
  }

  function createEnemy(point, zone, phase, game) {
    const behavior=Ashfall.actorBehavior(point.behaviorId??'zombie')
    if(!behavior||behavior.controller!=='meleeWander')throw new Error('Invalid enemy behavior')
    const enemy=createActor('enemy',point,{...point,behaviorId:point.behaviorId??'zombie',
      hp:behavior.baseHp+zone*behavior.hpPerRegion,phase,hit:0,missing:0,stride:phase,face:1},game)
    enemy.traits=zombieTraits(enemy)
    return enemy
  }

  Object.assign(Ashfall, { parts, bothLegs, zombieTraits, createEnemy, zombieTypes })
})(window.Ashfall)
