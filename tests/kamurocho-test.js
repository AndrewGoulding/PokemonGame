"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();

const fs=require("node:fs"),path=require("node:path");
function pngSize(file){
  const png=fs.readFileSync(path.join(__dirname,"../assets",file));
  return [png.readUInt32BE(16),png.readUInt32BE(20)];
}
assert(KAMUROCHO.cast.youda);
assert(KAMUROCHO.cast.reina);
assert(KAMUROCHO.cast.sera);
assert(KAMUROCHO.cast.sagawa);
assert(KAMUROCHO.cast.nishitani);
assert(KAMUROCHO.cast.lee);
assert(KAMUROCHO.cast.kazama);
assert(Object.keys(KAMUROCHO.cast).length >= 21);
for(const [id,{look,picture}] of Object.entries(KAMUROCHO.cast)){
  assert.equal(WORLD_SPRITES[look.sprite],look);
  assert.deepEqual(pngSize("world/sprites/"+look.sprite+".png"),[look.width*look.frames,look.height]);
  const fighter=Ultimax.yakuza(id,5,picture);
  assert.equal(pngSize("kamurocho/people/"+fighter.picture+".png")[1],84);
}

const p=Player.create("RED");
assert(!Realms.enter(p,"kamurocho"));
assert(Realms.enter(p,"hub"));
assert(Realms.enter(p,"kamurocho"));
assert(!Realms.enter(p,"duel"));
for(const loc of [KAMUROCHO.sewer,KAMUROCHO.street]){
  p.location={...loc};
  const restored=Player.load(JSON.parse(Player.serialize(p))).player;
  assert.deepEqual(restored.location,loc);
  assert.equal(restored.realms.area,"kamurocho");
  const m=WORLD_MAPS[loc.map],index=({x,y})=>x+y*m.width;
  const occupied=new Set(m.people.map(index));
  const seen=new Set([index(loc)]);
  assert(!m.collision[index(loc)]);
  for(const i of seen){
    const pos={map:m.name,x:i%m.width,y:Math.floor(i/m.width)};
    for(const dir in World.DIRS){
      const step=World.step(pos,dir);
      if(step.ok && !occupied.has(index(step)))seen.add(index(step));
    }
  }
  for(const [i,c] of m.collision.entries())if(!c&&!occupied.has(i))assert(seen.has(i),m.name+" unreachable "+i);
  for(const s of [...m.people,...m.signs]){
    assert([1,-1,m.width,-m.width].some(d=>seen.has(index(s)+d)),s.text||s.script);
  }
}
for(const name of KAMUROCHO.names.slice(1))assert(WORLD_MAPS.Kamurocho.signs.some(s=>s.text===name),name);
assert(Realms.enter(p,"hub"));
console.log("Both Kamurocho maps, saves, walkable tiles and 38 landmarks passed.");

const streetAt=KAMUROCHO.streetAt;
for(const [x,y,label] of [
  [100,100,"Tenkaichi Street"],[100,89,"Tenkaichi Street"],[100,102,"Showa Street"],
  [116,91,"Nakamichi Street"],[137,88,"Pink Street"],[151,85,"Senryo Avenue"],
  [116,68,"Taihei Boulevard"],[114,37,"Shichifuku Street"],[159,51,"Champion District"],
  [134,21,"West Park"],[99,100,null]
])assert.equal(streetAt(x-72,y),label);
const city=WORLD_MAPS.Kamurocho;
for(const [i,blocked] of city.collision.entries()){
  if(!blocked)assert(streetAt(i%city.width,Math.floor(i/city.width)),"Unlabelled street at "+i);
}
