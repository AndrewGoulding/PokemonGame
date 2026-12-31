"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
const seen = new Set();
for (const m of Object.values(WORLD_MAPS)) {
  if (m.region !== "johto") continue;
  for (const t of [m.wild,m.water]) {
    if (!t) continue;
    const surf = t === m.water;
    const tile = m.behavior.findIndex((behavior,i) => !m.collision[i] &&
      (surf ? World.isSurfable(behavior) : World.isGrass({behavior,encounter:m.encounter[i]})));
    if (tile < 0 || !t.rate) continue;
    const weights = t.weights || (surf ? World.WATER_SLOT_WEIGHTS : World.LAND_SLOT_WEIGHTS);
    assert.equal(t.slots.length, weights.length, m.name);
    assert.equal(weights.reduce((sum,n)=>sum+n,0),100,m.name);
    let roll = 0;
    for (let slot=0;slot<weights.length;slot++) {
      assert(weights[slot]>0);
      // Exercise the actual step roll, both versions and each time-of-day option.
      for (const version of [0.25,0.75]) for (const time of [0,0.5,0.99]) {
        const rng = [0,(roll+0.5)/100];
        if (t.slots[slot].alt) rng.push(version);
        rng.push(time,0);
        const encounter = World.stepEncounter({},m.name,tile%m.width,Math.floor(tile/m.width),
          {surf,lure:true,rng:()=>rng.shift()});
        assert.equal(encounter?.slot,slot,m.name);
        assert(Number.isFinite(encounter.level),encounter.species);
        seen.add(encounter.species);
      }
      roll += weights[slot];
    }
  }
}
for (const version of [0.25,0.75]) for (const time of [0,0.5,0.99]) {
  let houndour = 0;
  for (let roll=0;roll<100;roll++) {
    const rng = [(roll+0.5)/100];
    const wild = WORLD_MAPS.Route36.wild;
    let start=0;
    const index=wild.weights.findIndex(weight=>(start+=weight)>roll);
    if (wild.slots[index].alt) rng.push(version);
    rng.push(time,0);
    const {species} = World.pickWild(WORLD_MAPS.Route36,()=>rng.shift());
    assert(!species.startsWith("Nidoran"));
    if (species==="Houndour") houndour++;
  }
  assert.equal(houndour,5);
}
const johto = Object.keys(DEX).filter(name=>DEX[name].id>=152 && DEX[name].id<=251);
assert.equal(johto.length,100);
assert.deepEqual(johto.filter(name=>!seen.has(name)).sort(),
  ["Celebi","Entei","Ho-Oh","Lugia","Raikou","Suicune"]);
for(const map of ["DarkCave_Route31Side","DarkCave_Route45Side"]) {
  const encounters=Array.from({length:100},(_,roll)=>World.pickWild(WORLD_MAPS[map],()=>(roll+0.5)/100));
  assert.equal(encounters.filter(slot=>slot.species==="Larvitar").length,5);
  assert(encounters.some(slot=>slot.species===(map.includes("31")?"Dunsparce":"Wobbuffet")));
}
console.log("All 94 non-legendary, non-mythical Johto species have habitat tiles. Larvitar is 5% on both sides of Dark Cave.");
