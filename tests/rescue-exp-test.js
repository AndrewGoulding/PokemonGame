"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const G=RescueProgress,F=RescueFriends;
function team(){
  const s=Rescue.load({hero:"Bulbasaur",partner:"Pikachu",story:["friends"],recruits:["Pidgey"],training:2});
  Rescue.begin(s,1);
  return s;
}
const move={kind:"move",damage:1},linked={kind:"linked",damage:2};
for(const [events,expected,cause] of [
  [[{kind:"attack",damage:10}],7],
  [[{...move,missed:true},{kind:"move",damage:0}],7],
  [[move,{kind:"attack",damage:10}],15],
  [[{kind:"self",affected:true}],15],
  [[linked,move],22],
  [[move,linked],22],
  [[linked],0,"environment"]
]){
  const s=team();
  assert(F.join(s,"Magnemite"));
  F.accept(s,"Rattata",3);
  const before=F.party(s).map(n=>G.total(s,n));
  const battle=G.encounter(s,"Wurmple",1);
  events.forEach(battle.record);
  assert.equal(battle.finish(cause).xp,expected);
  F.party(s).forEach((n,i)=>assert.equal(G.total(s,n)-before[i],expected));
  assert.equal(G.total(s,"Pidgey"),0);
}
const s=team();
const fight=G.encounter(s,"Rattata",2);
F.accept(s,"Rattata",2);
const initial=G.total(s,"Rattata");
fight.record(move);
assert.equal(fight.finish().xp,22);
assert.equal(G.total(s,"Rattata"),initial);
s.joySeeds=2;
G.gain(s,"Bulbasaur",3);
assert(G.joySeed(s,"Bulbasaur"));
assert.equal(G.total(s,"Bulbasaur"),40);
assert.equal(F.level(s),4);
assert(!G.joySeed(s,"Pidgey"));
assert(G.joySeed(s,"Rattata"));
assert.equal(F.level(s,"Rattata"),3);
assert.deepEqual(Rescue.load(s).run,s.run);
s.joySeeds=1;
G.gain(s,"Bulbasaur",99999999);
assert(!G.joySeed(s,"Bulbasaur"));assert.equal(s.joySeeds,1);
(async()=>{
  for(const [action,link,xp] of [["Regular attack",1,10],["Tackle",0,20],["Tackle",1,30]]){
    const state=team();state.link=link;
    const p={realms:{rescue:state}};
    await RescueScreen.event(p,"Rattata",{choose:async(q,x,y,items)=>items.indexOf(action),
      say:async()=>{},confirm:async()=>false},1,{dx:1,dy:0});
    assert.equal(G.total(state,"Bulbasaur"),xp);
    assert.equal(state.link,action==="Regular attack"?1:0);
  }
  const state=team(),p={realms:{rescue:state}};
  delete state.run;
  state.money=3000;
  const inputs=[1,1,0];
  const actions={choose:async()=>inputs.shift(),confirm:async()=>true,say:async()=>{}};
  await RescueScreen.event(p,"Kecleon",actions);
  assert.equal(state.money,0);
  const restored=Rescue.load(state);
  assert.equal(restored.joySeeds,1);
  await RescueScreen.event({realms:{rescue:restored}},"bag",actions);
  assert.equal(restored.joySeeds,0);
  assert.equal(G.total(restored,"Bulbasaur"),10);
  console.log("EXP modifiers, party shares, pending recruits, Joy Seed purchase, use and reload passed.");
})();
