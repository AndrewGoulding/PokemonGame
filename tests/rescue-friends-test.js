"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
require("./browser/lib").loadHeadless();
const p=Player.create("ASH"),s=p.realms.rescue;
Object.assign(s,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2]});
p.realms.area="hub";
const {areas,home,owned,residents,recruit}=RescueFriends;
assert.equal(areas.length,57);
assert.equal(new Set(areas.map(a=>a.name)).size,57);
assert(!recruit(s,"Rattata",0));
s.story.push("awake","friends");
assert(!recruit(s,"Rattata",0.99));
assert.equal(recruit(s,"Rattata",0).name,"Wild Plains");
assert(!recruit(s,"Rattata",0));
assert(!recruit(s,"Geodude",0));
assert.deepEqual(residents(s,home("Magnemite")),["Magnemite"]);
assert.equal(areas.filter(a=>owned(s,a)).length,5);
s.companion="Rattata";
p.location=Rescue.visit(s,home("Rattata"));
const save=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(save.location,p.location);
assert.equal(save.realms.rescue.companion,"Rattata");
assert.equal(World.signAt(save.location.map,14,8).script,"RealmHub_resident:Rattata");
assert.equal(RescueFriends.species.length,413);
const full={...s,recruits:RescueFriends.species};
for(const a of areas){
  assert(fs.existsSync("assets/world/rescue/friends/"+a.id+".png"));
  const entry=Rescue.visit(full,a);
  const map=WORLD_MAPS[a.map];
  assert.equal(map.signs.length,residents(full,a).length);
  for(const npc of map.signs){
    assert(!World.blockAt(a.map,npc.x,npc.y+(npc.y>9?-1:1)).collision,a.name);
    const name=npc.script.split(":")[1];
    const id=Rescue.stats[name]?.[2]??DEX[name].id;
    assert(fs.existsSync("assets/world/sprites/follow/"+id+".png"),name);
  }
  assert(!World.blockAt(entry.map,entry.x,entry.y).collision);
  assert.equal(Rescue.travel({map:a.map,x:15+a.rx,y:9}).map,Rescue.base);
}
console.log("Friend Area access, recruitment, reload and all 57 exits passed.");
