"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,C=RescueCombat,A=RescueAI;
assert.equal(C.restore({decoy:10,decoySide:0}).decoySide,0);
assert.equal(C.restore({decoy:10,decoySide:1}).decoySide,1);
function rolls(fn=()=>0){
  const caps=[];
  return Object.assign(()=>0,{caps,int:n=>{caps.push(n);return fn(n);}});
}
// Independent integer reference for each 48.16 rounding boundary.
const mul=(a,b)=>(a*b+32768n)>>16n;
for(const side of [0,1])for(const variance of [0,1,8192,16383])for(let id=1;id<=6;id++){
  const a=C.unit("Rattata",30),b=C.unit("Rattata",30,999);
  Object.assign(a,{side,atk:47,abilities:[]});
  Object.assign(b,{def:18,abilities:[]});
  const rng=rolls(n=>n===16384?variance:0);
  assert(C.projectileHit(0,b,rng));
  C.projectileDamage(a,b,id,{},rng);
  const x=31n*8192n+(side?(47n*65536n+1n)/3n:30n*0xaaaan);
  const base=mul(mul(x,x),0xcccn)+2n*x-8n*65536n;
  assert.equal(999-b.hp,Number((mul(base,57344n+BigInt(variance))+32768n)>>16n));
  assert.deepEqual(rng.caps,[100,100,100,16384,100]);
}
{
  const a=C.unit("Rattata",30),b=C.unit("Rattata",30,999),rng=rolls();
  b.abilities=["Shell Armor"];a.fx.focus=1;
  assert.equal(C.projectileDamage(a,b,2,{},rng).critical,false);
  assert.deepEqual(rng.caps,[100,16384,100]);
  for(const id of [7,8]){
    const hp=b.hp;
    C.projectileDamage(a,b,id,{},rng);
    assert.equal(hp-b.hp,id===7?20:15);
  }
  assert.deepEqual(rng.caps,[100,16384,100]);
}
{
  const a=C.unit("Rattata",30),b=C.unit("Rattata",30,999);
  const high=rolls(n=>n-1);
  assert(!C.projectileHit(0,b,high));
  assert(C.projectileHit(42,b,high));
  b.gear=37;
  assert(!C.projectileHit(42,b,high));
  b.gear=0;b.skills=[5];
  assert(C.projectileDamage(a,b,1,{},high).missed);
  assert.equal(b.hp,999);
  a.skills=[5];
  assert(!C.projectileDamage(a,a,1,{},high).missed);
}
function arena(gear=0){
  const s=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"],
    levels:{Pikachu:30,Squirtle:50},team:["Squirtle"],skills:{Pikachu:[]},bag:[],berries:0});
  R.begin(s,0,351);
  s.team=[];
  if(gear){RescueItems.receive(s,gear);RescueBag.give(s,"Pikachu",gear);}
  const f=R.floor,r=s.run,p={map:R.woods,x:10,y:10,facing:"right"};
  Object.assign(f,{start:570,spawns:[],objects:{},levels:{},traps:{},loot:{},initial:{}});
  f.tiles.fill(1);f.rooms.fill(1);delete f.house;delete f.shop;
  function foe(x,y,held=0){
    const k=y*56+x;
    f.spawns.push(k);f.objects[k]="Rattata";f.levels[k]=50;
    f.initial[k]={k,fx:{bound:10,held,quantity:1}};
  }
  function shoot(id,rng=rolls()){
    RescueItems.receive(s,id);
    return A.action(s,f,p,[1,0],"throw",id,rng).animations.filter(v=>v.flight);
  }
  return {f,r,foe,shoot};
}
{
  const {foe,shoot,r}=arena(),hp=r.hp;
  foe(12,10,38);
  const [hit]=shoot(1);
  assert.deepEqual(hit.flight.path.map(p=>p.x),[10,11,12,11,10]);
  assert(hit.to.leader&&r.hp<hp);
}
{
  const {foe,shoot}=arena(38);
  foe(12,10,38);
  assert.deepEqual(shoot(1)[0].flight.path.map(p=>p.x),[10,11,12,11,10,11,12,11,10,11,12]);
}
{
  const {foe,shoot,f}=arena(39);
  f.tiles[571]=0;foe(10,8);
  assert.deepEqual(shoot(1)[0].flight.path.map(p=>p.y),[10,9,8]);
}
{
  const {foe,shoot,f}=arena(15),rng=rolls();
  f.tiles[571]=0;foe(12,10,38);foe(14,10);
  const hits=shoot(1,rng);
  assert.deepEqual(hits.filter(v=>v.to.name).map(v=>v.to.x),[12,14]);
  assert.equal(hits.at(-1).flight.path[0].x,14);
  assert(hits[1].flight.continuation);
  assert.deepEqual(rng.caps.slice(0,10),[100,100,100,100,16384,100,100,100,16384,100]);
}
{
  const {foe,shoot,f,r}=arena();
  f.tiles[571]=0;foe(12,11,38);foe(13,10);
  assert.deepEqual(shoot(7)[0].flight.path.at(-1),{x:12,y:11});
  assert.equal(r.drops[572],7);
}
{
  const {f}=arena();
  const actor=(x,y,side)=>Object.assign(C.unit("Rattata",30),{x,y,side,skills:[22,3]});
  const u=actor(10,10,0),far=actor(14,10,1),near=actor(10,11,1);
  const choose=rng=>A.decide(f,[u,far,near],u,rng).target;
  u.gear=1;
  assert.equal(choose(rolls()),far);
  assert.equal(choose(RescueRng.stream({rng:1})),far); // 36 passes
  assert.equal(choose(RescueRng.stream({rng:2})),near); // 72 fails, 39 passes
  far.fx.status="Petrified";far.fx.turns=5;
  assert.equal(choose(rolls()),near);
  far.fx={decoy:12,decoySide:0};
  assert.equal(choose(rolls()),near);
  near.fx={decoy:12,decoySide:1};far.fx={};
  assert.equal(choose(rolls()),near);
  near.fx={};
  f.tiles[571]=0;
  assert.equal(choose(rolls()),near);
  u.gear=7;
  const rng=rolls(n=>n===2?1:0);
  assert.equal(choose(rng),near);
  assert.deepEqual(rng.caps,[100,100,2]);
}
// A stone uses the relationship table, including who applied Decoy.
// A straight throw still collides with an unseen Pokémon along its path.
for(const [gear,fx,expected] of [
  [0,{invisible:8},14],[26,{invisible:8},12],
  [0,{decoy:9,decoySide:0},14],[0,{decoy:9,decoySide:1},12]
]){
  const {foe,f,shoot}=arena(gear);
  foe(12,10);foe(14,10);Object.assign(f.initial[572].fx,fx);
  assert.deepEqual(shoot(7)[0].flight.path,[{x:10,y:10},{x:expected,y:10}]);
}
{
  const {foe,f,shoot}=arena();
  foe(12,10);f.initial[572].fx.invisible=8;
  assert.equal(shoot(1)[0].to.x,12);
}
{
  const {foe,r,shoot}=arena();
  foe(12,10,38);r.hp=1;
  const [hit]=shoot(1);
  assert(hit.fainted&&hit.to.leader);
  assert.equal(r.hp,0);
}
{
  const {foe,f,r,shoot}=arena();
  foe(12,11,38);
  f.shop={carpet:[572]};f.traps[629]=1;f.loot[684]=55;
  shoot(7);
  assert.equal(r.drops[627],7);
  assert.equal(f.loot[684],55);
  assert.equal(f.traps[629],1);
}
{
  const {f}=arena();
  const actor=(name,x,y,side)=>Object.assign(C.unit(name,30),{x,y,side,skills:[],pp:{}});
  const u=actor("Squirtle",10,10,0),a=actor("Pidgey",11,10,1),b=actor("Sunkern",10,11,1);
  const pick=rng=>A.decide(f,[u,a,b],u,rng).target;
  u.skills=[9];
  assert.equal(pick(rolls()),a);
  a.fx.invisible=8;
  assert.equal(pick(rolls()),b);
  u.fx.eyedrops=127;
  assert.equal(pick(rolls()),a);
  u.skills=[10];u.facing=2;a.hp=b.hp=20;
  const rng=rolls();
  assert.equal(pick(rng),a);
  assert.deepEqual(rng.caps,[100,448]);
  u.facing=2;
  assert.equal(pick(rolls(n=>n-1)),b);
}
console.log("Projectile rolls, paths and targeting passed");
