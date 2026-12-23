"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
const p = Player.create("RED", 0);
p.party = [Party.create("Mew", 50)];
p.location = {map:"Route1", x:10, y:6};
const unseen = DexNav.scan(p,false);
assert.equal(unseen.length,new Set(unseen.map(e=>e.species)).size);
assert(DexNav.search(p,unseen[0],false));
Player.markCaught(p,unseen[0].species);
const [entry] = DexNav.scan(p,false);
assert(entry.seen && entry.caught);
assert(DexNav.search(p,entry,false,()=>true));
function track() {
  assert.equal(DexNav.search(p,entry,false,null,()=>0),null);
  const target = DexNav.session(p).target;
  assert(World.isGrass(World.blockAt("Route1",target.x,target.y)));
  Object.assign(p.location,{x:target.x,y:target.y});
  return target;
}
const pending = track();
p.location.x += 15;
for (let i=0;i<100;i++) assert.equal(DexNav.step(p,"bike",true),null);
assert.equal(DexNav.session(p).target,pending);
p.location.x = pending.x;
assert.equal(DexNav.step(p,"walk",true).mon,pending.mon);
DexNav.reset(p);
delete p.flags.dexNav;
assert.equal(DexNav.level(p,entry.species),0);
for (const outcome of ["won","caught","fled"]) {
  const target = track();
  const ev = DexNav.step(p,"walk",false);
  assert.equal(ev.mon,target.mon);
  assert.equal(ev.mon.species,entry.species);
  assert.equal(ev.mon.hp,Party.maxHp(ev.mon));
  assert(!DexNav.session(p).target);
  DexNav.finish(p,outcome,true);
  assert.equal(DexNav.session(p).chain,{won:1,caught:2,fled:0}[outcome]);
}
track();
const loaded = Player.load(JSON.parse(Player.serialize(p))).player;
assert.equal(DexNav.level(loaded,entry.species),3);
assert(!DexNav.session(loaded).target);
p.location.map="PalletTown";
DexNav.onMap(p,"PalletTown");
assert(!DexNav.active(p));
assert.equal(DexNav.step(p),null);
p.location.map="Route1";
assert(DexNav.active(p));
DexNav.reset(p);
for (const [map, area] of Object.entries(WORLD_MAPS)) {
  p.location = {map,x:1,y:1};
  for (const surf of [false,true]) {
    if (!(surf ? area.water : area.wild)) continue;
    for (const e of DexNav.scan(p,surf)) {
      for (const slot of e.slots) assert(Number.isFinite(slot.min+slot.max), map);
    }
  }
}
p.location={map:"Route207",x:2,y:2};
const land = DexNav.scan(p,false);
assert(land.some(e=>e.species==="Stantler"));
Player.addItem(p,"poke-radar",1);
assert.deepEqual(DexNav.scan(p,false),land);
p.flags.dexNavRegistered={group:2,species:"Stantler"};
const migrated=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(migrated.flags.dexNavRegistered,{group:1,species:"Stantler"});
p.location={map:"Route211",x:5,y:15};
assert(DexNav.scan(p,false).some(e=>e.species==="Tyrogue"));
p.location.x=50;
assert(!DexNav.scan(p,false).some(e=>e.species==="Tyrogue"));
const johto = WORLD_MAPS.Route41.water.slots[1];
assert.deepEqual(World.slotLevels(johto,"Tentacool"),{min:10,max:20});
assert.deepEqual(World.slotLevels(johto,"Tentacruel"),{min:15,max:25});
// Fishing uses the local rod tables and never arms a walking target.
p.location={map:"PalletTown",x:8,y:16};
const fishEntry = species => DexNav.fishing(p).find(e=>e.species===species);
const unseenFish = fishEntry("Magikarp");
assert.equal(DexNav.cast(p,unseenFish),null);
Player.markSeen(p,"Slowpoke");
assert.equal(fishEntry("Slowpoke").required,10);
assert.equal(DexNav.cast(p,fishEntry("Slowpoke")),null);
p.flags.fishingXp=Fishing.LEVELS[9];
const chosen=fishEntry("Slowpoke");
assert.equal(chosen.group,DexNav.FISHING);
const bite=DexNav.cast(p,chosen,()=>0);
assert.equal(bite.rod,"super-rod");
assert.equal(bite.xp,20);
assert(!DexNav.session(p).target);
assert.equal(DexNav.level(p,"Slowpoke"),0);
for(let i=0;i<6;i++){
  const caught=DexNav.land(p,bite,()=>0);
  assert.equal(caught.species,"Slowpoke");
  assert.equal(caught.level,bite.min+Math.floor(i/5));
  assert.equal(DexNav.level(p,"Slowpoke"),i+1);
  DexNav.finish(p,i%2?"caught":"won",true);
  assert.equal(DexNav.session(p).chain,i+1);
}
p.flags.dexNavRegistered={group:DexNav.FISHING,species:"Slowpoke"};
const savedFish=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(savedFish.flags.dexNavRegistered,p.flags.dexNavRegistered);
assert.equal(DexNav.level(savedFish,"Slowpoke"),6);
assert(!DexNav.active(savedFish));
DexNav.reset(p);
p.flags.fishingXp=0;
for (const [map,species] of [["Route24","Squirtle"],["Route119","Feebas"],["MtCoronet","Feebas"]]) {
  p.location.map=map;
  Player.markSeen(p,species);
  const special=DexNav.cast(p,fishEntry(species));
  assert.equal(special.species,species);
  assert.equal(special.xp,10);
}
for(const [name,area] of Object.entries(WORLD_MAPS)){
  if(!area.fishing)continue;
  p.location.map=name;
  const entries=DexNav.fishing(p);
  assert.equal(entries.length,new Set(entries.map(e=>e.species)).size,name);
  for(const row of Fishing.pool(name,100)){
    assert(entries.some(e=>e.species===row.species),name+" "+row.species);
  }
}
console.log("DexNav rod unlocks, special encounters, tracking and fishing chains passed");
const sea = WORLD_MAPS.Route21_North || WORLD_MAPS.Route19;
assert(sea?.water);
for (let y=1;y<sea.height;y++) {
  for (let x=1;x<sea.width;x++) {
    if (!World.isSurfable(World.blockAt(sea.name,x,y).behavior)) continue;
    p.location={map:sea.name,x,y};
    const [fish]=DexNav.scan(p,true);
    Player.markSeen(p,fish.species);
    if (DexNav.search(p,DexNav.scan(p,true)[0],true)) continue;
    const t=DexNav.session(p).target;
    assert(World.isSurfable(World.blockAt(sea.name,t.x,t.y).behavior));
    DexNav.reset(p);
    assert(!DexNav.session(p).target);
    console.log("DexNav land, water, search levels, chains and saves passed");
    return;
  }
}
assert.fail("No water target");
