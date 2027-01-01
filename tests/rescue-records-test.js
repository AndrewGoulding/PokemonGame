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
  s.cleared=[0,1,3,13,17,19];
  RescueMissions.init(s).points=15000;
  for(const [day,special] of [55,54,50,51,52,53].entries()){
    s.marketDay=day+1;
    R.deliver(s);
    assert.deepEqual(s.records.inbox,[day,special]);
    assert(R.storePaper(s,day));
    if(special!==53)assert(R.storePaper(s,special));
  }
  s.story.push("Relic mail");
  assert(R.issues(s).includes(53));
  assert.deepEqual(s.records.inbox,[]);
  assert.deepEqual(s.records.read,[]);
  assert.deepEqual(Rescue.load(s).records,s.records);
}
{
  const s=fresh(),m=RescueMissions.init(s);
  s.cleared=[0,1,2,3];
  m.mail=[{},{},{}];
  R.deliver(s);
  assert.deepEqual(s.records.inbox,[0]);
  m.mail=[];
  RescueMissions.refresh(s);
  assert.equal(m.mail.length,0);
  s.marketDay++;R.deliver(s);
  assert.deepEqual(s.records.inbox,[0,1,2]);
  s.marketDay++;R.deliver(s);
  s.marketDay++;R.deliver(s);
  assert.deepEqual(s.records.inbox,[0,1,2,3]);
  R.storePaper(s,1);
  R.deliver(s);
  assert.deepEqual(s.records.inbox,[0,2,3]);
  s.story.push("Fugitives");
  s.marketDay++;R.deliver(s);
  assert.deepEqual(s.records.inbox,[0,2,3]);
  s.cleared.push(13);
  s.marketDay++;R.deliver(s);
  assert.deepEqual(s.records.inbox,[0,2,3,50]);
}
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
  assert.deepEqual(copy.records.inbox,[0]);
  assert.deepEqual(R.issues(copy),[]);
  assert.equal(R.lines(copy)[12],"3 floors were explored.");
  assert.equal(R.lines(copy)[8],"---------------");
  assert.deepEqual(copy.records.leaders,["Pikachu"]);
  assert.equal(R.article(copy,1).length,0);
  assert.match(R.article(copy,0).join(" "),/badge/);
  assert.deepEqual(Rescue.load(copy).records,copy.records);
  R.deliver(copy);
  assert.deepEqual(copy.records.inbox,[0]);
  assert(R.storePaper(copy,0));
  assert(!R.storePaper(copy,0));
  for(let i=0;i<6;i++){copy.marketDay++;R.deliver(copy);}
  assert.deepEqual(copy.records.inbox,[1,2]);
  for(const id of [1,2])R.storePaper(copy,id);
  assert.deepEqual(copy.records.news,[0,1,2]);
  copy.story.push("Team Meanies","Relic mail");
  copy.cleared.push(13,17);
  RescueMissions.init(copy).points=15000;
  for(let i=0;i<60;i++){
    copy.marketDay++;R.deliver(copy);
    if(!i)assert.deepEqual(copy.records.inbox,[3,55]);
    for(const id of [...copy.records.inbox])R.storePaper(copy,id);
  }
  assert.equal(R.issues(copy).length,56);
  assert.match(R.article(copy,51)[0],/Pikachu Innocent! Part 1\nHe met/);
  copy.girl=true;
  assert.match(R.article(copy,51)[0],/She met with Ninetales/);
  assert.deepEqual(R.issues(copy).filter(id=>R.article(copy,id).length>1),[11,12,13,48,49]);
  for(const id of R.issues(copy))assert(!/#C.|#R|#\+|\$m/.test(R.article(copy,id).join("")));
  assert.deepEqual(R.issues(Rescue.load(copy)),R.issues(copy));
  assert.equal(copy.records.munchDay,0);
  copy.records.munchDay=copy.marketDay; // Imported appointment.
  RescueItems.receive(copy,82);
  assert(R.hungry(copy));
  R.feed(copy,B.slots(copy).find(row=>row[0]===82));
  assert.equal(B.amount(copy,82),0);
  assert.equal(B.amount(copy,43),1);
  assert.equal(R.lines(copy)[6],"Spotted Munchlax.");
  assert(!R.hungry(Rescue.load(copy)));
  for(let id=75;id<91;id++)copy.cleared.push(id);
  assert.deepEqual(R.dojo(copy),null);
  copy.cleared.push(91);
  assert.deepEqual(R.dojo(copy),{doll:true,dest:"bag"});
  assert.equal(B.amount(copy,73),1);
  assert.deepEqual(R.dojo(Rescue.load(copy)),null);
  for(let id=92;id<=96;id++){
    copy.cleared.push(id);
    assert.deepEqual(R.dojo(copy),{doll:false,dest:"bag"});
    assert.equal(B.amount(copy,73),id-90);
    assert.deepEqual(R.dojo(Rescue.load(copy)),null);
  }
  copy.cleared.push(97);
  assert.deepEqual(R.dojo(copy),null);
}
{
  const s=Rescue.load({hero:"Pikachu",partner:"Squirtle",story:["Wish Stone"]});
  assert.equal(s.item54,1); // Upgrade a flag-only save once.
  assert.equal(Rescue.load(s).item54,1);
  assert(B.store(s,54,1));
  const copy=Rescue.load(JSON.parse(JSON.stringify(s)));
  assert(!R.hasStone(copy));
  Rescue.begin(copy,26);
  copy.run.depth=99;
  assert.equal(R.wish(copy,{},2),undefined);
  assert(B.withdraw(s,54,1));
  assert(B.give(s,s.hero,54));
  assert.equal(s.item54,0);
  assert(R.hasStone(Rescue.load(s)));
  Rescue.begin(s,26);
  s.run.depth=99;
  s.run.pending=["Jirachi"];
  assert.equal(R.wish(s,{},2),undefined);
  s.run.pending=[];
  for(const a of F.areas)RescueStory.give(s,a.name);
  assert(R.wish(s,{},2).retry);
  assert.equal(s.run.wish,undefined);
}
for(let choice=0;choice<5;choice++){
  const s=fresh();
  s.story.push("friends","Wish Stone");
  RescueItems.receive(s,54);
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
    assert.deepEqual(Object.keys(result.flights),Object.keys(copy.run.wishDrops));
    assert(result.frames<=24*(choice===3?5:6));
    for(const {start,center} of Object.values(result.flights)){
      assert(start%24===0&&start<result.frames);
      assert(f.tiles[center]);
    }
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

// High-difficulty ordinary jobs include both decorations in their ROM pool.
{
  const s=fresh(),J=RescueMissions,m=J.init(s);
  s.cleared=[0,1,2];
  for(const id of [234,235]){
    assert(RescueMissionData.sets[14].items[10].some(([n])=>n===id));
    const job=depth=>({zone:2,depth,type:0,client:16,target:16,item:55,prize:id,seed:1,reward:2,active:true});
    m.list=[job(5),job(6)];
    s.run={zone:2,completed:[5,6]};
    const money=s.money,lines=J.settle(s);
    assert(lines.some(line=>line.includes("outside your rescue team base")));
    assert(lines.some(line=>line.includes("already acquired")));
    assert.equal(s.money,money+1000);
    assert.deepEqual(J.settle(s),[]);
    assert.equal(s.story.filter(v=>v==="figure"+id).length,1);
    assert(!B.slots(s).some(row=>row[0]===id));
    delete s.run;
  }
  assert.deepEqual(R.decorations(Rescue.load(s)),["Weavile Fig","Mime Jr. Fig"]);
  assert.deepEqual(R.decorations(Rescue.load({story:["Weavile Fig","figure235"]})),R.decorations(s));
}
{
  const s=fresh();
  s.marketDay=s.records.munchDay=9;
  RescueItems.receive(s,82);
  const row=B.slots(s).find(v=>v[0]===82);
  const thanks=R.feed(s,row);
  assert(thanks.some(line=>line.includes("Pikachu gave Munchlax")));
  assert(!thanks.join("").includes("$"));
  assert(!R.droppedApple(s));
  s.marketDay++;
  for(const choice of [0,1]){
    const copy=Rescue.load(s);
    assert(R.droppedApple(copy));
    assert.deepEqual(R.apple(copy,-1),[]);
    assert(R.droppedApple(copy));
    assert(R.apple(copy,choice).length);
    assert.equal(B.amount(copy,82),choice);
    assert.equal(B.amount(copy,43),choice?1:2);
    assert.deepEqual(R.apple(Rescue.load(copy),choice),[]);
  }
  const legacy=Rescue.load({story:["Munchlax"],marketDay:4});
  assert.equal(legacy.records.appleDay,5);
  assert.equal(Rescue.load(legacy).records.appleDay,5);
}
{
  const s=fresh();
  s.marketDay=s.records.munchDay=1;
  assert(R.feed(s).includes(D.feeding[2]));
  assert.equal(B.amount(s,43),0);
  s.marketDay++;
  for(let i=0;i<B.size;i++)RescueItems.receive(s,82);
  s.storage[43]=B.maxStorage;
  assert.match(R.apple(s,0)[0],/full/);
  assert(R.droppedApple(s));
  s.storage[43]--;
  assert(R.apple(s,0).some(line=>line.includes("in storage")));
  assert.equal(s.storage[43],B.maxStorage);
  assert(!R.droppedApple(s));
}
{
  const s=Rescue.load({hero:"Pikachu",partner:"Mudkip",cleared:[0,3],missions:{points:15000},
    records:{news:[0],inbox:[2,3,4,5,6,6],read:[3,6]}});
  assert.deepEqual(s.records.news,[0,6]);
  assert.deepEqual(s.records.read,[3,6]);
  assert(s.story.includes("Lucario Statue"));
  for(const id of [2,3])R.storePaper(s,id);
  R.deliver(s);
  assert.deepEqual(s.records.inbox,[1,4,5,54]);
  assert.deepEqual(Rescue.load(s).records,s.records);
}
