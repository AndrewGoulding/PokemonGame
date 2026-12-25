"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const map=WORLD_MAPS.MushroomKingdom;
assert.equal(Kart.routes.length,40);
assert.equal(Kart.drivers.length,9);
assert.deepEqual(Kart.cups.slice(0,10).flatMap(c=>c.indices).sort((a,b)=>a-b),Kart.routes.map((_,i)=>i));
assert.deepEqual(Kart.cups.at(-1).indices,[0,1,2,3]);
for(const [i,[,id]] of Kart.routes.entries()){
  const {size}=Kart.start(i,0,true).track;
  const png=require("node:fs").readFileSync("assets/kart/track_"+id+"_"+size+"x"+size+".png");
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
}
for(const sign of map.signs){
  assert(World.blockAt(map.name,sign.x,sign.y).collision);
  assert(!World.blockAt(map.name,sign.x,sign.y+(sign.y===6?1:-1)).collision);
}
assert(!World.blockAt("RealmHub",Kart.gate.x,Kart.gate.y-1).collision);
assert(World.blockAt("RealmHub",Kart.gate.x,Kart.gate.y).collision);
for(let i=0;i<Kart.routes.length;i++){
  for(const trial of [true,false]){
    const r=Kart.start(i,i%Kart.drivers.length,trial);
    assert.equal(r.bots.length,trial?0:7);
    let picked=false;
    for(let frame=0;frame<26000&&!r.done;frame++){
      const a=r.track.at(r.d),b=r.track.at(r.d+10);
      assert(a.x>=0&&a.x<r.track.size/4&&a.y>=0&&a.y<r.track.size/4);
      const turn=Math.sin(b.angle-a.angle)*40-r.lane*3-r.slide*.5;
      Kart.tick(r,{a:true,right:turn>4,left:turn< -4,use:true},1/60);
      picked ||= r.boost>0;
    }
    assert(r.done&&picked&&r.lap===3);
    assert.equal(r.rank,1);
    const time=r.clock;
    Kart.tick(r,{a:true},1);
    assert.equal(r.clock,time);
  }
}
const r=Kart.start(0,0,true);
for(let i=0;i<90;i++)Kart.tick(r,{a:true},1/60);
for(let i=0;i<35;i++)Kart.tick(r,{a:true,b:true,left:i<18,right:i>=18},1/60);
assert(r.charge>=.75);
Kart.tick(r,{a:true},1/60);
assert(r.boost>0&&r.charge===0);
const p=Player.create("RACER");
p.location={...Kart.spawn};p.realms.area="hub";
Object.assign(p.flags,{kartTime0:42.91,kartWins:2,kartScore:31});
const saved=Player.load(JSON.parse(Player.serialize(p))).player;
assert.equal(saved.location.map,map.name);
assert.equal(saved.flags.kartTime0,42.91);
assert.equal(saved.flags.kartWins,2);
assert.equal(saved.flags.kartScore,31);
console.log("Race gates, 40 courses in both modes, drift, boosts, finish order and save reload passed.");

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
