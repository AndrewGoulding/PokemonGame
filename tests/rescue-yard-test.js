"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,S=RescueStory,F=RescueFriends;
let s=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[0]});
assert.deepEqual(R.residents(s,R.base)[0],{action:"checkMail",name:s.partner,x:14,y:17,dir:"right"});
S.give(s,"First request");
assert(!R.residents(s,R.base).some(n=>n.action==="checkMail"));
s=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17],
  story:["base","Lugia","Ho-Oh","Surf","Southern Island","Luminous Cave","Team formation"]});
for(const key of ["Meteor report","Western expedition","Kecleon robbery"]){
  S.nextDay(s);
  s=R.load(JSON.parse(JSON.stringify(s)));
  assert.equal(S.pendingMorning(s),key);
  S.advance(s,key);
  assert.equal(S.pendingMorning(s),undefined);
}
S.nextDay(s);
assert.equal(s.baseMorning,undefined);
const area=F.home("Rattata"),map=WORLD_MAPS[area.map];
s=R.load({story:["friends"],recruits:["Rattata"],cleared:[17]});
assert.equal(RescueScenes.areaMoods.length,18);
for(let i=0;i<18;i++){
  const spawn=R.visit(s,area,null,()=>(i+.5)/18);
  const mood=()=>map.signs.find(n=>n.name==="Rattata").mood;
  assert.equal(mood(),i);
  R.visit(s,area,spawn,()=>0);
  assert.equal(mood(),i);
}
console.log("Base visitor priority, save restoration and all Friend Area moods passed.");
