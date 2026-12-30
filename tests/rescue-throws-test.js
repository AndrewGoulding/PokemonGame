"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,F=RescueFriends,I=RescueItems,B=RescueBag,Q=RescueIQ,A=RescueAI,C=RescueCombat;
const n="Squirtle",lead="Pikachu";
function arena(){
  const s=R.load({hero:lead,partner:n,cleared:[0,1,2],story:["awake","friends"],
    levels:{Pikachu:50,Squirtle:50},team:[n],iq:{Squirtle:999},bag:[],berries:0});
  const p=R.begin(s,0,351),r=s.run,f=R.floor;
  r.taken=f.spawns.slice();r.tactics={[n]:9};
  assert.equal(Rescue.arrival[0].k,f.start+56);
  const act=(command,id,random=()=>0)=>A.action(s,f,p,[0,1],command,id,random);
  function toss(id,random){
    I.receive(s,id);
    return act("throw",id,random);
  }
  function give(id,who=n){
    I.receive(s,id);
    assert(B.give(s,who,id,undefined,true));
  }
  return {s,p,r,f,give,toss,act};
}
{
  const {s,r,toss}=arena();
  s.iq[n]=63;
  toss(88);
  assert.equal(B.held(s,n),88);assert.equal(Q.points(s,n),63);
  assert(toss(88).notes.some(v=>v.includes("Self-Curer")));
  assert.equal(Q.points(s,n),70);
  assert(Q.toggle(s,n,18));
  toss(64);assert(!r.allyFx[n].hungry);
  Q.toggle(s,n,18);
  toss(64);assert(r.allyFx[n].hungry);
  toss(82);assert(!r.allyFx[n].hungry);
  for(const id of [78,79,80,81,62,56])toss(id);
  const bonuses={atk:3,spAtk:3,def:3,spDef:3,hp:5};
  assert.deepEqual(s.gummiStats[n],bonuses);
  toss(74);assert.equal(F.level(s,n),51);toss(60);assert.equal(F.level(s,n),50);
  const move=RescueMoves.known(s,n)[0];
  s.movePP={[n]:{[move]:0}};
  toss(77);assert(RescueMoves.pp(s,n,move)>0);
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(saved.gummiStats[n],bonuses);
  assert.equal(B.held(saved,n),88);
}
{
  const {s,toss,give}=arena();
  Q.toggle(s,n,2);s.iq[n]=1;
  toss(88);assert.equal(Q.points(s,n),8);assert(!B.held(s,n));
  Q.toggle(s,n,2);
  give(42,lead);s.iq[n]=63;
  toss(88,()=>0.999);assert.equal(Q.points(s,n),70);assert(!B.held(s,n));
  give(37);toss(78);assert(!s.gummiStats?.[n]);
}
{
  const {s,toss,act,r,give}=arena();
  toss(1);assert.equal(B.held(s,n),1);
  give(78);Q.toggle(s,n,22);
  act("wait");assert.equal(B.held(s,n),78);assert(!s.gummiStats?.[n]);
  Q.toggle(s,n,22);act("wait");assert(!B.held(s,n));assert.equal(s.gummiStats[n].atk,3);
  Q.toggle(s,n,17);toss(69);assert(!C.afflicted(r.allyFx[n],"Sleep"));
  Q.toggle(s,n,18);assert(!Q.has(s,n,17));
  toss(69);assert(C.afflicted(r.allyFx[n],"Sleep"));
}
{
  const {s,r,f,give,act}=arena();
  give(7);
  const k=f.start+112;
  f.tiles[k]=1;f.spawns=[k];f.objects[k]="Rattata";f.levels[k]=40;
  r.taken=[];f.initial={};f.rooms[k]=f.rooms[f.start];
  const report=act("wait");
  assert(!B.held(s,n));
  assert(report.animations.some(v=>v.from.name===n&&v.move==="Throw"&&v.before-v.hp===20));
}
{
  const {s,r,p,f,toss}=arena();
  s.team=[];
  const k=f.start+56;
  f.spawns=[k];f.objects[k]="Rattata";f.levels[k]=40;
  r.taken=[];f.initial={};
  f.initial[k]={k,fx:{bound:10}};
  toss(78);
  assert.equal(r.board.foes[0].fx.boosts.atk,3);
  toss(60);assert.equal(r.board.foes[0].fx.itemLevel,39);
  const target=A.scene(s,f,p).list.find(u=>u.side);
  assert.equal(target.atk,RescueProgress.stats("Rattata",39).atk+3);
  assert.equal(target.level,39);
}
{
  const {s,f,p,give}=arena();
  give(1);
  const {list}=A.scene(s,f,p),[leader,ally]=list;
  const foe=C.unit("Rattata",20);
  Object.assign(foe,{x:p.x,y:p.y-1,side:1});
  f.tiles[f.start-56]=1;f.rooms[f.start-56]=f.rooms[f.start+56]=1;
  list.push(foe);
  // The leader blocks Squirtle's shot. Without Course Checker it hits Pikachu.
  assert.notEqual(A.decide(f,list,ally,()=>0).kind,"held");
  ally.skills=ally.skills.filter(i=>i!==3);
  assert.deepEqual(A.decide(f,list,ally,()=>0),{kind:"held",target:leader});
}
{
  const {s,r,toss,give}=arena();
  give(15,lead);s.iq[n]=1;
  toss(88);assert.equal(Q.points(s,n),8);assert(!B.held(s,n));
  give(40,lead);toss(78);assert(!s.gummiStats?.[n]);
  assert.equal(r.windActions,2);
}
// Compare the whole reflected action, including the next roll after reloading.
// The partner deflects first. Only the leader can catch the returning Stick.
for(const catchEnabled of [false,true]){
  const {s,p,give}=arena();
  give(38);
  if(!catchEnabled)Q.toggle(s,lead,2);
  I.receive(s,1);
  s.run.rng=2;
  const saved=JSON.stringify(s);
  function play(team){
    const r=team.run;
    r.trace=[];
    const report=A.action(team,R.floor,p,[0,1],"throw",1);
    const path=report.animations[0].flight.path;
    assert.deepEqual(path,[{x:p.x,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y}]);
    assert.equal(B.held(team,n),38);
    assert.equal(B.held(team,lead),catchEnabled?1:0);
    assert.equal(r.turns,1);
    return JSON.parse(JSON.stringify({report,hp:r.hp,board:r.board,bag:team.bag,held:team.held,
      trace:r.trace,turns:r.turns,belly:r.belly,hunger:r.hunger,next:RescueRng.word(r)}));
  }
  const expected=play(s),loaded=R.load(JSON.parse(saved));
  R.install(loaded.run,loaded);
  assert.deepEqual(play(loaded),expected);
}
console.log("Thrown consumables, catches, IQ checks, ally actions and wild boosts passed.");
