"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const C=RescueCombat,R=Rescue,D=RescueCombatData;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
const roll=()=>0.5;
assert.equal(D.items.length,240);
assert.equal(D.abilities.length,77);
assert.equal(D.statuses.length,82);
assert.equal(D.items[55].price,50);
assert.equal(D.moves.length,RescueLearnsets.moves.length);
for(const [i,m] of D.moves.entries()){
  const expected=D.split.Special.includes(m.type)?"Special":"Physical";
  assert.equal(m.category,expected);
  assert.equal(RescueMoves.info.get(RescueLearnsets.moves[i][0]).category,expected);
}
assert.equal(C.effectiveness("Normal",["Ghost"]),0.5);
assert.equal(C.effectiveness("Ghost",["Steel"]),0.9);
assert.equal(C.effectiveness("Water",["Rock","Ground"]),2.25);
assert.equal(C.effectiveness("Fire",["Water","Dragon"]),0.81);
{
  const a=C.unit("Charmander",20),b=C.unit("Bulbasaur",20);
  const fire={type:"Fire",power:10},normal={type:"Normal",power:10};
  const calc=(m,critical=false,w)=>C.damage(a,b,m,critical,w,1);
  const base=calc(fire),physical=calc(normal),half=Math.round(C.beforeVariance(a,b,fire,false)/2);
  assert(calc(fire,true)>base&&calc(fire,false,"rain")<base&&calc(fire,false,"sun")>base);
  a.fx.status="Burned";
  assert.equal(calc(normal),physical); // B24E burn deals periodic damage only.
  assert.equal(calc(fire),base);
  b.fx.screen=5;
  assert.equal(calc(fire),half);
  delete b.fx.screen;
  b.abilities=["Thick Fat"];
  assert.equal(calc(fire),half);
  assert(C.hit(a,b,"Tackle",{},()=>0.999).missed);
  assert(!C.hit(a,b,"Swift",{},()=>0.999).missed);
  assert(!C.hit(a,b,null,{},()=>0).critical);
  const before=b.hp;
  assert(C.hit(a,b,"Growl",{},roll).affected);
  assert.equal(b.hp,before);assert.equal(b.fx.atk,-1);
  assert(C.hit(a,b,"Thunder Wave",{},()=>0.25).affected);
  assert.equal(b.fx.status,"Paralyzed");
  assert(!C.inflict(C.unit("Charmander",5),"Burned"));
  const absorb=C.unit("Vaporeon",10,2);
  assert.equal(C.hit(a,absorb,"Water Gun",{},roll).damage,0);
  assert(absorb.hp>2);
}
function start(){
  const s=R.load();
  R.begin(s,1);
  return s;
}
function turns(s,n){while(n--)R.spendTurn(s);}
{
  let s=start();s.run.hp=15;
  const max=R.leaderStats(s)[0];
  turns(s,5);assert.equal(s.run.hp,15+Math.floor(5*max/200));
  s=reload(s);turns(s,1);assert.equal(s.run.hp,15+Math.floor(6*max/200));
  turns(s,4);assert.equal(s.run.belly,99);
  const before=s.run.hp;
  s.run.fx.status="Poisoned";
  turns(s,2);assert.equal(s.run.hp,before-4);
  s.item66=1;assert(C.eat(s,66));assert(!s.run.fx.status);
  s.run.belly=0;s.run.hp=10;turns(s,6);assert.equal(s.run.hp,4);
  s.reviverSeeds=1;turns(s,4);
  assert.equal(s.reviverSeeds,0);assert.equal(s.run.hp,R.leaderStats(s)[0]);
  assert.equal(s.run.belly,100);
  s.run.hp=1;s.run.belly=0;
  assert.equal(R.step({realms:{rescue:s}}).kind,"exhausted");
}
{
  let s=start();
  s.item31=1;assert(C.equip(s,31));turns(s,13);
  s=reload(s);assert.equal(s.run.hunger,9.75);
  assert.equal(s.run.belly,100);turns(s,1);assert.equal(s.run.belly,99);
  s.item23=1;C.equip(s,23);turns(s,20);assert.equal(s.run.belly,99);
  s.run.belly=10;s.item82=1;assert(C.eat(s,82));assert.equal(s.run.belly,60);
  s.item89=1;s.item86=1;
  C.eat(s,89);const match=s.iq.Bulbasaur;C.eat(s,86);
  assert(match>s.iq.Bulbasaur-match);
  s.item135=1;s.item201=1;assert(C.orb(s,135));assert(C.orb(s,201));
  s=reload(s);assert.equal(s.run.weather,"sun");assert.equal(s.run.vision,1);
  R.advance(s);assert(!s.run.weather&&!s.run.vision);
  s.item1=1;s.item7=1;
  const b=C.unit("Rattata",8);
  assert(!C.throwItem(s,1,b,11,0)&&!C.throwItem(s,1,b,2,1)&&!C.throwItem(s,1,b,5,0,true));
  assert(C.throwItem(s,1,b,10,0));assert.equal(s.item1,0);
  assert(C.throwItem(s,7,b,2,1,true));
  R.endRun(s);s.item202=1;R.begin(s,2);s.run.depth=9;R.install(s.run);
  assert(!C.orb(s,202));assert.equal(s.item202,1);
  R.endRun(s);R.begin(s,62);assert.equal(s.item23,0);
  s=reload(s);R.endRun(s);assert.equal(s.item23,0);assert.equal(C.gear(s),0);
}
console.log("Combat modifiers, abilities, status, hunger, revival, gear, throws and orbs passed.");

for(const [linkedUses,cost] of [[1,0],[2,1],[3,2],[4,4]]){
  const s=start();
  s.item23=1;assert(C.equip(s,23));
  s.run.linkedUses=linkedUses;
  turns(s,2);
  assert.equal(s.run.belly,100-cost);
}

// B24E 08048E04 grants nutrition even if an ability prevents the penalty.
for(const [effect,rng] of [3,1,4,2,5].entries()){
  const s=R.load({hero:"Squirtle",partner:"Pikachu"});
  R.begin(s,20,1);
  const r=s.run;
  r.belly=effect===4?90:10;r.rng=rng;
  RescueItems.receive(s,84);
  assert(C.eat(s,84));
  assert.equal(RescueItems.quantity(s,84),0);
  assert.equal(r.belly,effect===4?100:40);
  if(effect===1)assert(r.fx.bound>=3&&r.fx.bound<=5);
  else if(effect===4)assert.deepEqual([r.fx.atk,r.fx.spAtk],[-3,-3]);
  else assert.equal(r.fx.status,["Poisoned",null,"Burned","Paralyzed"][effect]);
}
{
  const s=R.load({hero:"Bulbasaur",partner:"Squirtle"});
  R.begin(s,20,1);
  s.run.belly=0;s.run.rng=3;
  RescueItems.receive(s,84);
  assert(C.eat(s,84));
  assert.equal(s.run.belly,30);
  assert(!s.run.fx.status);
}
