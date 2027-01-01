"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,F=RescueFriends,G=RescueProgress;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
function start(zone=1){
  const s=R.load();
  s.story.push("friends");
  s.escapeOrbs=1;
  R.begin(s,zone);
  return s;
}
{
  const s=reload(R.load());
  for(const name of F.party(s)){
    assert.equal(G.level(s,name),5);
    assert.equal(G.total(s,name),RescueGrowth[name][1][4]);
  }
  const old=R.load({hero:"Bulbasaur",partner:"Pikachu",levels:{Bulbasaur:12}});
  assert.equal(G.level(old,"Bulbasaur"),12);
  assert.equal(G.level(old,"Pikachu"),1);
}
{
  let s=start();
  const a=F.accept(s,"Rattata",7,["Tackle"]),b=F.accept(s,"Rattata",9,["Quick Attack"]);
  assert.equal(b,"Rattata #2");
  s.run.nicknames={[a]:"Pip",[b]:"  Squeak ",Pidgey:"Invalid"};
  assert.equal(G.total(s,b),6380);
  G.gain(s,b,1001);
  R.takeDamage(s,b,2);
  s=reload(s);
  assert.deepEqual(s.run.nicknames,{[a]:"Pip",[b]:"Squeak"});
  assert.equal(RescueStory.displayName(s,b),"Squeak");
  assert.equal(G.level(s,a),7);
  assert.equal(G.total(s,b),7381);
  assert.equal(s.run.recruitHP[b],G.stats("Rattata",10).hp-2);
  s.run.gummiStats={[a]:{atk:3}};
  assert(!F.dismiss(s,s.partner));
  assert(F.dismiss(s,a));
  assert(!s.run.gummiStats[a]);
  assert.equal(RescueStory.displayName(s,a),a);
  s.run.depth=R.zones[1].floors.length;
  R.advance(s);
  s=reload(s);
  assert.deepEqual(s.recruits,[b]);
  assert.deepEqual(s.nicknames,{[b]:"Squeak"});
  assert.deepEqual(s.moves[b],["Quick Attack"]);
  assert.equal(G.total(s,b),7381);
  assert(F.join(s,b));
  s.ginseng={[b]:{"Quick Attack":3}};
  assert(F.farewell(s,b));
  assert(!s.ginseng[b]);
  assert.equal(RescueStory.displayName(s,b),b);
  assert(!s.moves[b]&&!s.exp[b]&&!s.levels[b]&&!F.party(s).includes(b));
}
for(const zone of [5,9,11,13,15,17]){
  let s=start(zone);
  const key=F.accept(s,"Rattata",6);
  s.run.nicknames={[key]:"Pip"};
  s.run.depth=R.zones[zone].floors.length;
  R.advance(s);
  s=reload(s);
  assert(F.party(s).includes(key)&&s.recruits.includes(key));
  assert.equal(RescueStory.displayName(s,key),"Pip");
  assert(F.accept(s,"Rattata",8));
  R.endRun(s);
  assert.deepEqual(s.recruits,[key]);
}
for(const zone of [26,58]){
  const s=start(zone);
  assert.equal(F.level(s),1);
  const n=F.accept(s,"Rattata",7);
  G.gain(s,n,1000);
  assert(R.escape(s));
  assert.equal(s.escapeOrbs,0);
  assert.equal(F.level(s),5);
  assert.equal(G.level(reload(s),n),8);
}
{
  const s=start(2);
  s.run.depth=9;
  R.install(s.run);
  assert(!R.escape(s));
  const key=F.accept(s,"Rattata",8);
  s.run.nicknames={[key]:"Pip"};
  s.reviverSeeds=2;
  for(const n of [key,F.leader(s)])assert.equal(R.takeDamage(s,n,999),"revived");
  assert.equal(s.reviverSeeds,0);
  assert(F.party(s).includes(key));
  assert.equal(R.takeDamage(s,key,999),"lost");
  assert.equal(RescueStory.displayName(s,key),key);
  assert(!F.party(s).includes(key));
  assert(F.accept(s,"Rattata",7));
  assert.equal(R.takeDamage(s,F.leader(s),999),"failed");
  R.endRun(s);
  assert.deepEqual(s.recruits,[]);
}
{
  const s=start(),area=F.home("Rattata");
  for(let i=0;i<area.capacity;i++){
    assert(F.accept(s,"Rattata",i+1));
    F.settle(s);
  }
  assert.equal(F.residents(reload(s),area).length,area.capacity);
  assert(!F.accept(s,"Rattata",1));
  assert.equal(F.legendary.size,21);
  assert(F.accept(s,"Mew",30));
  assert(!F.accept(s,"Mew",30));
  F.settle(s);
  assert(!F.accept(reload(s),"Mew",30));
  assert(F.farewell(s,"Mew"));
  assert(!F.accept(reload(s),"Mew",30));
  assert.equal(F.home("Unown A"),F.home("Unown B"));
  assert(F.accept(s,"Unown A",1)&&F.accept(s,"Unown B",1));
}
{
  const s=start(23);
  s.story.push("Mewtwo");
  R.begin(s,23);
  s.run.depth=99;
  R.install(s.run);
  assert(!R.floor.guards.some(([name])=>name==="Mewtwo"));
}
console.log("Individual growth, capacity, checkpoints, revival, loss and escape passed.");
{
  const s=R.load({hero:"Bulbasaur",partner:"Pikachu",moves:{Bulbasaur:["Tackle","Growl","Vine Whip","Razor Leaf"]},
    setMoves:{Bulbasaur:"Tackle"},ginseng:{Bulbasaur:{Tackle:3,"Vine Whip":2}}});
  R.begin(s,1);
  assert.equal(s.run.setMoves.Bulbasaur,"Tackle");
  assert(RescueMoves.learn(s,"Bulbasaur","Sleep Powder",0));
  assert(!s.run.setMoves.Bulbasaur&&!s.setMoves.Bulbasaur);
  assert.deepEqual(s.ginseng.Bulbasaur,{"Vine Whip":2});
  R.endRun(s);
  assert(RescueMoves.forget(s,"Bulbasaur","Vine Whip"));
  assert(!reload(s).ginseng);
}
