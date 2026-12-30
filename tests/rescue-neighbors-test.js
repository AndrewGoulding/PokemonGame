"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const S=RescueStory,R=Rescue;
const route=[0,1,2,3,4,5,7,8,9,11,13,42,15,17];
const team=(id,...story)=>R.load({hero:"Pikachu",partner:"Squirtle",cleared:route.slice(0,route.indexOf(id)+1),story});
function check(s){
  for(const map of [R.pond,R.office]){
    const m=WORLD_MAPS[map],seen=new Set();
    const reached=new Set([map===R.office?20*m.width+8:32*m.width+14]);
    for(const k of reached)for(const d of [-1,1,m.width,-m.width])
      if(m.collision[k+d]===0)reached.add(k+d);
    for(const {name,action,x,y} of R.residents(s,map)){
      const tile=y*m.width+x;
      assert(!seen.has(tile)&&m.collision[tile]===1,name+" at "+tile);
      seen.add(tile);
      assert([-1,1,m.width,-m.width].some(d=>reached.has(tile+d)),name+" unreachable");
      if(action.startsWith("neighbor:"))assert(S.scene(s,action.slice(9)).length,action);
    }
  }
}
for(const id of route)check(team(id));
for(const [id,flag,key] of [[3,"friends","seaside16"],[13,"","seaside19"],
  [13,"Punish bad Mankey","seaside20"],[42,"base","seaside21"],[42,"Rescue party","seaside22"],
  [42,"Underground","local4-23-0"],[15,"faced 18","local4-26-0"],[17,"Luminous Cave","seaside1"]]){
  const s=team(id,flag);
  check(s);
  assert(S.officeTalk(s).includes(key),key);
  S.heard(s,key);
  if(key==="seaside22")assert.deepEqual(S.officeTalk(R.load(s)),["waitingDiglett"]);
  if(key==="seaside1")assert.deepEqual(S.officeTalk(R.load(s)).slice(0,2),["local4-1-9","local4-1-10"]);
}
assert.deepEqual(S.officeTalk(team(5)),["swim","jobTip"]);
assert.deepEqual(S.officeTalk(team(7)),["swim"]);
assert.equal(S.pondTalk(team(42),"Whiscash"),"afterQuake");
assert.deepEqual(S.pondLocals(team(3)),["local3-14-1","local3-14-2"]);
assert(!S.scene(team(17),"evolveAdvice").some(t=>t.includes("I suspect")));
{
  const s=team(17,"Luminous Cave","Team formation","Sky Blue Plains","Dugtrio returned");
  s.cleared.push(28);
  assert(!S.at(s,"pondVisitor").length);
  S.advance(s,"Dive");
  assert(S.officeTalk(s).includes("rareChansey"));
  s.recruits.push("Chansey");
  assert(S.officeTalk(s).includes("metChansey"));
  s.leader="Chansey";
  assert(S.officeTalk(s).includes("isChansey"));
  assert.equal(S.scene(s,"isChansey").length,7);
  S.heard(s,"isChansey");
  delete s.leader;
  assert(S.officeTalk(R.load(s)).includes("happyChansey"));
  for(const key of ["Pond","Pond plan","Ekans"]){
    check(s);
    assert.equal(S.at(s,"pondVisitor")[0].key,key);
    S.give(s,key);
    assert(!S.at(s,"pondVisitor").length);
    assert.equal(R.residents(R.load(s),R.pond).some(n=>n.name==="Ekans"),key==="Ekans");
    assert(!S.officeTalk(s).includes("local4-6-0"));
    S.nextDay(s);
  }
  check(s);
  assert(S.officeTalk(s).includes("local4-6-0"));
  S.give(s,"Wish Stone");S.give(s,"Gengar missing");
  check(s);
  assert(!S.officeTalk(s).includes("local4-6-0"));
  assert(S.officeTalk(s).includes("local4-10-0"));
  S.give(s,"Relic mail");
  assert(!S.officeTalk(s).includes("happyChansey"));
}
assert(!S.dojoOpen(team(1)));
assert(S.dojoOpen(team(2,"friends")));
assert.match(S.dojoSpeech(team(7,"Fugitives"),0)[0],/Zzz/);
assert.match(S.dojoSpeech(team(17),4,"Fire Maze")[0],/Fire Maze/);
console.log("Resident reachability, seaside flags, the Wish Cave calendar and dojo dialogue passed.");
