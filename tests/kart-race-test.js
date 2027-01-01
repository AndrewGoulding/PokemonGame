"use strict";
const assert=require("node:assert/strict");
global.window=global;
global.WORLD_MAPS={RealmHub:{signs:[]}};
for(const file of ["data/kart-rom","data/kart-lines","game/kart-motion","game/kart","ui/kart"])require("../"+file);
const peach=Kart.cups[0].indices[0];
for(const tile of [0x20,0x24,0x26]){
  const r=Kart.start(peach,8,false,1,923),b=r.bots[0];
  r.bots=[b];
  const terrain=r.track.tile;
  r.track.tile=(x,y)=>x===b.x&&y===b.y?tile:terrain(x,y);
  Kart.tick(r,{});
  assert.equal(b.rescue.tile,tile);
  r.track.tile=terrain;
  const {x,y}=b.rescue,lap=b.crossings;
  b.item=7;b.uses=1;
  r.item=12;r.uses=1;
  Kart.tick(r,{use:true});
  assert(!b.shrink);
  for(let i=0;i<600&&b.rescue;i++)Kart.tick(r,{});
  assert(!b.rescue);
  assert.deepEqual([b.x,b.y,b.crossings,b.item,r.coins],[x,y,lap,7,5]);
  for(let i=0;i<25;i++)Kart.tick(r,{});
  assert(Math.hypot(b.x-x,b.y-y)>0);
}
{
  // A rival must slide along a barrier without tunneling through it.
  const r=Kart.start(peach,8,false,1,923),b=r.bots[0];
  r.bots=[b];
  const {x,y}=b;
  r.track.tile=(px,py)=>px>x+.25?0x80:0x40;
  b.rebound={dx:.5,dy:-.5};b.bump=4;
  Kart.tick(r,{});
  assert.deepEqual([b.x,b.y],[x,y-.5]);
}
{
  const r=Kart.start(peach,8,false,1,923),[winner,late]=r.bots;
  r.bots=[winner,late];
  winner.finish=1;winner.d=0;
  r.item=4;r.uses=1;
  winner.d=3*r.track.length;
  late.d=r.d+10;
  Kart.tick(r,{use:true});
  assert(r.shots[0].held);
  Kart.tick(r,{});
  assert.equal(r.shots[0].target,late);
  late.ghost=60;
  Kart.tick(r,{});
  assert.equal(r.shots[0].target,null);
  r.frames=100;r.crossings=2;r.y=r.track.raw.finish;
  r.motion.velocity=512*65536;
  Kart.tick(r,{});
  assert(r.done);
  assert.equal(r.rank,2);
  late.d=4*r.track.length;
  assert.deepEqual(Kart.standings(r).map(k=>k.id),[winner.id,r.id,late.id]);
}
{
  const r=Kart.start(peach,8,true),clock=KartScreen.raceClock(r,()=>{},0);
  const t=1000/Kart.hz;
  for(let i=1;i<=Kart.gridFrames+1;i++)clock.advance(i*t);
  for(const [index,type] of ["keydown","keyup"].entries()){
    clock.key({key:"ArrowUp",timeStamp:(Kart.gridFrames+1.1)*t+index,type,stopImmediatePropagation(){},preventDefault(){}});
  }
  clock.advance((Kart.gridFrames+4)*t);
  assert.equal(r.uses,2);
}
console.log("CPU rescues, finish order and sub-frame item taps passed.");

// Reproduce controlled GP snapshots from tools/capture-kart-rivals.py.
const reference=require("./fixtures/kart-rivals.json");
assert.equal(reference.grids.length,24);
for(const [engine,driver,clock,ids] of reference.grids){
  assert.equal(clock,611);
  assert.deepEqual(Kart.start(peach,driver,false,engine,0).bots.map(b=>b.id),ids);
}
for(const [engine,index,coins,duration] of reference.stars){
  const r=Kart.start(peach,0,false,engine,1),b=r.bots[7-(index||1)];
  const victim=index?b:r;
  r.bots=[b];
  b.x=r.x+1;b.y=r.y;
  (index?r:b).star=200;
  Kart.tick(r,{});
  assert.equal(victim.coins,coins);
  assert.equal(victim.hit,duration);
  (index?r:b).star=0;
  for(let i=1;i<duration;i++)Kart.tick(r,{});
  assert.equal(victim.hit,1);
  Kart.tick(r,{});
  assert.equal(victim.hit,0);
}
for(const [engine,item,delay,held,aim] of reference.items){
  const r=Kart.start(peach,0,false,engine,1),b=r.bots[0];
  b.item=item;b.uses=1;b.crossings=1;
  r.frames=(7*(256>>engine)+8*(256>>engine)-612);
  Kart.tick(r,{});
  assert.deepEqual([r.itemWait,b.item===null?0:4096+b.item,b.aimItem?.remaining||0],
    [delay,held,aim],"engine "+engine+" item "+item);
}
for(const [i,rows] of reference.falls.entries()){
  const r=Kart.start(peach,0,false,0,1),b=r.bots.at(-1);
  r.bots=[b];b.x=222;b.y=138;
  const original=r.track.tile;
  r.track.tile=(x,y)=>x>=218&&x<228&&y>=130&&y<144?32+2*i:original(x,y);
  for(const [tick,row] of rows.entries()){
    Kart.tick(r,{});
    const state=b.swimming?4:b.waterExit?1:b.rescue?({32:2,36:3,38:5})[b.rescue.tile]:0;
    assert.deepEqual([b.y*1024,b.air,state],row,"terrain "+i+" frame "+(tick+1));
  }
}
console.log("AMKE grids, Star contacts, item decisions and rival recovery samples passed.");
// +17a (inventory) and +18c (held shell) are independent. Give the
// first rival priority 13 as in the second 50cc controlled item probe.
for(const refill of [false,true]){
  const r=Kart.start(peach,0,false,0,1),b=r.bots[0];
  b.priority=13;b.item=0;b.uses=1;b.crossings=1;
  r.frames=1792-612;
  r.boxes=[];
  Kart.tick(r,{});
  assert.equal(r.itemWait,510);
  assert.equal(b.item,null);
  const held=b.trailing;
  assert(held.held&&r.shots.includes(held));
  if(refill)b.wait=100;
  for(let i=0;i<48;i++)Kart.tick(r,{});
  assert.equal(r.itemWait,468);
  assert.equal(b.aimItem.remaining,refill?0:48);
  assert(held.held);
  Kart.tick(r,{});
  assert.equal(held.held,!refill);
  assert.equal(r.shots.length,1);
}
// The difficulty bands are relative to the top opponent, independent
// of the player's instantaneous driving position.
for(const [lead,band] of [[-1,0],[2,0],[3,1],[8,1],[9,2]]){
  const s=Kart.start(peach,0,false,1,1,[10+lead,10],2);
  assert.equal(s.difficulty,band);
  assert.equal(s.bots.find(b=>b.id===1).priority,12);
}
{
  const s=Kart.start(peach,8,false,2,1);
  assert.deepEqual(s.bots.map(b=>b.id),reference.grids[0][3]);
  s.item=10;s.uses=1;
  Kart.tick(s,{use:true});
  assert.equal(s.star,372);
}
console.log("CPU held items, release timing, cup score bands and trainer grid passed.");
