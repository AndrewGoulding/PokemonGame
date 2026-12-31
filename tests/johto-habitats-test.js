"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
// Only these land tables need custom weights on top of the HGSS data.
const custom = new Set(["Route36","DarkCave_Route31Side","DarkCave_Route45Side"]);
for (const m of Object.values(WORLD_MAPS)) {
  if (m.region !== "johto") continue;
  for (const t of [m.wild,m.water]) {
    if (!t) continue;
    const surf = t === m.water;
    if (surf || !custom.has(m.name)) {
      assert.equal(t.slots.length, surf ? 5 : 12,m.name);
      assert.equal(t.weights,undefined,m.name);
    }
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
        if (m.name==="Route36") assert(["Pidgey","Hoothoot","Growlithe","Vulpix","Stantler","Houndour"].includes(encounter.species));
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
for (const [map,starter] of Object.entries({IlexForest:"Chikorita",Route32:"Totodile",BurnedTower_B1F:"Cyndaquil"})) {
  const slot=WORLD_MAPS[map].wild.slots[6];
  assert.equal(slot.species,starter);
  assert(!slot.alt && !slot.morning && !slot.night);
  assert.equal(World.LAND_SLOT_WEIGHTS[6],5);
}
for(const map of ["DarkCave_Route31Side","DarkCave_Route45Side"]) {
  const encounters=Array.from({length:100},(_,roll)=>World.pickWild(WORLD_MAPS[map],()=>(roll+0.5)/100));
  assert.equal(encounters.filter(slot=>slot.species==="Larvitar").length,5);
  assert(encounters.some(slot=>slot.species===(map.includes("31")?"Dunsparce":"Wobbuffet")));
}
console.log("Johto encounter slots and 5% exceptions passed.");
