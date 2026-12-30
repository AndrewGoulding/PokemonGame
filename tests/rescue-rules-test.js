"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const F=RescueFriends,G=RescueProgress,R=Rescue,S=RescueStory;
const hit={attacker:"Bulbasaur",dx:1,dy:0};
const team=()=>R.load({hero:"Bulbasaur",partner:"Pikachu",story:["awake","friends"],levels:{Bulbasaur:90}});
assert.equal(RescueRules.dungeons.length,96);
assert.equal(Object.keys(RescueRules.bosses).length,26);
function checkRecruit(s,name,attack){
  const threshold=F.rate(s,name);
  assert(!F.offer(s,name,attack,threshold),name);
  if(threshold<=0)return;
  assert(F.offer(s,name,attack,Math.min(1000,threshold)-1),name);
  assert.equal(F.accept(s,name,30),name);
  assert(!F.offer(s,name,attack,0),name);
  F.settle(s);
  R.endRun(s);
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  assert.equal(F.members(saved).filter(n=>F.speciesName(n)===name).length,1,name);
}
for(const [name,b] of Object.entries(RescueRules.bosses)){
  assert.equal(R.zones[b.zone].name,R.rules(b.zone).name);
  const id=R.entrance(b.zone);
  for(const revisit of [false,true]){
    const s=team();
    if(revisit)s.cleared.push(id,17);
    S.give(s,F.home(name).name);
    R.begin(s,b.zone);
    s.run.depth=b.from;
    const boss={...hit,boss:true};
    if(["Celebi","Latias","Latios"].includes(name)){
      assert(!F.eligible(s,name,boss));
      S.finish(s,id,!revisit,{celebiAccepted:name==="Celebi"});
      if(name==="Latios"){
        assert(!S.has(s,name));
        S.finish(s,28,true);
      }
      assert(S.has(s,name));
    }else if(name==="Mew"){
      assert(!F.eligible(s,name,hit));
      RescueItems.receive(s,122);
      for(const floor of [35,36,98,99]){
        s.run.depth=floor;
        assert.equal(F.eligible(s,name,hit),floor>=36&&floor<=98);
      }
      s.run.depth=36;
      checkRecruit(s,name,hit);
    }else{
      if(b.zone===27){
        assert(!F.eligible(s,name,boss));
        RescueItems.receive(s,revisit?122:RescueItems.parts[b.from]);
      }
      const expected=revisit?b.revisit:b.first;
      assert.equal(F.eligible(s,name,boss),expected,name);
      assert.equal(F.eligible(s,name,{...boss,dx:4}),expected&&b.cutscene,name);
      if(expected)checkRecruit(structuredClone(s),name,boss);
      s.run.depth--;
      assert(!F.eligible(s,name,boss));
    }
  }
}
for(const zone of [0,47,48,62,75,1,2,58]){
  const s=team();R.begin(s,zone);
  assert.equal(F.eligible(s,"Rattata",hit),[1,2,58].includes(zone));
}
for(const zone of [26,58,62]){
  let s=team();
  Object.assign(s,{berries:20,joySeeds:0,money:900,hasBow:true,bowHolder:"Bulbasaur"});
  const before=G.total(s,"Bulbasaur");
  R.begin(s,zone);
  assert.equal(F.level(s),1);
  assert.equal(s.money,0);
  assert.equal(s.berries,zone===62?0:20);
  assert.equal(F.rate(s,"Rattata"),zone===62?95:195);
  assert.equal(F.party(s).length,zone===62?1:2);
  G.gain(s,"Bulbasaur",23);s.money+=25;
  const restored=R.load(s);
  assert.equal(G.total(restored,"Bulbasaur"),23);
  assert.deepEqual(restored.run,s.run);
  R.endRun(restored);
  assert.equal(G.total(restored,"Bulbasaur"),before);
  assert.deepEqual([restored.money,restored.berries,restored.joySeeds],[25,zone===62?0:20,0]);
}
for(const [zone,name] of [[19,"Kyogre"],[20,"Lugia"],[21,"Deoxys"]]){
  const s=team();s.berries=6;
  if(zone===21){assert.equal(R.begin(s,zone),undefined);assert(RescueBag.store(s,55,3));}
  R.begin(s,zone);
  if(zone===21){
    assert.equal(s.berries,3);assert.deepEqual(F.party(s),["Bulbasaur"]);
    const goal=R.floor.goal;
    const p={location:{x:goal%56,y:Math.floor(goal/56)},realms:{rescue:s}};
    assert(R.mirageActive(s.run,R.floor));
    assert.equal(R.step(p).kind,"illusion");
    for(const form of ["A","D","S"])assert(!F.offer(s,"Deoxys "+form,hit,0));
    const k=+Object.keys(R.floor.objects).find(k=>R.floor.objects[k].startsWith("Deoxys "));
    p.location={x:k%56,y:Math.floor(k/56)};
    assert(R.step(p).kind.startsWith("Deoxys "));
    assert(!R.mirageActive(s.run,R.floor));
    const restored=R.load(JSON.parse(JSON.stringify(s)));
    R.install(restored.run,restored);
    assert(!R.mirageActive(restored.run,R.floor));
    p.location={x:goal%56,y:Math.floor(goal/56)};
    assert.equal(R.step(p).kind,"goal");
  }
  s.run.depth=R.zones[zone].floors.length;
  if(zone===21){
    const boss={...hit,boss:true};
    assert.equal(F.rate(s,name),140);
    assert(F.offer(s,name,boss,139));
    assert(!F.offer(s,name,boss,140));
    s.hasBow=true;s.bowHolder=s.hero;
    assert(F.offer(s,name,boss,239));
    assert(!F.offer(s,name,boss,240));
    assert.equal(F.home(name).name,"Enclosed Island");
  }
  assert(F.offer(s,name,{...hit,boss:true,dx:7},0));
  F.accept(s,name,40);
  R.advance(s);
  assert(S.has(s,F.home(name).name));
  assert.equal(s.berries+(s.storage[55]||0),6);
}
const s=team();
R.begin(s,27);s.run.depth=15;
F.accept(s,"Regirock",18);
assert(!S.floorEvent(s,s.run));assert(!S.has(s,"Rock Part"));
R.endRun(s);R.begin(s,27);
for(const depth of [25,35,15]){s.run.depth=depth;S.floorEvent(s,s.run);}
assert(S.has(s,"Music Box"));R.advance(s);assert(s.run.musicBox);
R.endRun(s);s.cleared.push(2);R.begin(s,2);s.run.depth=9;R.install(s.run);
assert.equal(R.floor.guards.length,0);
R.begin(s,5);s.run.depth=R.zones[5].floors.length;s.run.turns=999;R.advance(s);
assert.equal(s.run.turns,0);assert.equal(s.run.zone,6);
s.run.turns=799;
assert(R.spendTurn(R.load(s)));
console.log("Boss flags, floor gates, recruitment, temporary stats, supplies, timers and return passed.");
assert.equal(R.floorRules(s.run).rescues,0);
s.run.depth=3;R.install(s.run);
assert(!R.floorRules(s.run).orbs&&!R.floorRules(s.run).warpSeeds);
(async()=>{
  const state=team();
  state.money=50;state.berries=30;
  const p={realms:{rescue:state},location:R.begin(state,62)};
  state.run.turns=1999;
  assert.equal(R.step(p).kind,"timeout");
  await RescueScreen.event(p,"timeout",{say:async()=>{},warp:async to=>{p.location=to;}});
  assert(!state.run);
  assert.equal(state.money,0);assert.equal(state.berries,0);
  assert.equal(F.level(state),90);
  console.log("Boss floor policy and timed exit restored the team.");
})();

