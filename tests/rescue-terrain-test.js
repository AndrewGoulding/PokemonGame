"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,F=RescueFloor,A=RescueAI,E=RescueEffects;
function setup(zone=0){
  const s=R.load({hero:"Pikachu",partner:"Squirtle",team:[],story:["friends","Team formation"],
    cleared:[0,1,17,20],levels:{Pikachu:90}});
  const location=R.begin(s,zone,1);
  return {s,r:s.run,p:{location,realms:{rescue:s}},f:R.floor};
}
{
  const {s,r,p,f}=setup();
  r.taken=f.spawns.slice();
  for(const k of f.spawns){delete f.objects[k];delete f.levels[k];}
  r.board={foes:[],allies:[]};r.wildClock=34;r.turns=34;r.rng=1;
  RescueActions.act(s,p.location,"wait");
  assert.equal(r.wildClock,35);assert.equal(r.board.foes.length,0);
  const saved=JSON.stringify(s);
  RescueActions.act(s,p.location,"wait");
  assert.equal(r.wildClock,0);assert.equal(r.board.foes.length,1);
  const foe=r.board.foes[0];
  assert(RescueSpawns.tables[f.params.pokemon_spawn_idx].some(([id,l,w])=>
    w&&RescueData.species[id][0]===foe.name&&l===foe.level));
  const copy=R.load(JSON.parse(saved));
  R.install(copy.run,copy);
  RescueActions.act(copy,p.location,"wait");
  assert.deepEqual(copy.run.board,r.board);
  assert.equal(copy.run.rng,r.rng);
  F.reinforce(copy,R.floor,p.location);
  assert.equal(copy.run.wildClock,0);
}
for(const cap of [4,10]){
  const {s,r,p,f}=setup();
  r.turns=36;r.wildClock=35;
  f.house=cap===4?{tiles:[]}:null;
  r.board={foes:Array.from({length:cap},()=>({name:"Rattata"})),allies:[]};
  const rng=r.rng;
  F.reinforce(s,f,p.location);
  assert.equal(r.wildClock,0);assert.equal(r.rng,rng);
  r.turns++;f.params={...f.params,initial_enemy_density:0};
  F.reinforce(s,f,p.location);
  assert.equal(r.wildClock,0);
}
for(const depth of [15,35,55,75]){
  const {s,r}=setup(20);
  r.depth=depth-1;
  const location=R.advance(s);
  assert(r.ambush&&r.board.foes.length&&r.board.foes.length<=16);
  assert.equal(r.turns,0);
  const copy=R.load(JSON.parse(JSON.stringify(s)));
  R.install(copy.run,copy);
  assert.equal(F.ambush({location,realms:{rescue:copy}},R.floor,R.floor.start),0);
  assert.equal(copy.run.board.foes.length,r.board.foes.length);
  assert.equal(copy.run.rng,r.rng);
}
{
  const {s,r,p,f}=setup(21);
  assert(R.mirageActive(r,f));
  r.turns=36;r.wildClock=35;r.board={foes:[],allies:[]};
  f.objects={};
  F.reinforce(s,f,p.location);
  assert.equal(r.wildClock,35);
}
for(const id of [14,15]){
  const {s,r,p,f}=setup();
  Object.assign(p.location,{x:10,y:10});
  Object.assign(f,{objects:{},levels:{},spawns:[],loot:{572:82,573:82},unbreakable:new Set([569])});
  f.tiles.fill(1);f.rooms.fill(1);f.tiles[569]=f.tiles[514]=0;
  r.hp=81;
  const ctx=A.scene(s,f,p.location);
  const fire={...RescueCombat.unit("Charmander",90),hp:100,side:1,x:11,y:10};
  const damp={...fire,x:30,abilities:["Damp"]};
  ctx.list.push(fire,damp);
  const blast=()=>F.trap(p,f,570,id,()=>0,ctx);
  assert.match(blast().message,/Damp/);
  damp.hp=0;E.cast(r,"rain");
  assert.match(blast().message,/Rain/);
  assert.equal(r.hp,81);assert.equal(f.tiles[514],0);assert.equal(f.loot[572],82);
  delete r.weather;
  blast();
  assert.equal(r.hp,41);assert.equal(fire.hp,id===14?80:60);
  assert.equal(f.tiles[569],0);assert.equal(f.tiles[514],2);
  assert.equal(f.loot[572],id===14?82:undefined);assert.equal(f.loot[573],82);
}
{
  const r={},u={types:[],fx:{},hp:1};
  for(const [abilities,expected] of [[["Drizzle"],"rain"],[["Drizzle","Sand Stream"],"sand"],
    [["Drizzle","Sand Stream","Drought"],"sun"],[["Air Lock","Drought"],undefined]]){
    E.refresh(r,[{...u,abilities}]);assert.equal(r.weather,expected);
  }
  E.cast(r,"rain");
  E.refresh(r,[{...u,abilities:["Cloud Nine"]}]);assert.equal(r.weather,undefined);
  E.refresh(r,[{...u,abilities:["Drought"]}]);assert.equal(r.weather,"rain");
}
{
  const {s,p,r,f}=setup();
  const wall=f.tiles.findIndex((t,k)=>!t&&k>112&&k<1680&&k%56>2&&k%56<53&&
    !f.unbreakable.has(k)&&f.tiles[k+1]===1&&!f.objects[k+1]);
  assert(wall>0);
  p.location.x=wall%56+1;p.location.y=Math.floor(wall/56);
  r.drops={[wall+1]:82};f.loot[wall+1]=82;
  F.trap(p,f,wall+1,14,()=>0);
  const copy=R.load(JSON.parse(JSON.stringify(s)));
  R.install(copy.run,copy);
  assert.equal(R.floor.tiles[wall],2);
  assert.equal(R.floor.loot[wall+1],undefined);
}
{
  const {s,p,r,f}=setup();
  Object.assign(p.location,{x:10,y:10});
  Object.assign(f,{spawns:[],objects:{},levels:{},loot:{570:82,571:82,572:82},traps:{570:19},goal:700});
  f.tiles.fill(1);f.rooms.fill(1);f.rooms[572]=2;
  F.trap(p,f,570,19,()=>0);
  assert.equal(r.board.foes.length,1);assert.equal(r.board.foes[0].k,571);
  assert.deepEqual(f.loot,{572:82});assert.equal(f.traps[570],undefined);
  f.guards=[["Zapdos",25]];
  assert(!F.trap(p,f,570,6,()=>0).pit);
  f.guards=[];
  const hp=r.hp;
  assert(F.trap(p,f,570,6,()=>0).pit);assert.equal(r.hp,hp-5);
}
console.log("Wild spawn replay and caps, entry ambushes, mirages, explosion terrain and weather passed.");
