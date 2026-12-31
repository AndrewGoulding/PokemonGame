"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,S=RescueStory,I=RescueItems,B=RescueBag;
const team=(extra={},story=[])=>R.load({hero:"Squirtle",partner:"Pikachu",cleared:[17],
  story:["friends","Luminous Cave","Team formation",...story],...extra});
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
const offered=(s,key)=>S.at(s,S.site(key)).some(e=>e.key===key);
for(const [id,area] of [[31,"Furnace Desert"],[32,"Boulder Cave"],[33,"Dragon Cave"],[38,"Secretive Forest"],
    [41,"Serene Sea"],[59,"Serene Sea"],[57,"Aged Chamber AN"],[57,"Aged Chamber O?"],[58,"Sky Blue Plains"],[62,"Sky Blue Plains"]]){
  const s=team({cleared:[17,28]},["Aged Chamber AN","Aged Chamber O?"].filter(n=>n!==area));
  I.receive(s,231);
  assert(S.lock(s,id),id);
  S.give(s,area);
  assert.equal(S.lock(reload(s),id),"",id);
}
{
  const s=team();
  assert(S.lock(s,36));
  I.receive(s,231);assert(B.store(s,231,1));
  assert.equal(S.lock(s,36),"");
  assert(S.lock(s,19));
  S.nextDay(s);
  B.withdraw(s,231,1);I.consume(s,231);
  assert.equal(S.lock(reload(s),36),"");
  assert(!S.has(s,"Dive"));
}
{
  const s=team({},["Southern Island"]);
  S.give(s,"Surf"); // Found it but lost it before returning to town.
  S.nextDay(s);assert(!S.pendingMorning(s));assert(!offered(s,"Clear Wing"));
  I.receive(s,226);assert(B.store(s,226,1));
  S.nextDay(s);assert.equal(S.pendingMorning(s),"Kecleon robbery");
  assert(offered(s,"Clear Wing"));assert(S.lock(s,29));
  S.advance(s,"Kecleon robbery");
  B.withdraw(s,226,1);I.consume(s,226);
  assert.equal(S.lock(reload(s),29),"");
  assert(offered(reload(s),"Clear Wing"));
}
{
  const keys=["Meteor report","Western expedition","Kecleon robbery"];
  let s=team({},["Southern Island","Surf","Lugia","Ho-Oh"]);
  // Failed outings can randomly remove toolbox items before the morning check.
  assert(B.store(s,226,1));
  for(const key of keys){
    const money=s.money;
    R.begin(s,0,1);R.fail(s);
    const visitors=t=>keys.filter(k=>offered(t,k));
    assert.deepEqual(visitors(s),[key]);
    // Reload twice before acknowledging the scene.
    s=reload(reload(s));
    assert.equal(S.pendingMorning(s),key);
    assert.deepEqual(visitors(s),[key]);
    S.advance(s,key);S.advance(s,key);
    assert.equal(s.story.filter(k=>k===key).length,1);
    assert.deepEqual(visitors(reload(s)),[]);
    assert.equal(s.money,money);
  }
}
for(const missing of [19,28,"Zapdos","Articuno","Moltres"]){
  const s=team({cleared:[17,19,28].filter(id=>id!==missing)},["Zapdos","Articuno","Moltres","Dive"].filter(k=>k!==missing));
  assert(!offered(s,"Alakazam"));assert(S.lock(s,20));
  if(typeof missing==="number")s.cleared.push(missing);
  else S.give(s,missing);
  assert(offered(s,"Alakazam"));
  S.advance(s,"Alakazam");assert(S.lock(s,20));
  S.advance(s,"Legendary Island");assert.equal(S.lock(s,20),"");
}
for(const [id,clear,recruit,key] of [[21,20,"Lugia","Meteor report"],[23,60,"Ho-Oh","Western expedition"]]){
  const s=team({cleared:[17,clear]},["Surf"]);
  S.nextDay(s);assert(!S.pendingMorning(s));assert(S.lock(s,id));
  S.give(s,recruit);S.nextDay(s);assert(S.lock(s,id));
  S.advance(s,key);assert.equal(S.lock(s,id),"");
}
{
  const s=team({levels:{Latias:42},moves:{Latias:["Wish"]}},["Latias"]);
  S.finish(s,28,true);S.finish(s,28,false);
  assert.equal(RescueFriends.level(reload(s),"Latias"),42);
  assert.deepEqual(RescueMoves.known(reload(s),"Latias"),["Wish"]);
  assert.equal(RescueFriends.level(s,"Latios"),30);
}
{
  const s=team({cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17,23]},["base","Sky Blue Plains"]);
  assert(offered(s,"Smeargle"));
  assert.match(S.lock(s,53),/bulletin board/);
  S.advance(s,"Smeargle");
  assert.equal(S.lock(reload(s),53),"");
  assert.match(S.objective(reload(s)),/Howling Forest on 15F/);
  s.cleared.push(53);
  S.give(s,"Smeargle waiting");
  assert.match(S.objective(reload(s)),/Make room in Sky Blue Plains/);
  S.advance(s,"Smeargle joined");
  assert.doesNotMatch(S.objective(reload(s)),/Smeargle/);
}
{
  // Early saves can have a forest clear without the later rescue marker.
  const s=team({cleared:[17,53],levels:{Smeargle:31},moves:{Smeargle:["Tackle"]}},["Smeargle"]);
  S.finish(s,53,false);
  assert.equal(RescueFriends.level(reload(s),"Smeargle"),31);
  assert.deepEqual(RescueMoves.known(reload(s),"Smeargle"),["Tackle"]);
}
console.log("Postgame gates, missing prerequisites, interrupted mornings and returning recruits passed.");
