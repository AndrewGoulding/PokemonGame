"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const map=WORLD_MAPS.MushroomKingdom;
assert.equal(Kart.routes.length,40);
assert.equal(Kart.drivers.length,9);
assert.deepEqual(Kart.cups.slice(0,10).flatMap(c=>c.indices).sort((a,b)=>a-b),Kart.routes.map((_,i)=>i));
assert.deepEqual(Kart.cups.at(-1).indices,[0,1,2,3]);
// Offline canvases must get the same pixels as the regular PNGs.
function checkImage(name){
  const path="assets/kart/"+name,fs=require("node:fs");
  const png=fs.readFileSync(path);
  const document={currentScript:{}};
  require("node:vm").runInNewContext(fs.readFileSync(path+".js","utf8"),{document});
  assert(document.currentScript.image==="data:image/png;base64,"+png.toString("base64"),name);
  return png;
}
checkImage("drivers.png");
for(const [i,[,id]] of Kart.routes.entries()){
  const {size}=Kart.start(i,0,true).track;
  const png=checkImage("track_"+id+"_"+size+"x"+size+".png");
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
}
for(const sign of map.signs){
  assert(World.blockAt(map.name,sign.x,sign.y).collision);
  assert(!World.blockAt(map.name,sign.x,sign.y+(sign.y===6?1:-1)).collision);
}
assert(!World.blockAt("RealmHub",Kart.gate.x,Kart.gate.y-1).collision);
assert(World.blockAt("RealmHub",Kart.gate.x,Kart.gate.y).collision);
function drive(r){
  for(let frame=0;frame<16000&&!r.done;frame++){
    const target=r.track.at(r.d+Math.max(8,r.speed*.36));
    const a=Math.atan2(target.y-r.y,target.x-r.x)-r.angle;
    const error=Math.atan2(Math.sin(a),Math.cos(a))-r.motion.steer*.000082;
    const slow=Math.abs(error)>.36&&r.speed>25;
    Kart.tick(r,{use:!r.trial&&frame%30===1,a:!slow,brake:slow,left:error<-.055,right:error>.055});
  }
}

// Drive the RPG avatar around each course with actual left/right/gas/brake inputs.
// No position changes, waypoint snapping, or speed overrides in this test.
for(let i=0;i<Kart.routes.length;i++){
  const r=Kart.start(i,8,true);
  assert.equal(r.bots.length,0);
  assert.equal(r.uses,3);
  drive(r);
  assert(r.done&&r.lap===3,r.track.name);
  const time=r.clock;
  Kart.tick(r,{a:true});
  assert.equal(r.clock,time);
  const gp=Kart.start(i,8,false);
  assert.equal(gp.bots.length,7);
  assert.equal(gp.money.length,50);
  assert(gp.boxes.length>0);
  assert.equal(gp.motion.spec,KART_ROM.drivers[0]);
  Kart.tick(gp,{a:true});
  assert(gp.y<gp.safe.y);
}
const peach=Kart.cups[0].indices[0];
for(const id of [0,1,2,3,4,5,7,10,11,12]){
  const r=Kart.start(peach,8,false);
  r.item=id;r.uses=1;
  r.bots[0].item=5;r.bots[0].uses=1;
  Kart.tick(r,{use:true});
  if(id===7)assert(r.boost);
  else if(id===10)assert(r.star);
  else if(id===11)assert(r.ghost&&r.item===5);
  else if(id===12)assert(r.bots.every(b=>b.shrink));
  else assert(r.shots.length||r.bots.some(b=>b.hit));
}
const gp=Kart.start(peach,8,false);
gp.boxes[0].x=gp.x;gp.boxes[0].y=gp.y;
Kart.tick(gp,{});
assert.notEqual(gp.item,null);
const hazard=gp.hazards[0];
hazard.x=gp.x;hazard.y=gp.y;
Kart.tick(gp,{});
assert(gp.hit>0);
const r=Kart.start(peach,8,true);
for(let i=0;i<90;i++)Kart.tick(r,{a:true});
Kart.tick(r,{a:true,use:true});
assert(r.boost&&r.uses===2);
Kart.tick(r,{reset:true});
assert.equal(r.motion.velocity,0);
assert.equal(r.x,r.safe.x);
const p=Player.create("RACER");
p.location={...Kart.spawn};p.realms.area="hub";
Object.assign(p.flags,{kartTime0:42.91,kartWins:2,kartScore:31});
const saved=Player.load(JSON.parse(Player.serialize(p))).player;
assert.equal(saved.location.map,map.name);
assert.equal(saved.flags.kartTime0,42.91);
assert.equal(saved.flags.kartWins,2);
assert.equal(saved.flags.kartScore,31);
console.log("My Racer completed all 40 trials. GP starts, items, hazards and RPG saves passed.");

