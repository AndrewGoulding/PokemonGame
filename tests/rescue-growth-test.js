"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const G=RescueProgress,F=RescueFriends;
for(const [name] of Object.values(RescueData.species))assert(G.reward(name,1)>=0,name);
for(const name of F.species){
  const [,curve,rows]=RescueGrowth[name];
  const state={levels:{},exp:{}};
  const expected={...RescueBattle.profiles[name]};
  for(let i=0;i<100;i++){
    if(i){
      assert(curve[i]>curve[i-1]);
      assert.equal(G.gain(state,name,curve[i]-curve[i-1]),1);
    }
    assert.equal(G.level(state,name),i+1);
    assert.equal(G.total(state,name),curve[i]);
    ["hp","atk","spAtk","def","spDef"].forEach((key,j)=>expected[key]+=rows[i][j]);
    assert.deepEqual(G.stats(name,i+1),expected);
  }
  assert.equal(G.gain(state,name,10000),0);
  assert.equal(G.total(state,name),curve[99]);
}
// A partner learns at the same thresholds even while the hero leads.
{
  const team=Rescue.load({hero:"Mudkip",partner:"Charmander",levels:{Mudkip:6,Charmander:6}});
  Rescue.begin(team,2);
  const prompts=[],moves=()=>RescueMoves.known(team,"Charmander");
  const reach=level=>G.gain(team,"Charmander",RescueGrowth.Charmander[1][level-1]-G.total(team,"Charmander"),prompts);
  reach(7);
  assert.deepEqual(moves(),["Growl","Scratch","Ember"]);
  reach(13);
  assert.deepEqual(moves(),["Growl","Scratch","Ember","Metal Claw"]);
  assert.deepEqual(prompts,[]);
  reach(19);
  assert.deepEqual(prompts,[["Charmander","Rage"],["Charmander","Smokescreen"]]);
  assert(!moves().includes("Rage"));
  assert(RescueMoves.learn(team,...prompts[1],0));
  assert.deepEqual(Rescue.load(JSON.parse(JSON.stringify(team))).moves.Charmander,["Smokescreen","Scratch","Ember","Metal Claw"]);
}
const s=Rescue.load({hero:"Bulbasaur",partner:"Pikachu",wins:{Bulbasaur:2}});
assert.equal(G.total(s,"Bulbasaur"),4);
Rescue.begin(s,1);
s.run.allyHP={Pikachu:G.stats("Pikachu",1).hp-2};
G.gain(s,"Pikachu",375);
assert.equal(s.run.allyHP.Pikachu,G.stats("Pikachu",F.level(s,"Pikachu")).hp-2);
s.run.hp-=3;
assert.equal(G.gain(s,"Bulbasaur",375),6);
assert.equal(F.level(s),7);
assert.equal(G.gain(s,"Bulbasaur",1),1);
assert.equal(F.level(s),8);
assert.equal(s.run.hp,Rescue.leaderStats(s)[0]-3);
assert.equal(G.total(s,"Bulbasaur"),380);
const target=RescueGrowth.Bulbasaur[1][29];
const rate=F.rate(s,"Rattata");
G.gain(s,"Bulbasaur",target-380);
assert.equal(F.rate(s,"Rattata"),rate+50);
F.accept(s,"Rattata",6);
G.gain(s,"Rattata",31);
const loaded=Rescue.load(JSON.parse(JSON.stringify(s)));
assert.deepEqual(loaded.run,s.run);
assert.equal(F.level(loaded),30);
const xp=G.total(loaded,"Rattata");
F.settle(loaded);delete loaded.run;
assert.equal(G.total(Rescue.load(loaded),"Rattata"),xp);
console.log("All playable growth curves, stat gains, EXP thresholds, partial wins and recruitment passed.");

// Both the leader and the partner report the actual gains at promotion.
{
  const team=Rescue.load({hero:"Bulbasaur",partner:"Pikachu"});
  Rescue.begin(team,0);
  const gains=[];
  for(const name of F.party(team)){
    const lv=F.level(team,name),old=G.stats(name,lv,team);
    G.gain(team,name,RescueGrowth[name][1][lv]-G.total(team,name),[],gains);
    const next=G.stats(name,lv+1,team);
    const expected=Object.entries({hp:"HP",atk:"Attack",def:"Defense",spAtk:"Sp. Atk.",spDef:"Sp. Def."})
      .filter(([key])=>next[key]>old[key]).map(([key,label])=>label+" went up "+(next[key]-old[key])+"!");
    assert.deepEqual(gains.at(-1),{name,lv:lv+1,gains:expected});
  }
  assert.equal(gains.length,2);
}
