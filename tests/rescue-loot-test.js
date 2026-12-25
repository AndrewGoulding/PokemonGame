"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,E=RescueFloor,I=RescueItems;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
assert.equal(RescueLoot.length,178);
const ids=new Set();
for(const [index,table] of RescueLoot.entries()){
  let catStart=0;
  for(const [category,catEnd] of table.categories){
    let itemStart=0;
    for(const [id,end] of table.choices[category]){
      ids.add(id);
      for(const rolls of [[catStart,itemStart],[catEnd-1,end-1]]){
        assert.equal(E.rollItem(index,n=>{
          assert.equal(n,10000);
          return rolls.shift();
        }),id===105?0:id);
        assert.equal(rolls.length,0);
      }
      itemStart=end;
    }
    assert.equal(itemStart,10000);
    catStart=catEnd;
  }
  assert.equal(catStart,10000);
}
assert.equal(ids.size,202);
for(const id of ids){
  if(id===105)continue;
  const s=R.load();
  assert(I.catalog.includes(id));
  I.receive(s,id);
  const saved=reload(s);
  assert.equal(I.quantity(saved,id),1,"save item "+id);
  assert.equal(R.itemCount(saved),1);
  if(RescueCombat.items[id].sell){
    assert(I.trade(saved,id,true));
    assert.equal(R.itemCount(saved),0);
  }
}
const s=R.load();
R.begin(s,27);
s.run.seed=234;
s.run.mapparam=1;
R.install(s.run,s);
const old=R.floor;
const copy=reload(s);
R.install(copy.run,copy);
assert.deepEqual(R.floor,old);
R.advance(copy);
assert.equal(copy.run.mapparam,2);
const f=R.floor;
assert.equal(f.params.buried_item_idx,81);
const allowed=Object.values(RescueLoot[81].choices).flatMap(rows=>rows.map(([id])=>id===105?0:id));
const buried=Object.keys(f.loot).filter(k=>!f.tiles[k]);
assert(buried.length>0);
if(f.layout==="b24e")assert(buried.length>=f.params.buried_item_density-2&&buried.length<f.params.buried_item_density+2);
else assert.equal(buried.length,f.params.buried_item_density);
for(const k of buried)assert(allowed.includes(f.loot[k]));
const tile=+buried[0];
R.dig(copy,tile);
assert(E.collect(copy,f,tile));
const snapshot=reload(copy);
R.install(snapshot.run,snapshot);
assert(!Object.hasOwn(R.floor.loot,tile));
assert.equal(R.floor.tiles[tile],2);
console.log("All 178 loot tables, 202 item IDs, buried pickups and save migration passed.");
