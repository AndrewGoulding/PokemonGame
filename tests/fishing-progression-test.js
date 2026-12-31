"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();

function odds(name, lv, species) {
  return Fishing.pool(name, lv).reduce((n, row) => n + (row.species === species ? row.chance : 0), 0);
}
for (const name of ["PalletTown", "ViridianCity"]) {
  for (const species of ["Psyduck", "Slowpoke"]) {
    assert.equal(odds(name, 9, species), 0);
    assert(odds(name, 10, species) >= 5);
    assert(odds(name, 20, species) > odds(name, 10, species));
  }
}
for (const [name, good, rare] of [
  ["NewBarkTown", 4, 10], ["SlateportCity", 7, 17], ["Route12", 10, 25],
  ["SunyshoreCity", 15, 35], ["CeruleanCave_1F", 20, 45]
]) {
  const rods = lv => [...new Set(Fishing.pool(name, lv).map(row => row.rod))];
  assert.deepEqual(rods(good - 1), Fishing.RODS.slice(0, 1));
  assert.deepEqual(rods(good), Fishing.RODS.slice(0, 2));
  assert.deepEqual(rods(rare - 1), Fishing.RODS.slice(0, 2));
  assert.deepEqual(rods(rare), Fishing.RODS);
}

const maps = new Set();
let checked = 0;
function audit(name) {
  const t = WORLD_MAPS[name].fishing;
  if (!t) return;
  maps.add(name);
  checked++;
  const slots = t.slots || [...Object.values(t.rods), t.rippling].flatMap(r => r?.slots || []);
  const expected = new Set(slots.flatMap(s => [s.species, s.alt]).filter(Boolean));
  const extra = (t.extra || []).reduce((n, e) => n + e.percent, 0);
  const stage = Fishing.progression(name);
  for (const lv of [1, stage.good, stage.super, 50, 75, 100]) {
    const rows = Fishing.pool(name, lv);
    assert(rows.length, name + " level " + lv);
    let start = extra;
    for (const row of rows) {
      assert(row.chance > 0 && row.min > 0 && row.max >= row.min, name + JSON.stringify(row));
      start += row.chance;
    }
    assert(Math.abs(start - 100) < 1e-8, name);
    if (lv >= stage.super) assert.deepEqual(new Set(rows.map(r => r.species)), expected, name);
    if (lv === stage.super) {
      const speciesOdds = new Map();
      for (const row of rows) speciesOdds.set(row.species, (speciesOdds.get(row.species) || 0) + row.chance);
      for (const [species, chance] of speciesOdds) {
        assert(chance >= stage.floor * 100, name + " " + species + " " + chance);
      }
      let offset = extra;
      for (const row of rows) {
        const mon = Fishing.encounter(name, lv, () => (offset + row.chance / 2) / 100);
        assert.deepEqual([mon.species, mon.slot, mon.rod, mon.xp], [row.species, row.slot, row.rod, Fishing.XP[row.rod]], name);
        assert(mon.level >= row.min && mon.level <= row.max, name);
        offset += row.chance;
      }
    }
  }
}
for (const name of Object.keys(WORLD_MAPS)) audit(name);
const p = Player.create("FISHER");
for (const [name, map] of Object.entries(WORLD_MAPS)) {
  if (map.kalosWater) {
    for (const version of ["x", "y", "both"]) {
      Object.assign(Kalos.state(p), {version: version === "y" ? "y" : "x", mergedVersions: version === "both"});
      Kalos.apply(p, name);
      audit(name);
    }
  }
  const bw = UnovaBW.owns(name);
  if (!bw && !UNOVA_DATA.encounters[name]) continue;
  for (const version of bw ? ["black", "white", "both"] : ["black2", "white2", "both"]) {
    const state = bw ? UnovaBW.state(p) : Unova.state(p);
    Object.assign(state, {version: version === "both" ? (bw ? "black" : "black2") : version, mergedVersions: version === "both"});
    for (let season = 0; season < 4; season++) {
      p.clockSteps = season * 30 * Player.STEPS_PER_DAY;
      Unova.apply(p, name);
      const ripple = Unova.table(p, "rippling_fishing", name);
      if (ripple?.slots.length) {
        const available = new Set(Fishing.pool(name, 100).map(r => r.species));
        for (const s of ripple.slots) assert(available.has(s.species), name + " " + s.species);
      }
      audit(name);
    }
  }
}
for (const name of ["BW1Route1", "UnovaAspertiaCity", "KalosCyllageCity"]) assert(maps.has(name), name);
console.log("Fishing progression passed on", maps.size, "maps across", checked, "tables");

