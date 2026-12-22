// Static reachability audit. Scripted rewards are explicit inputs, not playthroughs.
// Pass a filename to export the route list.
"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
const names = Array.from({length:386}, (_,i)=>Object.keys(DEX).find(n=>DEX[n].id===i+1));
assert.equal(new Set(names).size,386);
const routes = new Map(), records = new Map();
function add(species, source) {
  if (DEX[species] && !routes.has(species)) routes.set(species,source);
}
for (const [map,species] of Object.entries({PetalburgWoods:"Treecko",Route104:"Mudkip",FieryPath:"Torchic",
  IlexForest:"Chikorita",Route32:"Totodile",BurnedTower_B1F:"Cyndaquil"})) {
  const rolls = Array.from({length:100}, (_,i)=>World.pickWild(WORLD_MAPS[map],()=> (i+0.5)/100));
  assert.equal(rolls.filter(mon=>mon.species===species).length,5,map);
}
const sources = {
  "Celadon Game Corner prize": "Porygon",
  "Cinnabar Lab, revive fossils from mining": "Omanyte Kabuto Aerodactyl Lileep Anorith",
  "Poké Flute on Route 12 or 16": "Snorlax",
  "Seafoam Islands": "Articuno", "Power Plant": "Zapdos", "Mt. Ember": "Moltres",
  "Cerulean Cave": "Mewtwo", "Faraway Island via Old Sea Map": "Mew",
  "Water Labyrinth Egg": "Togepi", "Burned Tower, then roam Johto": "Raikou Entei",
  "Snag from Venus in Orre": "Suicune", "Bell Tower": "Ho-Oh", "Whirl Islands": "Lugia",
  "Ilex Forest shrine, GS Ball": "Celebi",
  "Route 119 Weather Institute gift": "Castform",
  "Desert Ruins": "Regirock", "Island Cave": "Regice", "Ancient Tomb": "Registeel",
  "Southern Island, first visit and postgame return": "Latias Latios",
  "Weather Institute heavy rain report, Dive to Marine Cave": "Kyogre",
  "Weather Institute drought report, Terra Cave": "Groudon",
  "Sky Pillar": "Rayquaza", "Mossdeep Space Center": "Jirachi", "Delta Episode": "Deoxys-Normal"
};
for (const [route,list] of Object.entries(sources)) {
  for (const name of list.split(" ")) add(name,route);
}
// Use all three Mystery Troop rescues, independent of Elm's choice.
for (const {species} of Orre.SHADOW) {
  if (["Bayleef","Quilava","Croconaw"].includes(species)) add(species,"Snag and purify in Orre");
}
for (const m of Object.values(WORLD_MAPS)) {
  if (/BattleFrontier|BattlePike|BattlePyramid/.test(m.name)) continue;
  const title = m.name.replace(/([a-z])([A-Z0-9])/g,"$1 $2").replaceAll("_"," ");
  for (const [key,method] of Object.entries({wild:"Wild",water:"Surf",fishing:"Fishing",rockSmash:"Rock Smash"})) {
    const table=m[key];
    if (!table) continue;
    if (key==="wild" && !m.behavior.some((b,i)=>!m.collision[i] && World.isGrass(World.blockAt(m.name,i%m.width,Math.floor(i/m.width))))) continue;
    if ((key==="water" || key==="fishing") && !m.behavior.some(b=>World.isSurfable(b))) continue;
    for (const slot of [...(table.slots||[]),...(table.extra||[])]) {
      for (const field of ["species","alt","morning","night","altMorning","altNight"]) add(slot?.[field],method+" — "+title);
    }
  }
}
// A Map iterator visits newly added evolutions and hatchlings, too.
for (const name of routes.keys()) {
  for (const ev of EVOLUTIONS[name]||[]) {
    if (routes.has(ev.into) || !names.includes(ev.into)) continue;
    if (ev.item) assert(ITEMS[ev.item],ev.item);
    const mon = Party.create(name,ev.level||50,{nature:"Hardy",ivs:0,moves:["Tackle"]});
    mon.happiness=255;
    if (ev.stats==="atk>def") mon.ivs.atk=31;
    if (ev.stats==="atk<def") mon.ivs.def=31;
    if (ev.method==="trade") mon.item=ev.item||"";
    if (ev.method==="shed") records.set(ev.into,Evolution.shedinja(mon));
    else {
      const trigger=["trade","item"].includes(ev.method)?ev.method:"level";
      const found=Evolution.find(mon,{trigger,item:ev.item,time:ev.time});
      assert.equal(found?.into,ev.into,name);
      Evolution.evolve(mon,ev.into,found);
      records.set(ev.into,mon);
    }
    add(ev.into,ev.method==="shed" ? "Evolve Nincada with an empty party slot and a Poké Ball" :
      "Evolve "+name+" ("+[ev.method,ev.level,ev.item,ev.time,ev.stats].filter(Boolean).join(", ")+")");
  }
  if (routes.has("Ditto") && BREEDING.HATCHES[name]) {
    const parent=Party.create(name,50), ditto=Party.create("Ditto",50);
    const child=Breeding.eggSpecies(parent,ditto,()=>0.9);
    if (!routes.has(child) && names.includes(child) && Breeding.compatibility(parent,ditto)>0) {
      const egg=Breeding.makeEgg(parent,ditto,{rng:()=>0.9});
      assert.equal(egg.species,child);
      Breeding.hatch(egg,"FourIsland");
      records.set(child,egg);
      add(child,"Breed "+name+" with Ditto");
    }
  }
}
assert.deepEqual(names.filter(n=>!routes.has(n)),[]);
const p = Player.create("RED");
// Simulate successful captures and gifts. Use the actual offspring and evolved
// records above for indirect sources.
for (const species of names) {
  const record=records.get(species)||Party.create(species,50);
  assert.equal(record.species,species);
  assert(Player.receive(p,record));
}
const restored = Player.load(JSON.parse(Player.serialize(p))).player;
assert(names.every(n=>Player.hasCaught(restored,n)));
console.log("386 candidate sources, all entries coexist after save and load.");
if (process.argv[2]) {
  const rows = names.map((n,i)=>"| "+String(i+1).padStart(3,"0")+" | "+n+" | "+routes.get(n)+" |");
  require("fs").writeFileSync(process.argv[2],[
    "# National Pokédex 001–386", "",
    "One candidate source per species across all regions, including Orre. The plan avoids mutually exclusive starter choices. Scripted sources are manually identified. The audit checks encounter data, evolution and breeding links, and Pokédex persistence. It does not simulate every story gate, item pickup or catch.", "",
    "| No. | Pokémon | Candidate source |","|---|---|---|",...rows,""
  ].join("\n"));
}