// Read both independent copies of the US cartridge's cup order. Slots
// 20–23 are not races. The two groups index different map banks.
const zip=require("node:fs").readFileSync("Mario Kart_ Super Circuit.zip");
const start=30+zip.readUInt16LE(26)+zip.readUInt16LE(28);
const rom=require("node:zlib").inflateRawSync(zip.subarray(start,start+zip.readUInt32LE(18)));
assert.equal(rom.toString("ascii",172,176),"AMKE");
for(const base of [0xe7464,0x331844]){
  for(const [cup,{indices}] of Kart.cups.slice(0,10).entries()){
    for(const [slot,index] of indices.entries()){
      const pos=(cup<5?cup:cup+1)*4+slot;
      const menu=rom.readUInt32LE(base+4*pos);
      const id=cup<5?menu+20:menu-32;
      assert.equal(+Kart.routes[index][1],id);
      const header=0x258000+rom.readUInt32LE(0x258000+id*4);
      assert.equal(rom[header+4],cup<5?2:1);
    }
  }
}
assert.deepEqual(Kart.cups[0].indices.map(i=>Kart.routes[i][0]),
  ["Peach Circuit","Shy Guy Beach","Riverside Park","Bowser Castle 1"]);
console.log("All 40 cup slots match both AMKE tables and the correct map banks.");

// Independently check the input tables, fixed-point scaling and velocity bands.
for(let i=0;i<8;i++){
  for(let cc=0;cc<3;cc++){
    const m=KartMotion.setup(i,cc);
    assert.equal(m.limit,rom.readInt32LE(0xebf58+4*i)+rom.readInt16LE(0xec7c0+2*cc));
    for(let band=0;band<16;band++){
      m.velocity=(band*64)<<16;
      const old=m.velocity;
      KartMotion.step(m,{a:true},64,64,false);
      if(old<(m.limit+66)*65536){
        const gas=rom.readInt16LE(0xebf78+i*32+2*band);
        assert.equal(m.velocity-old,gas*(cc===2?24:16)*256);
      }
    }
    m.velocity=512<<16;m.accel=0;
    KartMotion.step(m,{brake:true},64,0,false);
    assert.equal(m.velocity>>16,496);
    KartMotion.step(m,{left:true},64,0,false);
    assert.equal(m.steer,-rom.readInt16LE(0xec0d8+i*32+4));
  }
}
console.log("AMKE acceleration, speed limits, steering and braking passed.");
const m=KartMotion.setup(8);
m.velocity=800<<16;
KartMotion.step(m,{a:true},0x5a,0,false);
assert.equal(m.velocity>>16,776);
KartMotion.step(m,{a:true},0x40,0,"dash");
assert.equal(m.velocity>>16,826);
KartMotion.slide(m,1,7);
assert.equal(m.slip,-352);
KartMotion.slide(m,-1,7);
assert.equal(m.slip,288);
assert.deepEqual([0,4,5,20,21,36,37,64,99].map(KartMotion.coinBonus),
  [0,2,0,30,39,54,52.5,66,66]);

// Optional longer pass. Replay the same item draws on every run.
if(process.argv.includes("--gp")){
  const random=Math.random;
  try{
    for(let cc=0;cc<3;cc++){
      let seed=23;
      Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
      for(let i=0;i<40;i++){
        const race=Kart.start(i,8,false,cc);
        drive(race);
        assert(race.done,race.track.name+" class "+cc);
      }
    }
  }finally{Math.random=random;}
  console.log("My Racer completed all 120 GP course and engine class combinations.");
}
