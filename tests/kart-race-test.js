"use strict";
const assert=require("node:assert/strict");
global.window=global;
global.WORLD_MAPS={RealmHub:{signs:[]}};
for(const file of ["data/kart-rom","data/kart-lines","game/kart-motion","game/kart","ui/kart"])require("../"+file);
const peach=Kart.cups[0].indices[0];
for(const tile of [0x20,0x22,0x24,0x26,0x28]){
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