// Mainland Kanto rod levels follow land encounters, including targeted casts.
const nearby = {PalletTown:"Route1",ViridianCity:"Route2",CeruleanCity:"Route24",
  VermilionCity:"Route11",SSAnne_Exterior:"Route11",CeladonCity:"Route7",FuchsiaCity:"Route15",
  Route19:"SeafoamIslands_B3F",Route20:"SeafoamIslands_B3F",CinnabarIsland:"PokemonMansion_1F"};
const mainland = [...Object.keys(nearby), ...[4,6,10,11,12,13,22,23,24,25].map(i=>"Route"+i),
  "Route21_North","Route21_South","SafariZone_Center","SafariZone_East","SafariZone_North",
  "SafariZone_West","SeafoamIslands_B3F","SeafoamIslands_B4F","CeruleanCave_1F","CeruleanCave_B1F"];
const angler=Player.create("RED");
angler.flags.fishingXp=Fishing.LEVELS[99];
for(const name of mainland){
  const land=WORLD_MAPS[nearby[name]||name].wild.slots;
  const low=Math.min(...land.map(s=>s.min)),high=Math.max(...land.map(s=>s.max));
  angler.location.map=name;
  const entries=DexNav.fishing(angler);
  for(const row of [...Fishing.pool(name,100),...entries.flatMap(e=>e.slots)]){
    assert(row.min>=low&&row.max<=high,name+" "+JSON.stringify(row));
  }
  if(name==="Route4" || name==="CeruleanCity")assert.deepEqual(new Set(entries.map(e=>e.species)),
    new Set(["Magikarp","Horsea","Krabby","Slowpoke","Psyduck"]));
}
console.log("Kanto fishing and DexNav levels verified on",mainland.length,"maps");

const johtoLand={NewBarkTown:"Route29",CherrygroveCity:"Route30",VioletCity:"Route31",
  EcruteakCity:"Route37",OlivineCity:"Route39",Route40:"Route39",Route41:"WhirlIslands_1F",
  CianwoodCity:"WhirlIslands_1F",LakeOfRage:"Route43",BlackthornCity:"Route45",
  DragonsDen:"Route45",CliffEdgeGate:"Route47"};
let johto=0;
for(const m of Object.values(WORLD_MAPS)){
  if(m.region!=="johto"||!m.fishing)continue;
  johto++;
  const land=WORLD_MAPS[johtoLand[m.name]||m.name].wild.slots;
  const min=Math.min(...land.map(s=>s.min)),max=Math.max(...land.map(s=>s.max));
  angler.location.map=m.name;
  for(const slot of [...Fishing.pool(m.name,100),...DexNav.fishing(angler).flatMap(e=>e.slots)])
    assert.deepEqual([slot.min,slot.max],[min,max],m.name);
  for(const rod of Fishing.RODS){
    assert.equal(World.fishingEncounter(m.name,rod,()=>0).level,min,m.name);
    assert.equal(World.fishingEncounter(m.name,rod,()=>.999999).level,max,m.name);
  }
}
assert.equal(johto,37);
console.log("Johto fishing and DexNav levels verified on",johto,"maps");

// The customizable Safari map replaces its static encounters at runtime.
require("../ui/johto-safari");
const safariPlayer={flags:{},location:{map:JohtoSafari.MAP,x:40,y:40}};
const safari=JohtoSafari.create({player:()=>safariPlayer});
const safariMap=WORLD_MAPS[JohtoSafari.MAP];
let wetAreas=0;
for(let a=0;a<JOHTO_SAFARI.areas.length;a++){
  safari.layout()[0]=a;
  const levels=new Set(safari.slotsOf(a,"land").flat().map(slot=>slot[1]));
  const fishing=safariMap.fishing;
  if(!fishing)continue;
  wetAreas++;
  for(const [rod,table] of Object.entries(fishing.rods)){
    const species=new Set(safari.slotsOf(a,rod).flat().map(slot=>slot[0]));
    for(const slot of table.slots){
      assert(species.has(slot.species));
      assert(levels.has(slot.min)&&slot.min===slot.max);
    }
  }
}
assert(wetAreas>0);
console.log("Safari fishing checked in",wetAreas,"areas");
