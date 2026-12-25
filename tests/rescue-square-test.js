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
