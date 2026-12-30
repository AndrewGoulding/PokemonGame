"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,C=RescueCombat,A=RescueAI,F=RescueFriends,roll=()=>0.2;
for(const name of ["Ninjask","Yanma"]){
  const u=C.unit(name,30),ticks=n=>{while(n--)C.tick(u,{},roll);};
  ticks(249);
  assert.equal(u.fx.speed,undefined);
  u.fx=C.restore(JSON.parse(JSON.stringify(u.fx)));
  ticks(1);
  assert.equal(u.fx.speed,1);
  assert.equal(u.fx.speedBoostFrames,0);
  assert(C.statusText(u.fx));
  C.change(u,"speed",-1);
  u.fx=C.restore(u.fx);
  ticks(6);
  assert.equal(u.fx.speed,1);
  ticks(244);
  assert.equal(u.fx.speed,2);
  ticks(500);
  assert.equal(u.fx.speed,3);
  assert.equal(A.schedule([u],0).length,4);
  const capped=C.unit(name,30,undefined,{speed:3,speedTurns:2,speedBoostFrames:249});
  C.tick(capped,{},roll);C.tick(capped,{},roll);
  assert.equal(capped.fx.speed,undefined);
  assert.equal(capped.fx.speedBoost,undefined);
}
{
  const f=A.layout({tiles:Array(81).fill(1),objects:{},levels:{},start:40},9,9,[Array.from({length:81},(_,i)=>i)]);
  const foe={...C.unit("Abra",20),x:4,y:4,side:1,skills:[]};
  const rat={...C.unit("Rattata",20),x:4,y:5,side:0,skills:[],pp:{},tactic:9};
  const list=[rat,foe],act=()=>A.decide(f,list,rat,roll);
  for(const max of [20,21]){
    rat.max=max;
    for(const hp of [11,10,9,15]){
      rat.hp=hp;
      const r={};
      A.store({s:{run:r},f,list});
      assert.equal(!!r.board.allies[0].runAway,hp<=10);
      assert.equal(act().kind==="step",hp<10);
    }
  }
  rat.hp=8;rat.fx.bound=3;
  assert.equal(act().kind,"wait");
  delete rat.fx.bound;
  rat.leader=true;
  assert.notEqual(act().kind,"step");
  rat.leader=false;rat.hp=16;
  C.inflict(rat,"Terrified");
  assert.equal(act().kind,"step");
}
function arena(){
  const s=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"],
    levels:{Pikachu:30},moves:{Pikachu:["Thundershock","Thunder Wave","Quick Attack"]}});
  R.begin(s,0,351);
  s.team=[];s.run.allyHP={Squirtle:0};
  const f=R.floor,r=s.run,p={map:R.woods,x:10,y:10,facing:"right"};
  Object.assign(f,{start:570,spawns:[],objects:{},levels:{},traps:{},loot:{},initial:{}});
  f.tiles.fill(1);f.rooms.fill(1);delete f.house;delete f.shop;
  function add(k,name,fx={}){
    f.spawns.push(k);f.objects[k]=name;f.levels[k]=50;
    f.initial[k]={k,fx:{bound:10,...fx}};
  }
  function fire(move="Thundershock"){
    r.fx.sure=1;
    return A.action(s,f,p,[1,0],"move",move,roll);
  }
  return {add,fire,r};
}
for(const move of ["Thundershock","Thunder Wave"]){
  const {add,fire,r}=arena();
  add(571,"Abra",{held:44});add(575,"Electrike");add(590,"Rhyhorn",{coat:2});
  const result=fire(move),hit=result.animations[0];
  assert.equal(hit.to.name,"Rhyhorn");
  assert.equal(hit.hp,hit.before);
  assert(result.notes.includes("A Lightningrod took the move!"));
  assert(!r.board.foes.some(v=>v.fx.status));
  r.taken.push(590);
  assert.equal(fire(move).animations[0].to.name,"Electrike");
}
{
  // A friendly holder suppresses Pass Scarf, but cannot absorb its own team's move.
  const {add,fire,r}=arena();
  r.fx.abilities=["Lightningrod"];
  add(571,"Abra",{held:44});
  const result=fire();
  assert.equal(result.animations[0].to.name,"Abra");
  assert(!result.notes.some(text=>/Lightningrod|Pass Scarf/.test(text)));
}
for(const [first,last,expected] of [["Fly",null,"Abra"],[null,"Dig","Abra"],[null,null,"Electrike"]]){
  const {add,fire}=arena();
  add(571,"Abra",{charging:first});add(575,"Electrike",{charging:last});
  assert.equal(fire().animations[0].to.name,expected);
}
{
  const {add,fire}=arena();
  add(571,"Electrike");
  assert.equal(fire().animations[0].label,"Miss");
  assert.notEqual(fire("Quick Attack").animations[0].label,"Miss");
}
for(let zone=75;zone<=95;zone++){
  const s=R.load({hero:"Pikachu",partner:"Squirtle",story:["friends"],money:900,berries:20,bag:[]});
  // Simulate an overfilled legacy save after normal inventory validation.
  s.berries=21;
  assert.equal(R.begin(s,zone,351),undefined);
  s.berries=20;s.team=["Squirtle","Bulbasaur","Charmander"];
  assert.equal(R.itemCount(s),20);
  const p=R.begin(s,zone,351),r=s.run;
  assert(p&&r.mazeLayout);
  assert.equal(r.partyLimit,3);
  assert.deepEqual(F.party(s),["Pikachu","Squirtle","Bulbasaur"]);
  assert(!F.eligible(s,"Rattata",{attacker:"Pikachu",dx:1,dy:0}));
  assert.equal(R.floorRules(r).orbs,true);
  r.taken=R.floor.spawns.slice();
  for(const left of [249,149,49,0]){
    r.windActions=999-left;
    const report=RescueActions.act(s,p,"wait");
    if(left)assert.equal(report.wind,left,"warning "+zone+" HP "+r.hp);
    else assert(report.timeout);
  }
  r.depth=3;R.install(r,s);
  assert.equal(R.floorRules(r).orbs,false,"boss room "+zone);
  assert.equal(R.floorRules(r).warpSeeds,false);
  const boss={attacker:"Pikachu",dx:1,dy:0,boss:true},name=R.floor.guards[0][0];
  RescueStory.give(s,F.home(name).name);
  assert(!F.eligible(s,name,boss));
  s.story.push("Team formation");s.cleared.push(17);
  assert.equal(F.eligible(s,name,boss),zone>=92,"team boss "+zone);
  assert(!F.eligible(s,name,{...boss,dx:2}));
  assert(!F.eligible(s,name,{...boss,boss:false}));
  assert(!F.eligible(s,name,{...boss,attacker:"Squirtle"}));
  const bag=structuredClone(s.bag);
  assert.deepEqual(R.fail(s),{money:0,lost:[],equipment:[]});
  assert.equal(s.money,900);assert.deepEqual(s.bag,bag);
}
{
  const s=R.load({hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:90},
    story:["friends","Team formation"],cleared:[17]});
  RescueStory.give(s,F.home("Nuzleaf").name);
  R.begin(s,92,351);
  s.run.depth=3;R.install(s.run,s);
  const hit={attacker:"Pikachu",dx:1,dy:0,boss:true};
  assert(F.offer(s,"Nuzleaf",hit,49));
  assert(!F.offer(s,"Nuzleaf",hit,50));
  assert(F.accept(s,"Nuzleaf",10));
  R.advance(s);
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  assert(saved.recruits.includes("Nuzleaf"));
  assert(RescueRecords.dojo(saved));
  assert.equal(RescueRecords.dojo(saved),null);
}
console.log("Speed Boost, Run Away, Lightningrod and 21 Dojo courses passed.");
