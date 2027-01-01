"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,A=RescueActions,F=RescueFriends,M=RescueMoves,AI=RescueAI;
// tools/trace-rescue-actions.py runs 0805DFCC and reads 080F6860 and 08109D30.
const buttons=["right","left","up","down"];
for(const [mask,expected] of [-1,2,6,-1,4,3,5,-1,0,1,7,-1,-1,-1,-1,-1].entries()){
  const keys=new Set(buttons.filter((_,i)=>mask&(1<<i)));
  assert.equal(A.direction(keys),expected);
  assert.equal(A.direction(keys,true),expected&1?expected:-1);
}
assert.deepEqual(A.switchZones,[19,20,23,26,27,28,29,31,32,33,34,35,36,37,38,41,58,60]);
const actors=[0,1,2,3,4].map(i=>({i,fx:{speed:i-1}}));
for(let turn=0;turn<6;turn++){
  const expected=[[4],[2,3,4],[3,4],turn%2?[0,1,2,3,4]:[1,2,3,4]];
  const actual=AI.schedule(actors,turn);
  expected.forEach((who,phase)=>assert.deepEqual(actual.filter(v=>v.slot===4-phase).map(v=>v.actor.i),who,
    "B24E mismatch on turn "+turn+" phase "+phase));
}
function start(zone=19){
  const s=R.load({hero:"Pikachu",leader:"Pikachu",partner:"Squirtle",cleared:[17],story:["Team formation"],
    team:["Squirtle"],moves:{Pikachu:["Ice Beam","Quick Attack"]},levels:{Pikachu:50,Squirtle:15}});
  R.begin(s,zone);
  const r=s.run;
  r.seed=45;r.rng=12;
  const p=R.install(r,s);
  return {s,r,p,f:R.floor};
}
{
  const {s,r,p}=start(0);
  assert(!A.candidates(s).length);
  const before=structuredClone(r);
  assert(A.act(s,p,"setMove").error);
  assert.deepEqual(before,r);
  const collision=WORLD_MAPS[R.woods].collision;
  const q={x:8,y:8},k=8*56+8;
  collision[k+57]=collision[k+56]=collision[k+1]=0;
  delete R.floor.levels[k+57];
  assert.deepEqual(A.step(s,q,1),{map:R.woods,x:9,y:9});
  r.fx={status:"Sleep",sleep:2};
  assert(!A.step(s,q,1));
  r.fx=before.fx;
  R.floor.levels[k+1]=1;
  R.floor.levels[k+56]=1;
  assert.equal(A.orient(s,{...q,facing:"right"}),0);
  assert.equal(A.orient(s,{...q,facing:"down"}),2);
  delete R.floor.levels[k+1];delete R.floor.levels[k+56];
  collision[k+1]=1;
  assert(!A.step(s,q,1));
  collision[k+1]=0;R.floor.levels[k+57]=1;
  assert(!A.step(s,q,1));
  assert.deepEqual(before,r);
}
{
  const {s,r,p}=start();
  r.hp=23;r.allyHP={Squirtle:14};r.aim=3;
  assert(A.set(s,"Ice Beam"));
  r.allyFx={Squirtle:{status:"Sleep"}};
  assert(!A.candidates(s).length);
  r.allyFx.Squirtle.status="Poisoned";
  const dest=A.change(s,p,"Squirtle");
  assert.equal(r.fx.status,"Poisoned");
  assert(dest);
  assert.equal(F.leader(s),"Squirtle");
  assert.equal(r.hp,14);assert.equal(r.allyHP.Pikachu,23);
  assert.equal(r.board.allies[0].k,p.y*56+p.x);
  const t=R.load(JSON.parse(JSON.stringify(s)));
  R.install(t.run,t);
  assert.equal(t.run.aim,3);
  assert.equal(t.run.setMoves.Pikachu,"Ice Beam");
  assert.deepEqual(A.change(t,dest,"Pikachu"),p);
  assert.equal(t.run.hp,23);
}
{
  const {s}=start(0);
  assert(A.set(s,"Quick Attack"));
  R.endRun(s);
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  R.begin(saved,1,45);
  assert.equal(saved.run.setMoves.Pikachu,"Quick Attack");
  R.endRun(saved);
  R.begin(saved,26,45);
  assert(saved.run.temporary);
  assert(A.set(saved,A.options(saved)[0]));
  assert.equal(saved.setMoves.Pikachu,"Quick Attack");
  R.endRun(saved);
  R.begin(saved,0,45);
  assert.equal(saved.run.setMoves.Pikachu,"Quick Attack");
  assert(A.set(saved,null));
  R.endRun(saved);
  R.begin(saved,1,45);
  assert(!saved.run.setMoves?.Pikachu);
}
function arena(distance){
  const state=start(),{s,r,f}=state;
  s.team=[];
  state.p={map:R.woods,x:10,y:10,facing:"right"};
  const k=570+distance;
  f.start=570;f.spawns=[k];f.tiles.fill(1);f.objects={[k]:"Rattata"};f.levels={[k]:1};
  f.initial={};f.traps={};delete f.shop;delete f.house;
  return state;
}
{
  const {s,r,p,f}=arena(4);
  assert(A.set(s,"Ice Beam"));
  const pp=M.pp(s,"Pikachu","Ice Beam");
  const report=A.act(s,p,"setMove");
  assert.equal(M.pp(s,"Pikachu","Ice Beam"),pp-1);
  const hit=report.animations[0];
  assert.deepEqual([hit.from.name,hit.to.name,hit.move,hit.fainted],["Pikachu","Rattata","Ice Beam",true]);
  assert.equal(report.defeated[0].dx,4);
  assert(report.xp>0);assert.equal(f.objects[574],undefined);
  assert.deepEqual(r.taken,[574]);assert.equal(r.windActions,1);
}
{
  const {s,r,p,f}=arena(4);
  f.tiles[572]=0;
  const report=A.act(s,p,"move","Ice Beam");
  assert(report.notes.includes("No target in range."));
  assert.equal(r.board.foes.length,1);
  assert.equal(r.turns,1);
  r.fx.speed=1;
  A.act(s,p,"wait");
  assert.equal(r.turns,1);assert.equal(r.windActions,2);
  r.windActions=R.rules(r.zone).turns-1;
  assert(A.act(s,p,"wait").timeout);
}
{
  const {s,p}=arena(1);
  assert(A.act(s,p,"attack").defeated.length);
}
{
  const {s,r,p}=arena(2);
  s.item7=1;
  A.act(s,p,"throw",7);
  assert.equal(s.item7,0);
  assert.equal(r.windActions,1);
}
{
  const {s,r,p}=start();
  r.aim=0;r.board={allies:[{name:"Squirtle",k:(p.y+1)*56+p.x}],foes:[]};
  assert.equal(A.act(s,p,"attack").talk,"Squirtle");
  assert.equal(r.turns,0);
}
// Neutral Tackle kills the only foe. Check the native hit endpoint before
// the leader's unconditional end-of-turn ability roll, then the final state.
for(const [seed,end] of [[1,1134826466],[43,487378260],[98765,1722166686],[123456789,2759103110]]){
  const {s,r,p}=arena(1);
  s.moves.Pikachu=["Tackle"];r.rng=seed;r.trace=[];
  const report=A.act(s,p,"move","Tackle");
  assert.equal(report.defeated?.length,1);
  assert.deepEqual(r.trace.map(([cap])=>cap),[100,100,100,16384,100,100]);
  assert.equal(r.trace[5][1],end,"Tackle RNG diverged at seed "+seed);
  assert.equal(r.rng,(Math.imul(end,0x5d588b65)+1)>>>0);
}
(async()=>{
  global.Image=class {};
  require("../ui/rescue");
  const {s,r,p}=arena(6);
  s.berries=1;r.hp-=10;
  const player={location:p,realms:{rescue:s}};
  const actions={choose:async()=>1,confirm:async()=>false,say:async()=>{}};
  await RescueScreen.event(player,"bag",actions);
  assert.equal(r.turns,0);
  actions.confirm=async()=>true;
  await RescueScreen.event(player,"bag",actions);
  assert.equal(s.berries,0);
  assert.equal(r.windActions,1);
  console.log("B24E inputs, phases, leader changes, items, targeting and seeded attacks passed.");
})();

