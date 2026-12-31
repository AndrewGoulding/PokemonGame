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
  "Kanto · Choose at Oak’s lab in Pallet Town": "Bulbasaur Charmander Squirtle",
  "Johto · Use the SquirtBottle on the tree blocking Route 36": "Sudowoodo",
  "Johto · Solve a Ruins of Alph chamber puzzle to unlock forms in the underground hall": "Unown",
  "Johto · Choose at Elm’s lab in New Bark Town": "Chikorita Cyndaquil Totodile",
  "Kanto · Celadon Mansion rooftop room, Lv. 25": "Eevee",
  "Kanto · Choose one after beating Saffron’s Fighting Dojo": "Hitmonlee Hitmonchan",
  "Kanto · Silph Co. 7F, talk to the worker after the rival battle": "Lapras",
  "Kanto · Celadon Game Corner prize": "Porygon",
  "Kanto · Revive the Helix Fossil from Mt. Moon at Cinnabar Lab": "Omanyte",
  "Kanto · Revive the Dome Fossil from Mt. Moon at Cinnabar Lab": "Kabuto",
  "Kanto · Revive Old Amber from Pewter Museum at Cinnabar Lab": "Aerodactyl",
  "Kanto · Wake with the Poké Flute on Route 12 or 16": "Snorlax",
  "Kanto · Seafoam Islands B4F": "Articuno",
  "Kanto · Power Plant off Route 10": "Zapdos",
  "Sevii · Mt. Ember summit, One Island": "Moltres",
  "Kanto · Cerulean Cave B1F, Lv. 70": "Mewtwo",
  "Faraway Island · Find Mew in the grass after obtaining the Old Sea Map [↗](#special-encounters)": "Mew",
  "Sevii · Hatch the Water Labyrinth Egg": "Togepi",
  "Johto · After Burned Tower, check Route 42 near Mt. Mortar’s eastern entrance": "Raikou",
  "Johto · After the beasts awaken, check western Burned Tower B1F": "Entei",
  "Johto · Follow it to northern Cianwood and Route 42’s Apricorn grove, then northern Burned Tower B1F": "Suicune",
  "Johto · Bell Tower roof with the Rainbow Wing, Lv. 45 [↗](#special-encounters)": "Ho-Oh",
  "Johto · Whirl Islands B3F with the Silver Wing, Lv. 45 [↗](#special-encounters)": "Lugia",
  "Johto · After winning the Johto League, get the GS Ball from Oak in Pallet Town and use it at Ilex Forest shrine": "Celebi",
  "Sinnoh · Mine a Root Fossil in the Underground after the National Dex, then revive it at Cinnabar Lab": "Lileep",
  "Sinnoh · Mine a Claw Fossil in the Underground after the National Dex, then revive it at Cinnabar Lab": "Anorith",
  "Hoenn · Fish on Route 119. Six spots per save have a 50% chance per bite": "Feebas",
  "Hoenn · Route 119 Weather Institute gift after clearing the building": "Castform",
  "Hoenn · Desert Ruins on Route 111, use Rock Smash [↗](#special-encounters)": "Regirock",
  "Hoenn · Island Cave on Route 105, walk a lap along the wall [↗](#special-encounters)": "Regice",
  "Hoenn · Ancient Tomb on Route 120, use Flash [↗](#special-encounters)": "Registeel",
  "Hoenn · Southern Island, choose red or return after the League if you chose blue": "Latias",
  "Hoenn · Southern Island, choose blue or return after the League if you chose red": "Latios",
  "Hoenn · Dive to Marine Cave during the Weather Institute’s heavy rain report [↗](#special-encounters)": "Kyogre",
  "Hoenn · Enter Terra Cave during the Weather Institute’s drought report [↗](#special-encounters)": "Groudon",
  "Hoenn · Sky Pillar summit": "Rayquaza",
  "Hoenn · Wish at the white rock in Mossdeep Space Center’s observation room after the Delta Episode": "Jirachi",
  "Hoenn · Battle on the meteoroid during the Delta Episode, Lv. 80": "Deoxys-Normal"
};
for (const [route,list] of Object.entries(sources)) {
  for (const name of list.split(" ")) add(name,route);
}
const gifts = new Map(routes), habitats = new Map();
const rare = {Houndour:"Route36",Larvitar:"DarkCave",Bulbasaur:"ViridianForest",Charmander:"Route3",Squirtle:"Route24",
  Treecko:"PetalburgWoods",Torchic:"FieryPath",Mudkip:"Route104",Chikorita:"IlexForest",Totodile:"Route32",Cyndaquil:"BurnedTower_B1F"};
