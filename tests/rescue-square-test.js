"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,I=RescueItems,D=RescueSquare,F=RescueFriends;
assert.deepEqual(D.regions.flatMap(r=>r.ids).sort((a,b)=>a-b),Array.from({length:57},(_,i)=>i+1));
assert.deepEqual(F.areas[7].pin,[453,113]);
assert.equal(F.areas[40].region,"Ruins");
assert.equal(F.areas[40].pin,F.areas[37].pin);
assert.deepEqual(D.intervals,[36,5]);
assert.equal(RescueFloor.cap,16);
assert.deepEqual(D.thresholds,[11,15,18]);
for(const [tier,cleared] of [[],[8],[13],[17]].entries()){
  assert.equal(I.marketTier(R.load({cleared})),tier);
  for(let seed=0;seed<200;seed++){
    const lists=I.inventory(seed,tier);
    assert.deepEqual(lists.map(a=>a.length),[8,4]);
    for(const [shop,rows] of lists.entries())for(const [i,row] of rows.entries()){
      const {id,quantity,order}=row;
      assert(I.catalog.includes(id),String(id));
      const [rank,min,max]=D.itemInfo[id];
      assert.equal(rank,order);
      assert(min?quantity>=min&&quantity<max:quantity===1);
      assert(!i||rows[i-1].order<=order);
      assert(D.tiers[tier][shop].items[RescueCombat.items[id].category].some(a=>a[0]===id));
    }
  }
}
// Item IDs and bundle counts from running the uploaded B24E shop routine at 0x91980.
const fixtures=[[[7,3],[82,1],[83,1],[83,1],[83,1],[83,1],[66,1],[76,1],[166,1],[134,1],[167,1],[183,1]],
  [[19,1],[21,1],[2,5],[85,1],[85,1],[85,1],[67,1],[77,1],[166,1],[134,1],[167,1],[182,1]],
  [[19,1],[21,1],[2,5],[85,1],[85,1],[85,1],[67,1],[77,1],[166,1],[134,1],[134,1],[167,1]],
  [[20,1],[22,1],[2,5],[85,1],[85,1],[64,1],[74,1],[77,1],[166,1],[134,1],[134,1],[167,1]]];
fixtures.forEach((rows,tier)=>assert.deepEqual(I.inventory(1,tier).flat().map(r=>[r.id,r.quantity]),rows));
const s=R.load({market:{tier:0,seed:1,sold:0}});
const goods=I.market(s);
assert.deepEqual(goods.map(v=>v.id),[7,82,83,83,83,83,66,76]);
assert.equal(goods[0].quantity,3);
assert(!I.purchase(s,goods[0].slot));
s.money=10000;
assert(I.purchase(s,goods[0].slot));
assert.equal(I.quantity(s,7),3);
assert.equal(s.money,10000-3*RescueCombat.items[7].price);
assert(I.purchase(s,goods[2].slot));
const saved=R.load(JSON.parse(JSON.stringify(s)));
assert(!I.purchase(saved,goods[2].slot));
assert.equal(I.market(saved).filter(v=>v.id===83).length,3);
assert.equal(I.market(saved,1).length,4);
R.begin(saved,1);
R.endRun(saved);
assert.equal(saved.market.sold,0);
assert.deepEqual(I.market(saved),I.market(R.load(saved)));
assert.equal(I.market(saved).length,8);
for(const [turn,due] of [[0,5],[3,5],[5,6],[35,36],[36,41],[37,41]]){
  const run={turns:turn,board:{foes:[],allies:[]},depth:1,zone:1,taken:[]};
  const f={shop:{keeper:0},tiles:[],spawns:[]};
  RescueFloor.steal({realms:{rescue:{run}},location:{x:2,y:3}},f);
  assert.equal(run.guardTurn,due);
}
console.log("Regional pins, daily stock, bundle pricing, duplicate slots and shop persistence passed.");

