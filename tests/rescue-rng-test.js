"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,G=RescueGuard,Q=RescueRng;
// Original B24E Thumb execution via Unicorn, seed entry points 0x8408c,
// 0x840a4, 0x840d8, 0x84100. Each row ends with the live state in RAM.
for(const [seed,floors,draws,end] of [
  [0,[11492697,1388455,3621797,2853861],[7,42,1,13,943,2665],1144855619],
  [0x12345678,[5123633,8540693,4300187,3843693],[1,14,16,73,790,9534],4095056347],
  [0xffffffff,[67495,3616441,1056135,10333579],[6,14,10,29,15,5174],2222577793]
]){
  assert.deepEqual([1,2,3,4].map(i=>Q.floorSeed(seed,i)),floors);
  const r={rng:floors[0]};
  assert.deepEqual([8,56,32,100,1000,10000].map(n=>Q.int(r,n)),draws);
  assert.equal(Q.range(r,8,8),8);
  assert.equal(r.rng,end);
  assert.equal(Q.range(r,10,3),Q.range({rng:end},3,10));
}
// 0x7b920 and 0x7b2d8 with synthetic room, junction and walkability
// accessors. Eight directions per fixture, '-' means wait.
const ds=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];
const fixtures=[
  ["corridor", 0, 1, "--------", 1566083942],
  ["corridor", 0, 43, "--------", 2917100024],
  ["corridor", 0, 98765, "--------", 3918169314],
  ["corridor", 1, 1, "00000000", 1],
  ["corridor", 1, 43, "00000000", 43],
  ["corridor", 1, 98765, "00000000", 98765],
  ["corridor", 4, 1, "22222222", 1],
  ["corridor", 4, 43, "22222222", 43],
  ["corridor", 4, 98765, "22222222", 98765],
  ["corridor", 5, 1, "02222000", 1],
  ["corridor", 5, 43, "02222000", 43],
  ["corridor", 5, 98765, "02222000", 98765],
  ["corridor", 17, 1, "00444400", 1],
  ["corridor", 17, 43, "00444400", 43],
  ["corridor", 17, 98765, "00444400", 98765],
  ["corridor", 21, 1, "22222242", 1566083942],
  ["corridor", 21, 43, "04444444", 2917100024],
  ["corridor", 21, 98765, "00002000", 3918169314],
  ["corridor", 68, 1, "22226666", 1],
  ["corridor", 68, 43, "22226666", 43],
  ["corridor", 68, 98765, "22226666", 98765],
  ["corridor", 69, 1, "22222202", 1566083942],
  ["corridor", 69, 43, "66066666", 2917100024],
  ["corridor", 69, 98765, "00006000", 3918169314],
  ["corridor", 81, 1, "04444444", 1566083942],
  ["corridor", 81, 43, "66466666", 2917100024],
  ["corridor", 81, 98765, "00006000", 3918169314],
  ["corridor", 84, 1, "22222242", 1566083942],
  ["corridor", 84, 43, "66466666", 2917100024],
  ["corridor", 84, 98765, "66266666", 3918169314],
  ["corridor", 85, 1, "22222242", 1566083942],
  ["corridor", 85, 43, "66466666", 2917100024],
  ["corridor", 85, 98765, "00006000", 3918169314],
  ["corridor", 255, 1, "01234567", 1],
  ["corridor", 255, 43, "01234567", 43],
  ["corridor", 255, 98765, "01234567", 98765],
  ["corridor", 7, 1, "01222000", 1],
  ["corridor", 7, 43, "01222000", 43],
  ["corridor", 7, 98765, "01222000", 98765],
  ["corridor", 28, 1, "22234442", 1],
  ["corridor", 28, 43, "22234442", 43],
  ["corridor", 28, 98765, "22234442", 98765],
  ["corridor", 112, 1, "64444566", 1],
  ["corridor", 112, 43, "64444566", 43],
  ["corridor", 112, 98765, "64444566", 98765],
  ["corridor", 193, 1, "00066667", 1],
  ["corridor", 193, 43, "00066667", 43],
  ["corridor", 193, 98765, "00066667", 98765],
  ["random", 0, 1, "--------", 1566083942],
  ["random", 0, 43, "--------", 2917100024],
  ["random", 0, 98765, "--------", 3918169314],
  ["random", 1, 1, "--------", 1566083942],
  ["random", 1, 43, "--------", 2917100024],
  ["random", 1, 98765, "00000000", 3918169314],
  ["random", 4, 1, "22222222", 1566083942],
  ["random", 4, 43, "--------", 2917100024],
  ["random", 4, 98765, "--------", 3918169314],
  ["random", 5, 1, "22222222", 1566083942],
  ["random", 5, 43, "--------", 2917100024],
  ["random", 5, 98765, "00000000", 3918169314],
  ["random", 17, 1, "--------", 1566083942],
  ["random", 17, 43, "44444444", 2917100024],
  ["random", 17, 98765, "00000000", 3918169314],
  ["random", 21, 1, "22222222", 1566083942],
  ["random", 21, 43, "44444444", 2917100024],
  ["random", 21, 98765, "00000000", 3918169314],
  ["random", 68, 1, "22222222", 1566083942],
  ["random", 68, 43, "66666666", 2917100024],
  ["random", 68, 98765, "66666666", 3918169314],
  ["random", 69, 1, "22222222", 1566083942],
  ["random", 69, 43, "66666666", 2917100024],
  ["random", 69, 98765, "00000000", 3918169314],
  ["random", 81, 1, "--------", 1566083942],
  ["random", 81, 43, "66666666", 2917100024],
  ["random", 81, 98765, "00000000", 3918169314],
  ["random", 84, 1, "22222222", 1566083942],
  ["random", 84, 43, "66666666", 2917100024],
  ["random", 84, 98765, "66666666", 3918169314],
  ["random", 85, 1, "22222222", 1566083942],
  ["random", 85, 43, "66666666", 2917100024],
  ["random", 85, 98765, "00000000", 3918169314],
  ["random", 255, 1, "22222222", 1566083942],
  ["random", 255, 43, "55555555", 2917100024],
  ["random", 255, 98765, "77777777", 3918169314],
  ["random", 7, 1, "22222222", 1566083942],
  ["random", 7, 43, "--------", 2917100024],
  ["random", 7, 98765, "00000000", 3918169314],
  ["random", 28, 1, "22222222", 1566083942],
  ["random", 28, 43, "44444444", 2917100024],
  ["random", 28, 98765, "--------", 3918169314],
  ["random", 112, 1, "--------", 1566083942],
  ["random", 112, 43, "55555555", 2917100024],
  ["random", 112, 98765, "66666666", 3918169314],
  ["random", 193, 1, "--------", 1566083942],
  ["random", 193, 43, "66666666", 2917100024],
  ["random", 193, 98765, "77777777", 3918169314],
  ["chase", 0, 1, "--------", 1],
  ["chase", 0, 43, "--------", 43],
  ["chase", 0, 98765, "--------", 98765],
  ["chase", 1, 1, "00-----0", 1],
  ["chase", 1, 43, "00-----0", 43],
  ["chase", 1, 98765, "00-----0", 98765],
  ["chase", 4, 1, "-222----", 1],
  ["chase", 4, 43, "-222----", 43],
  ["chase", 4, 98765, "-222----", 98765],
  ["chase", 5, 1, "0222---0", 1],
  ["chase", 5, 43, "0222---0", 43],
  ["chase", 5, 98765, "0222---0", 98765],
  ["chase", 17, 1, "00-444-0", 1],
  ["chase", 17, 43, "00-444-0", 43],
  ["chase", 17, 98765, "00-444-0", 98765],
  ["chase", 21, 1, "022444-0", 1],
  ["chase", 21, 43, "022444-0", 43],
  ["chase", 21, 98765, "022444-0", 98765],
  ["chase", 68, 1, "-222-666", 1],
  ["chase", 68, 43, "-222-666", 43],
  ["chase", 68, 98765, "-222-666", 98765],
  ["chase", 69, 1, "0222-660", 1],
  ["chase", 69, 43, "0222-660", 43],
  ["chase", 69, 98765, "0222-660", 98765],
  ["chase", 81, 1, "00-44660", 1],
  ["chase", 81, 43, "00-44660", 43],
  ["chase", 81, 98765, "00-44660", 98765],
  ["chase", 84, 1, "-2244666", 1],
  ["chase", 84, 43, "-2244666", 43],
  ["chase", 84, 98765, "-2244666", 98765],
  ["chase", 85, 1, "02244660", 1],
  ["chase", 85, 43, "02244660", 43],
  ["chase", 85, 98765, "02244660", 98765],
  ["chase", 255, 1, "01234567", 1],
  ["chase", 255, 43, "01234567", 43],
  ["chase", 255, 98765, "01234567", 98765],
  ["chase", 7, 1, "0122---0", 1],
  ["chase", 7, 43, "0122---0", 43],
  ["chase", 7, 98765, "0122---0", 98765],
  ["chase", 28, 1, "-22344--", 1],
  ["chase", 28, 43, "-22344--", 43],
  ["chase", 28, 98765, "-22344--", 98765],
  ["chase", 112, 1, "---44566", 1],
  ["chase", 112, 43, "---44566", 43],
  ["chase", 112, 98765, "---44566", 98765],
  ["chase", 193, 1, "00---667", 1],
  ["chase", 193, 43, "00---667", 43],
  ["chase", 193, 98765, "00---667", 98765],
  ["door", 1, 1, "00000000", 3450696532],
  ["door", 1, 43, "00000000", 4116752598],
  ["door", 1, 98765, "00000000", 1216242160],
];
for(const [kind,mask,seed,expected,end] of fixtures)for(let face=0;face<8;face++){
  const f={width:9,height:9,tiles:Array(81).fill(0),rooms:Array(81).fill(0)},r={rng:seed};
  const u={x:4,y:4,hp:1,side:1,facing:face,moveRandomly:kind==="random"};
  f.rooms[40]=kind==="corridor"?0:1;f.tiles[40]=1;
  ds.forEach(([x,y],d)=>{
    if(!(mask&(1<<d)))return;
    const k=40+x+y*9;
    f.tiles[k]=kind==="door"&&y===1?2:1;
    f.rooms[k]=f.tiles[k]===1?1:0;
  });
  const [x,y]=ds[face],v={name:"Hero",x:4+x*3,y:4+y*3,hp:1,side:0};
  const p=G.move(f,[v,u],u,kind==="chase"?v:null,Q.stream(r));
  assert.deepEqual([p?String(G.direction(u,p)):"-",r.rng],[expected[face],end],JSON.stringify({kind,mask,seed,face}));
}
const f={width:9,height:9,tiles:Array(81).fill(2),rooms:Array(81).fill(0)};
const u={x:3,y:4,side:1,hp:1,moveRandomly:true},v={x:5,y:4,name:"Hero",hp:1,side:0};
const noDraw=()=>assert.fail("Unexpected roll");
assert.deepEqual(G.move(f,[v,u],u,v,noDraw),{x:4,y:4});
assert.equal(u.moveRandomly,false);
G.remember(f,v);v.x=6;
assert(!G.sees(f,u,v));
assert.deepEqual(G.move(f,[v,u],u,null,noDraw),{x:4,y:4});
f.tiles[40]=0;
assert(!G.sees(f,u,{x:5,y:4}));
const s=R.load();R.begin(s,1);
const r=s.run;
r.seed=0x12345678;delete r.rng;
const loc=R.install(r,s);
const after=r.rng;
assert.notEqual(after,Q.floorSeed(r.seed,1));
RescueItems.destination({realms:{rescue:s},location:loc});
assert.notEqual(r.rng,after);
const copy=R.load(JSON.parse(JSON.stringify(s)));
R.install(copy.run,copy);
assert.equal(copy.run.rng,r.rng);
assert.equal(Q.int(copy.run,1000),Q.int(r,1000));
R.advance(s);R.advance(copy);
assert.equal(copy.run.rng,r.rng);
console.log(fixtures.length*8,"ROM movement comparisons, seed vectors, pursuit memory and save replay passed.");