// B24E 0806A664 charges the leader for crossing wall tiles. The
// Mobile Scarf also lets attacks reach foes on the other side.
{
  const {s,r,p,f}=arena(4);
  f.tiles[572]=0;
  RescueItems.receive(s,9);
  assert(RescueBag.give(s,"Pikachu",9));
  R.updateTerrain(s);
  const report=A.act(s,p,"move","Ice Beam");
  assert.equal(report.animations[0].to.name,"Rattata");
  assert.equal(r.belly,100);
  let at=p;
  for(const expected of [100,95,95]){
    const next=A.step(s,at,2);
    assert(next);
    AI.walk(s,f,next,at);
    assert.equal(r.belly,expected);
    at=next;
  }
  assert.equal(f.tiles[572],0);
  r.belly=3;
  AI.walk(s,f,A.step(s,at,6),at);
  assert.equal(r.belly,0);
}
{
  const {s,r,p,f}=arena(3),k=570;
  s.bag=[];s.berries=0;s.reviverSeeds=0;s.escapeOrbs=0;
  RescueItems.receive(s,7);RescueItems.receive(s,7);
  f.loot={};f.sticky=[];
  const row=RescueBag.slots(s).find(v=>v[0]===7);
  assert(RescueFloor.exchange(s,f,k,row));
  assert.equal(r.dropQty[k],2);
  while(RescueBag.count(s)<20)RescueItems.receive(s,82);
  assert(!RescueFloor.exchange(s,f,k));
  const apple=RescueBag.slots(s).find(v=>v[0]===82);
  assert(RescueFloor.exchange(s,f,k,apple));
  assert.equal(f.loot[k],82);
  assert.equal(RescueBag.amount(s,7),2);
  assert.equal(RescueBag.count(s),20);
  r.setItem=7;
  A.act(s,p,"setItem");
  assert.equal(RescueBag.amount(s,7),1);
  A.act(s,p,"setItem");
  assert(!r.setItem);
  assert(A.act(s,p,"setItem").error);
}
{
  const {s,r,p,f}=arena(3);
  RescueItems.receive(s,69);
  A.act(s,p,"throw",69);
  assert.equal(RescueBag.amount(s,69),0);
  assert.equal(r.windActions,1);
  assert.equal(f.loot[571],undefined);
}
for(const boss of [false,true]){
  const {s,r,p,f}=arena(3);
  f.guards=boss?[["Groudon",30]]:[];
  f.levels[573]=50;
  f.loot={};f.sticky=[];
  assert(RescueFloor.drop(r,f,570,72));
  const hit=A.act(s,p,"throw",72,{ground:true}).animations[0];
  assert.equal(hit.before-hit.hp,boss?15:20);
  assert.equal(f.loot[570],undefined);
  assert.equal(r.belly,100);
}
{
  const {s,r,p,f}=arena(2);
  const n=F.leader(s);
  RescueItems.receive(s,7);RescueItems.receive(s,7);
  assert(RescueBag.give(s,n,7,RescueBag.slots(s).find(v=>v[0]===7),true));
  r.stickyHeld=[n];
  assert(A.act(s,p,"throw",7,{owner:n}).error);
  assert.equal(RescueBag.heldQty(s,n),2);
  delete r.stickyHeld;
  A.act(s,p,"throw",7,{owner:n});
  assert.equal(RescueBag.heldQty(s,n),1);
  A.act(s,p,"throw",7,{owner:n});
  assert.equal(RescueBag.held(s,n),0);
}
{
  const {s,r,f}=start(0),k=f.start;
  const floor=RescueFloor;
  for(let i=0;i<3;i++)RescueItems.receive(s,1);
  const row=RescueBag.slots(s).find(v=>v[0]===1);
  assert(floor.exchange(s,f,k,row));
  RescueItems.receive(s,7);r.setItem=7;
  const loaded=R.load(JSON.parse(JSON.stringify(s)));
  R.install(loaded.run,loaded);
  assert.equal(loaded.run.setItem,7);
  assert.equal(R.floor.loot[k],1);
  assert.equal(loaded.run.dropQty[k],3);
  assert(floor.exchange(loaded,R.floor,k));
  assert.equal(RescueBag.amount(loaded,1),3);
  assert.equal(loaded.run.drops[k],undefined);
  assert.equal(floor.ground({},k),false);
}
// B24E damage messages use the affected actor, without announcing a move.
{
  const {s,r,p,f}=start(0);
  s.nicknames={Pikachu:"Spark"};
  r.fx={wrapped:3,curse:5,seeded:3};
  const hp=r.hp;
  const report=AI.action(s,f,p,[0,1],"wait");
  const hits=report.animations.filter(h=>h.passive&&h.to.leader);
  assert.equal(hits.length,3);
  assert.equal(hits[0].before,hp);
  assert.equal(hits[2].hp,r.hp);
  assert.equal(hits[0].damageText,"Spark was wrapped for 6 damage!");
  assert.match(hits[1].damageText,/Spark was cursed for \d+ damage!/);
  assert.equal(hits[2].damageText,"Spark took 10 damage from Leech Seed!");
  for(const hit of hits)assert.equal(report.notes[hit.noteIndex],hit.damageText);
}
for(const [status,reason] of [["Poisoned","Pikachu took 4 damage from poison!"],["Burned","Pikachu's burn inflicted 5 damage!"]]){
  const {s,r,p,f}=start(0);
  r.fx={status};
  const report=AI.action(s,f,p,[0,1],"wait");
  assert(report.notes.includes(reason),report.notes.join());
}
{
  const {s,r,p,f}=start(0);
  r.hp=1;r.fx={status:"Poisoned"};s.reviverSeeds=1;
  const report=AI.action(s,f,p,[0,1],"wait");
  const hit=report.animations.find(h=>h.passive&&h.to.leader);
  assert(!hit.fainted&&hit.hp===r.hp&&r.hp>1);
  assert.equal(s.reviverSeeds,0);
  assert(report.notes.includes("Pikachu was revived!"));
}
{
  const {s,r,p,f}=start(0);
  Object.assign(r,{weather:"hail",weatherOverride:"hail",weatherClock:0,weatherTurns:10});
  const report=AI.action(s,f,p,[0,1],"wait");
  for(const name of ["Pikachu","Squirtle"]){
    const hit=report.animations.find(h=>h.passive&&h.to.name===name);
    assert.equal(hit.damageText,"The bad weather inflicted 5 damage on "+name+"!");
    assert.equal(hit.before-hit.hp,5);
  }
}
{
  const {s,r,p,f}=start(0);
  r.hp=1;r.fx={status:"Poisoned"};s.reviverSeeds=0;
  const report=AI.action(s,f,p,[0,1],"wait");
  const hit=report.animations.find(h=>h.passive&&h.to.leader);
  assert(hit.fainted&&hit.hp===0&&r.hp===0);
  assert.deepEqual(report.notes.slice(hit.noteIndex,hit.noteIndex+2),
    ["Pikachu took 1 damage from poison!","Pikachu was defeated!"]);
}