for (const m of Object.values(WORLD_MAPS)) {
  if (/BattleFrontier|BattlePike|BattlePyramid|SinjohEvent/.test(m.name)) continue;
  const region = (m.region||"kanto").replace(/^./,c=>c.toUpperCase());
  const detail = m.name.split("_").slice(1).join(" ").replace(/([a-z])([A-Z0-9])/g,"$1 $2")
    .replace(/(\d)Side/,"$1 side").replace(/ (\d+)R$/," room $1");
  const label = detail.endsWith(m.title) || detail.startsWith(m.title.replaceAll(" · "," ")) ? detail : m.title+(detail&&!m.title.includes(detail)?" "+detail:"");
  const title = region+" · "+label.replace("Digletts","Diglett’s").replace("Pokemon","Pokémon");
  for (const [key,method] of Object.entries({wild:"Wild",water:"Surf",fishing:"Fishing",rockSmash:"Rock Smash"})) {
    const table=m[key];
    if (!table) continue;
    if (key==="wild" && !m.behavior.some((b,i)=>!m.collision[i] && World.isGrass(World.blockAt(m.name,i%m.width,Math.floor(i/m.width))))) continue;
    if ((key==="water" || key==="fishing") && !m.behavior.some(b=>World.isSurfable(b))) continue;
    const slots = table.rods ? Object.values(table.rods).flatMap(r=>r.slots) : table.slots||[];
    for (const slot of [...slots,...(table.extra||[])]) {
      for (const field of ["species","alt","morning","night","altMorning","altNight"]) {
        const n=slot?.[field];
        if (!names.includes(n)) continue;
        const how = key==="wild" ? (m.name.startsWith("Underwater")?"Dive":"Land") : method;
        const bonus = rare[n] && (m.name===rare[n] || (n==="Larvitar"&&m.name.startsWith("DarkCave_"))) ? " 5%" : "";
        const place = title+" ("+how+bonus+")";
        if (!habitats.has(n)) habitats.set(n,new Set());
        habitats.get(n).add(place);
        add(n,place);
      }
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
  const display = n => n==="Deoxys-Normal" ? "Deoxys" : Party.speciesName(n);
  function evolution(from,e) {
    const parent=display(from);
    switch(e.method) {
      case "friendship": return "Level up "+parent+" at "+Evolution.FRIENDSHIP_TO_EVOLVE+"+ friendship";
      case "item": return parent+" + "+Bag.name(e.item);
      case "trade": return "Trade "+parent+(e.item?" holding "+Bag.name(e.item):"");
      case "shed": return "Evolve Nincada at Lv. 20 with an open party slot and a spare Poké Ball";
      case "level":
        if(e.beauty) return "Level up "+parent+" at "+e.beauty+"+ Beauty";
        return parent+" → Lv. "+e.level+(e.stats?" ("+e.stats.replace("atk","Attack ").replace("def"," Defense")+")":"")+
          (e.personality?" (personality determines the branch)":"");
      default: throw Error(e.method);
    }
  }
  const lines = [
    "# National Pokédex · Where to find Pokémon 001–386", "",
    "[001–151](#001151-kanto) · [152–251](#152251-johto) · [252–386](#252386-hoenn) · [Special encounters](#special-encounters)", "",
    "Search by name or three-digit number. Each section follows National Pokédex order. The locations are for this game and can be outside the Pokémon’s original region.", "",
    "- **Locations** include selected gifts, story encounters and up to three wild areas per species. Walk in grass or on encounter tiles for Land. Fishing options expand with fishing level and local story progress.",
    "- **Evolution** is another way to obtain the same Pokémon. For trades, visit the Tradeback Guy upstairs in a Kanto Pokémon Center. Give the Pokémon any listed held item first.",
    "- **Breeding** takes place at the Four Island Day Care. Leave the listed pair there, collect the Egg and walk until it hatches.",
    "- **5%** means five out of every hundred possible encounter rolls, on average. For Squirtle it applies to fishing bites.", "",
    "## Special encounters", "",
    "- **Mew** — Catch #001–150 and defeat Oak in Pallet Town for the Old Sea Map. With the Rainbow Pass, show it to the Vermilion Seagallop sailor. Find Mew in Faraway Island’s grass.",
    "- **Raikou, Entei and Suicune** — Awaken the beasts in Burned Tower B1F. Raikou and Entei wait at fixed locations. Follow Suicune’s sightings in order.",
    "- **Lugia and Ho-Oh** — Defeat Archer at Goldenrod Radio Tower to receive both Wings from the Director. Beat the five Kimono Girls in Ecruteak. Either bird can be caught first, before the League.",
    "- **Regirock, Regice and Registeel** — Dive to the Sealed Chamber on Route 134. Use Dig at the inscription. Read the back wall with Wailord first and Relicanth last in your party. Then visit the three ruins.",
    "- **Latias and Latios** — Speak to Steven in Mossdeep when he gives you Dive. His color question determines which Pokémon joins at the Southern Island stone. Take the S.S. Tidal from Lilycove after becoming Hoenn Champion to battle the other.",
    "- **Kyogre and Groudon** — After the Hoenn League, ask the scientist upstairs at the Route 119 Weather Institute. Heavy rain points to Route 105, 125, 127 or 129. Drought points to Route 114, 115, 116 or 118. Return for the second report. Save before each battle because a knockout ends the event.",
    "- **Delta Episode** — After entering Hoenn’s Hall of Fame, visit Mossdeep Space Center. Follow the story to Meteor Falls and Sky Pillar, then return to the Space Center for the observation room.", ""
  ];
  const sections={1:"001–151 Kanto",152:"152–251 Johto",252:"252–386 Hoenn"};
  for(const [i,n] of names.entries()){
    if(sections[i+1]) lines.push("## "+sections[i+1],"","| No. | Pokémon | Where to look | Evolution or breeding |","|---|---|---|---|");
    const ways=names.flatMap(from=>(EVOLUTIONS[from]||[]).filter(e=>e.into===n).map(e=>evolution(from,e)));
    const parent = names.find(name=>BREEDING.HATCHES[name]===n && DEX[n].id > DEX[name].id);
    if(parent && Breeding.compatibility(Party.create(parent,50),Party.create("Ditto",50))>0) {
      ways.push("Breed "+display(parent)+" with Ditto");
    } else if(routes.get(n).startsWith("Breed ")) ways.push(routes.get(n));
    const region=i<151?"Kanto":i<251?"Johto":"Hoenn";
    const areas=[...(habitats.get(n)||[])].sort((a,b)=>Number(b.startsWith(region))-Number(a.startsWith(region)));
    const places=[gifts.get(n),...areas.slice(0,3)].filter(Boolean);
    if (n==="Houndour") assert(places.includes("Johto · Route 36 (Land 5%)"));
    assert(places.length||ways.length,n);
    lines.push(["",String(i+1).padStart(3,"0"),display(n),places.join("<br>")||"—",ways.join("<br>")||"—",""].join(" | ").trim());
    if(sections[i+2]) lines.push("");
  }
  require("fs").writeFileSync(process.argv[2],lines.join("\n")+"\n");
}
