"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=RescueRecords,D=RescueRecordData,F=RescueFriends,B=RescueBag;
const fresh=()=>Rescue.load({hero:"Pikachu",partner:"Squirtle"});
assert.equal(D.log.length,32);
assert.equal(D.news.length,56);
assert.equal(D.credits.length,27);
assert.deepEqual(D.strength,[78,79,80,81,74,73,62,56]);
assert.deepEqual(D.wishes,["Lots of money.","Lots of items.","A Friend Area.","More strength.","Something good!"]);
{
  const s=fresh();
  Rescue.begin(s,0);
  assert.equal(s.records.floors,1);
  const copy=Rescue.load(s);
  Rescue.install(copy.run,copy);
  assert.deepEqual(copy.records,s.records);
  Rescue.advance(copy);
  copy.run.thief=true;
  Rescue.advance(copy);
  assert.equal(copy.records.thefts,1);
  assert.equal(copy.records.floors,3);
  Rescue.advance(copy);
  assert.deepEqual(copy.records.news,[0]);
  assert.equal(R.lines(copy)[12],"3 floors were explored.");
  assert.equal(R.lines(copy)[8],"---------------");
  assert.deepEqual(copy.records.leaders,["Pikachu"]);
  assert.equal(R.article(copy,1).length,0);
  assert.match(R.article(copy,0).join(" "),/badge/);
  assert.deepEqual(Rescue.load(copy).records,copy.records);
  for(let i=0;i<6;i++)R.deliver(copy);
  assert.deepEqual(copy.records.news,[0,1,2]);
  copy.story.push("Team Meanies","Relic mail");
  copy.cleared.push(13,17);
  RescueMissions.init(copy).points=15000;
  for(let i=0;i<60;i++)R.deliver(copy);
  assert.equal(R.issues(copy).length,56);
  assert.match(R.article(copy,51)[0],/Pikachu Innocent/);
  assert.deepEqual(R.issues(Rescue.load(copy)),R.issues(copy));
  copy.marketDay=copy.records.munchDay;
  RescueItems.receive(copy,82);
  assert(R.hungry(copy));
  R.feed(copy,B.slots(copy).find(row=>row[0]===82));
  assert.equal(B.amount(copy,82),0);
  assert.equal(B.amount(copy,43),1);
  assert.equal(R.lines(copy)[6],"Spotted Munchlax.");
  assert(!R.hungry(Rescue.load(copy)));
  for(let id=75;id<91;id++)copy.cleared.push(id);
  assert.deepEqual(R.dojo(copy),[]);
  copy.cleared.push(91);
  assert(R.dojo(copy).length);
  assert.equal(B.amount(copy,73),1);
  assert.deepEqual(R.dojo(Rescue.load(copy)),[]);
}
for(let choice=0;choice<5;choice++){
  const s=fresh();
  s.story.push("friends","Wish Stone");
  Rescue.begin(s,26);
  Object.assign(s.run,{depth:99,seed:1,rng:314159});
  Rescue.install(s.run,s);
  const f=Rescue.floor,result=R.wish(s,f,choice);
  assert(result.message);
  assert.equal(R.wish(s,f,choice),undefined);
  const copy=Rescue.load(s);
  Rescue.install(copy.run,copy);
  assert.deepEqual(copy.run.wishDrops,s.run.wishDrops);
  assert.equal(copy.run.wish,choice);
  if([0,1,3].includes(choice)){
    assert(result.count>0&&result.count<=(choice===3?20:54));
    const pairs=Object.entries(copy.run.wishDrops);
    for(const [tile,[id]] of pairs){
      assert.notEqual(+tile,f.goal);
      assert.equal(Rescue.floor.loot[tile],id);
      if(choice===3)assert(D.strength.includes(id));
    }
    const k=+pairs[0][0];
    assert(RescueFloor.collect(copy,Rescue.floor,k));
    if(!choice)assert.equal(copy.money,pairs[0][1][1]);
    Rescue.install(copy.run,copy);
    assert.equal(Rescue.floor.loot[k],undefined);
  }
  if(choice===2)assert(F.areas.some(a=>a.unlock<2&&s.story.includes(a.name)));
  if(choice===4){
    Rescue.endRun(copy);
    R.surprise(copy);
    assert.equal(copy.recruits.length,1);
    assert.deepEqual(Rescue.load(copy).recruits,copy.recruits);
  }
}
(async()=>{
  const s=fresh(),tracks=[],lines=[];
  s.cleared.push(17);
  await RescueScreen.event({location:Rescue.spawn,realms:{rescue:s}},"records",{
    choose:async(q,x,y,items)=>items.indexOf("Replay ending"),
    say:async v=>lines.push(...v),music:id=>tracks.push(id)
  });
  assert.deepEqual(tracks.slice(0,4),["rescue_41","rescue_42","rescue_44","rescue_45"]);
  assert(lines.some(v=>v.includes("Pikachu!!!")));
  assert(!lines.some(v=>v.includes("$n")));
  console.log("Adventure Log, news, rewards, wish persistence and ending playback passed.");
})();
