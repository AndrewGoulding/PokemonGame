"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/johto-script");
(async()=>{
  for(const side of [31,45])assert(WORLD_MAPS["DarkCave_Route"+side+"Side"].dark);
  const center=WORLD_MAPS.Route32_PokemonCenter_1F;
  const man=center.people.find(p=>p.localId==="obj_R32PC0101_gsmiddleman1");
  assert.equal(center.collision[man.y*center.width+man.x],0);
  assert.equal(center.people.filter(p=>p.x===man.x&&p.y===man.y).length,1);
  let p=Player.create("Gold");
  const old={"old-rod":1,"good-rod":2,"super-rod":3,"fishing-rod":4};
  Object.assign(p.bag,old);
  Object.assign(p.pcItems,old);
  p.flags.registered="old-rod";
  p=Player.load(JSON.parse(Player.serialize(p))).player;
  for(const id of Object.keys(old)){
    Player.addItem(p,id);
    assert(!p.pcItems[id]);
    assert.equal(Player.itemCount(p,id),id==="fishing-rod"?1:0);
  }
  assert.equal(p.flags.registered,"fishing-rod");
  let outcome="lost",attempts=0;
  const j=JohtoScript.create(new Proxy({
    player:()=>p,unionEthanBattle(choice){assert.equal(choice,"Totodile");attempts++;return outcome;},
    confirm(){assert.fail("Rod offer");},giveItem(){assert.fail("Rod gift");}
  },{get:(o,k)=>o[k]||(()=>{})}));
  for(const zone of ["R32PC0101","T26R0601"])
    await j.run(zone,"scr_seq_"+zone+(zone==="R32PC0101"?"_001":"_000"),{});
  for(const [starter,first,middle,last] of [
    ["Chikorita","Totodile","Croconaw","Feraligatr"],
    ["Cyndaquil","Chikorita","Bayleef","Meganium"],
    ["Totodile","Cyndaquil","Quilava","Typhlosion"]
  ]){
    const roster=JohtoScript.ethanRoster(starter);
    assert.equal(roster.first,first);
    assert.deepEqual(roster.final,[last,"Ambipom","Politoed","Sudowoodo","Sunflora","Ampharos"]);
    for(const [name,lv] of roster.union)assert.equal(Party.create(name,lv).species,name);
    assert.deepEqual(roster.union.at(-1),[middle,16]);
  }
  j.state().starter="Totodile";
  const triggers=WORLD_MAPS.UnionCave_1F.triggers.filter(t=>t.script.includes("UnionEthan"));
  assert.equal(triggers.length,2);
  for(const t of triggers){
    assert(j.triggerDue(t.script));
    const {zone,label}=j.scriptOf(t);
    await j.run(zone,label,{});
    outcome="won";
  }
  assert.equal(attempts,2);
  assert(triggers.every(t=>!j.triggerDue(t.script)));
  console.log("Dark Cave, Route 32, rod migration and Ethan's rosters and retry passed.");
})();