// B24E P01 group 2. A missed roll is final for this day. Both variants
// are independent of the Adventure Log and can recur after four outings.
{
  const book=RescueRecords,story=RescueStory;
  const make=()=>R.load({hero:"Pikachu",partner:"Squirtle",cleared:[17],marketDay:12,
    story:["Luminous Cave","Medicham","Lombre"]});
  const s=make(),unexpected=()=>assert.fail("unexpected Square random draw");
  book.enterSquare(s,R.office,unexpected);
  const busy=make();RescueItems.receive(busy,226);
  book.enterSquare(busy,R.base,unexpected);
  book.enterSquare(s,R.base,()=>1/256);
  assert.equal(s.records.nextSquareRoll,13);
  book.enterSquare(R.load(s),R.pond,unexpected);
  s.marketDay++;story.nextDay(s);
  const draws=[0,0.5];
  book.enterSquare(s,R.base,()=>draws.shift());
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  assert(book.droppedApple(saved)&&!book.hungry(saved));
  assert(book.apple(saved,0).length);
  assert.equal(RescueBag.amount(saved,43),1);
  assert.equal(book.apple(saved,0).length,0);
  for(let i=0;i<4;i++){
    book.enterSquare(saved,R.base,unexpected);
    saved.marketDay++;story.nextDay(saved);
  }
  book.enterSquare(saved,R.dojo,()=>0);
  assert(book.hungry(saved)&&!book.droppedApple(saved));
  assert(book.feed(saved,null).length);
  assert(!book.hungry(saved));
  saved.marketDay++;story.nextDay(saved);
  assert(!book.droppedApple(R.load(saved)));
  s.marketDay++;story.nextDay(s);
  assert(!book.droppedApple(s));
}
{
  const map=WORLD_MAPS[R.town],start=20*map.width+32,reachable=new Set([start]);
  for(const k of reachable)for(const d of [1,-1,map.width,-map.width])
    if(map.collision[k+d]===0)reachable.add(k+d);
  for(const id of [0,1,2,3,4,5,7,13,42,15,17,19]){
    const team=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[id],
      story:id===19?["Luminous Cave","Relic mail","Clear Wing"]:["friends"]});
    const locations=new Set();
    for(const {name,action,x,y} of R.squarePeople(team)){
      const tile=y*map.width+x;
      assert(!locations.has(tile)&&map.collision[tile]&&!map.signs.some(a=>a.x===x&&a.y===y&&action!=="townsfolk"));
      assert([1,-1,map.width,-map.width].some(d=>reachable.has(tile+d)),name);
      locations.add(tile);
      if(action.startsWith("local:"))assert(RescueScenes[action.slice(6)].length);
    }
  }
  const team=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[13],story:["Underground"]});
  assert.equal(RescueStory.shopGreeting(team,"PurpleKecleon"),"brothers29");
  RescueStory.give(team,"greeted brothers29");
  RescueStory.give(team,"cavernPit");
  assert.equal(RescueStory.shopGreeting(R.load(team),"PurpleKecleon"),undefined);
  assert(RescueStory.scene(team,"friends").some(t=>t.includes("Flamethrower")));
  assert(RescueStory.scene(team,"squareTour").some(t=>t.includes("Felicity Bank")));
}
{
  const story=RescueStory,s=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17,19],
    story:["Relic mail","Relic rumor","Shiftry","Team formation","Luminous Cave"]});
  for(const [,key] of RescueDirection.square[50])story.heard(s,key);
  assert.equal(story.pondTalk(s,"Whiscash"),"local3-4-0");
  story.heard(s,"local3-4-0");
  assert(story.relicNews(s));
  R.begin(s,27);R.endRun(s);
  assert(!story.relicNews(R.load(s)));
  assert(!story.squareTalk(s).some(row=>row[1].startsWith("square50-")));
}
{
  const s=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[17],marketDay:12,
    story:["Luminous Cave","Medicham","Lombre"],market:{seed:1,tier:3,sold:0}});
  const seen=new Set();
  for(let seed=1;seed<=4096&&seen.size<3;seed++){
    s.market.seed=seed;
    const roll=I.visitorRoll(s);
    const kind=roll()<1/256?(roll()<0.5?"food":"apple"):null;
    if(seen.has(kind))continue;
    seen.add(kind);
    for(const copy of [R.load(s),R.load(JSON.parse(JSON.stringify(s)))]){
      RescueRecords.enterSquare(copy,R.base);
      assert.equal(copy.records.squareGuest,kind);
      assert.equal(copy.records.nextSquareRoll,kind?16:13);
    }
  }
  assert.equal(seen.size,3);
}
