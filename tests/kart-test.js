"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const map=WORLD_MAPS.MushroomKingdom;
for(const sign of map.signs){
  assert(World.blockAt(map.name,sign.x,sign.y).collision);
  assert(!World.blockAt(map.name,sign.x,sign.y+(sign.y===6?1:-1)).collision);
}
assert(!World.blockAt("RealmHub",Kart.gate.x,Kart.gate.y-1).collision);
assert(World.blockAt("RealmHub",Kart.gate.x,Kart.gate.y).collision);
for(let i=0;i<Kart.routes.length;i++){
  for(const trial of [true,false]){
    const r=Kart.start(i,i,trial);
    assert.equal(r.bots.length,trial?0:3);
    let picked=false;
    for(let frame=0;frame<12000&&!r.done;frame++){
      const a=r.track.at(r.d),b=r.track.at(r.d+10);
      assert(a.x>=0&&a.x<256&&a.y>=0&&a.y<256);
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
const r=Kart.start(0,0,false);
for(let i=0;i<90;i++)Kart.tick(r,{a:true},1/60);
for(let i=0;i<35;i++)Kart.tick(r,{a:true,b:true,right:i<18,left:i>=18},1/60);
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
console.log("Race gates, four courses in both modes, drift, boosts, finish order and save reload passed.");
