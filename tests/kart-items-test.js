"use strict";
const assert=require("node:assert/strict");
global.window=global;
global.WORLD_MAPS={RealmHub:{signs:[]}};
for(const f of ["data/kart-rom","data/kart-lines","game/kart-motion","game/kart"])require("../"+f);
const reference=require("./fixtures/kart-items.json");
function race(){
  const r=Kart.start(Kart.cups[0].indices[0],0,false,0,42);
  Object.assign(r,{x:222,y:138,bots:[],boxes:[],money:[],hazards:[]});
  return r;
}
for(const [kind,keys,rows] of reference.flights){
  const r=race();
  r.item=kind;r.uses=1;
  Kart.tick(r,{use:true});
  assert.equal(r.trailing.y,140);
  for(const [i,row] of rows.entries()){
    Kart.tick(r,{brake:keys.includes(5),throwForward:keys.includes(4)});
    const s=r.shots[0];
    assert.deepEqual([Math.round(s.y*1024),s.z||0],row,'flight '+kind+' tick '+i);
  }
}
function shoot(r){
  r.shots.push({owner:r,kind:0,age:11,speed:768,angle:-Math.PI/2,x:r.x,y:r.y+.75,life:100});
}
for(let repeat=-1;repeat<reference.repeat.length;repeat++){
  const r=race();
  r.y=130.5;shoot(r);
  for(const [i,row] of reference.spin.entries()){
    if(i===repeat+1&&repeat>=0){
      r.y=130.5;shoot(r);
      Kart.tick(r,{});
      assert.equal(r.coins,reference.repeat[repeat],'repeat '+i);
      break;
    }
    Kart.tick(r,{});
    assert.deepEqual([Math.round(r.y*1024),r.crashAngle||0,r.crash?10:0,r.coins],row,'spin '+i);
  }
}
for(const [mask,rows] of reference.corners.entries()){
  const r=race();
  r.x=221.8;r.y=138.2;
  r.motion.travel=8192;r.motion.velocity=566*65536;
  r.track.tile=(x,y)=>x>=222&&y<138||x>=222&&(mask&1)||y<138&&(mask&2)?128:64;
  for(const row of rows){
    Kart.tick(r,{});
    assert.deepEqual([r.wall.x,r.wall.y],row);
  }
}
console.log("AMKE projectile positions, crash rotation, chained contacts and four wall corners matched.");

// A green shell comes back through its owner's lane. Homing shells
// break at the same wall instead of turning through it.
for(const kind of [0,2,4]){
  const r=race();
  r.track.tile=(x,y)=>y<134?128:64;
  r.item=kind;r.uses=1;
  Kart.tick(r,{use:true});
  Kart.tick(r,{});
  for(let i=0;i<11;i++)Kart.tick(r,{});
  assert.equal(r.hit,kind===0?71:0);
  assert.equal(r.shots.length,0);
}
for(const kind of [0,2,5]){
  const r=race();
  r.item=kind;r.uses=1;
  Kart.tick(r,{use:true,holdItem:true});
  for(let i=0;i<40;i++)Kart.tick(r,{holdItem:true});
  assert(r.trailing.held);
  r.shots.push({owner:{},kind:0,x:r.x,y:r.y+2.75,angle:-Math.PI/2,speed:768,age:12,life:20});
  Kart.tick(r,{holdItem:true});
  assert.equal(r.hit,0);
  assert.equal(r.trailing,null);
  assert.equal(r.shots.length,0);
}
for(const [engine,limit] of [1728,1856,2016].entries()){
  const r=race();
  r.engine=engine;r.item=2;r.uses=1;
  Kart.tick(r,{use:true});
  for(let i=0;i<23;i++)Kart.tick(r,{});
  assert.equal(r.shots[0].speed,limit);
}
console.log("Returning shells, shield interceptions and three engine speed limits passed.");
