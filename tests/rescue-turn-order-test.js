"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const C=RescueCombat,R=Rescue;
const fighter=()=>({...C.unit("Rattata",20),abilities:[],hp:800,max:999});
const step=x=>(Math.imul(x,0x5d588b65)+1)>>>0;
const hitRolls=[100,100,100,16384,100];
function verify(field,caps){
  assert.deepEqual(field.trace.map(([n])=>n),caps);
  let seed=12;
  for(const [,prior] of field.trace){
    assert.equal(prior,seed);
    seed=step(seed);
  }
  assert.equal(field.rng,seed);
  assert.equal(RescueRng.word(field),step(seed)>>>16);
}
function strike(a,b,name,caps){
  const field={rng:12,trace:[]};
  const result=C.hit(a,b,name,field);
  verify(field,caps);
  return result;
}
{
  const a=fighter(),b=fighter();
  a.fx.whiff=1;
  assert(strike(a,b,"Tackle",[100]).missed);
  // Self-targeted checks still draw before bypassing Whiffer.
  assert(strike(a,a,"Tackle",hitRolls).hits);
  delete a.fx.whiff;
  b.abilities=["Battle Armor"];
  a.fx.focus=3;
  assert(!strike(a,b,"Tackle",[100,100,16384,100]).critical);
  b.abilities=[];
  assert(strike(a,b,"Double Kick",[...hitRolls,...hitRolls]).critical);
}
{
  const a=fighter(),b=fighter();
  a.skills=[1];b.types=["Rock"];
  const crit=roll=>C.hit(a,b,"Double Kick",{},()=>roll).critical;
  assert(crit(0.39));
  assert(!crit(0.40));
  b.types=["Rock","Poison"];
  assert(!crit(0.39)); // weakness and resistance cancel for IQ
  b.abilities=["Wonder Guard"];
  assert.equal(C.hit(a,b,"Double Kick",{},()=>0.4).damage,0);
  b.abilities=[];b.types=["Normal"];
  const damage=C.hit(a,b,"Water Gun",{},()=>0.5).damage;
  b.hp=100;b.abilities=["Water Absorb"];
  assert.equal(C.hit(a,b,"Water Gun",{},()=>0.5).damage,0);
  assert.equal(b.hp,100+damage);
  b.abilities=["Flash Fire"];
  for(let i=1;i<=3;i++){
    C.hit(a,b,"Ember",{},()=>0.5);
    C.tick(b,{},()=>0.5);
    assert.equal(C.restore(b.fx).flash,Math.min(2,i));
  }
}
{
  const a=fighter(),b=fighter(),r={rng:12,trace:[]};
  b.abilities=["Lightningrod"];
  const result=C.hit(a,b,"Thundershock",r,RescueRng.stream(r),undefined,{lightningrod:b});
  assert(result.missed);
  assert.equal(b.hp,800);
  verify(r,[100]);
}
{
  // Apply each successive 24.8 factor before rounding the damage.
  const a=fighter(),b=fighter(),move=RescueAI.moves.get("Rollout");
  const full=C.beforeVariance(a,b,move,false);
  const expected=[1,1.5,2,2.5,3].reduce((sum,k)=>sum+Math.round(Math.round(full*k*65536)/65536),0);
  const result=C.hit(a,b,"Rollout",{},()=>0.5);
  assert.equal(result.hits,5);
  assert.equal(result.damage,expected);
}
function fight(){
  const s=R.load({hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:30}});
  R.begin(s,1,351);
  Object.assign(s.run,{trace:[],rng:12});
  const foe=fighter();
  foe.fx.bound=10;
  return {s,r:s.run,foe};
}
{
  const {s,r,foe}=fight();
  r.fx.sure=1;
  const report=C.round(s,foe,["Growl"],{});
  assert(report.notes.includes("Rattata's Attack fell slightly!"));
}
{
  const {s,r,foe}=fight();
  // String Shot on an even turn removes the foe's upcoming action.
  r.fx.sure=1;
  const report=C.round(s,foe,["String Shot"],{});
  assert(report.notes.includes("Rattata was slowed!"));
  assert.equal(foe.fx.speed,-1);
  assert.equal(foe.fx.bound,10);
  verify(r,[100,100]);
}
{
  const {s,r,foe}=fight();
  foe.fx.speed=1;
  foe.fx.status="Poisoned";
  C.round(s,foe,null,{});
  assert.equal(foe.fx.bound,8);
  assert.equal(foe.fx.ailmentClock,9);
  assert.equal(foe.hp,796);
  verify(r,[100,100,100]);
}
{
  const {s,r,foe}=fight();
  r.fx.speed=1;
  C.round(s,foe,["Tackle","Tackle"],{});
  assert.equal(r.phase,1);
  assert.equal(r.turns,0);
  assert.equal(foe.fx.bound,10);
  assert.equal(r.belly,99);
  verify(r,[...hitRolls,...hitRolls,100]);
}
{
  const {s,r,foe}=fight();
  foe.hp=1;
  const result=C.round(s,foe,["Tackle","Tackle"],{});
  assert.equal(result.finisher,"Pikachu");
  assert.equal(foe.fx.bound,10);
  verify(r,[...hitRolls,100]);
}
console.log("Speed changes, per-actor residuals, linked KOs, self-hits, armor, IQ and RNG endpoints passed.");
// Observing passive damage must not change a single roll or HP result.
for(const [fx,cause] of [[{wakingDamage:7},"nightmare"],[{perish:1},"perish"],
  [{constricted:3},"constricted"],[{wrapped:4},"wrapped"],[{seeded:3},"seeded"],[{curse:4},"curse"]]){
  const unit=fighter();Object.assign(unit.fx,fx);
  const copy=structuredClone(unit),field={rng:123},other={rng:123},events=[];
  C.tick(unit,field,undefined,false,false,(key,hp)=>events.push([key,hp]));
  C.tick(copy,other,undefined,false,false);
  assert.deepEqual(events,[[cause,800]]);
  assert.equal(field.rng,other.rng);
  assert.deepEqual(unit,copy);
}