// Refusing is a clear, not a recruitment. Reconsideration repeats the first
// question, and an already recruited Celebi leaves an empty clearing.
(async()=>{
  let s=team();
  const p={realms:{}};
  async function climb(answers,expected){
    s=R.load(JSON.parse(JSON.stringify(s)));
    p.realms.rescue=s;
    R.begin(s,62,1);s.run.depth=98;
    p.location=R.install(s.run,s);
    const lines=[];
    await RescueScreen.event(p,"goal",{
      warp:async loc=>p.location=loc,say:async pages=>lines.push(...[pages].flat()),
      choose:async(prompt,x,y,options)=>{
        const [key,index]=answers.shift();
        assert.deepEqual([prompt,...options],RescueScenes[key]);
        return index;
      }
    });
    assert.equal(answers.length,0);
    assert(lines.includes(S.scene(s,expected)[0]));
    assert(s.cleared.includes(62)&&!s.run);
    assert.equal(F.level(s),90);
  }
  const before=s.records.joined;
  await climb([["celebiOffer",1],["celebiConfirm",1]],"celebiRefused");
  assert(!F.members(s).includes("Celebi"));
  assert.equal(s.records.joined,before);
  await climb([["celebiOffer",1],["celebiConfirm",0],["celebiOffer",0]],"celebiJoined");
  assert.equal(F.level(s,"Celebi"),45);
  assert(F.owned(s,F.home("Celebi")));
  await climb([],"empty62");
  assert.equal(s.records.joined,before+1);
  assert.equal(F.members(s).filter(n=>n==="Celebi").length,1);
  assert.equal(R.floor.target,undefined);
})();
