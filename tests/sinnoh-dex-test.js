"use strict";
// Sinnoh-only source audit. Story sources are inputs, not a simulated playthrough.
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const names=Array.from({length:107},(_,i)=>Object.keys(DEX).find(n=>DEX[n].id===387+i));
const d=PLATINUM_DATA, sources=new Map();
function add(n,where){if(DEX[n]&&!sources.has(n))sources.set(n,where);}
const maps=Object.values(WORLD_MAPS).filter(m=>m.region==="sinnoh");
for(const m of maps){
  for(const [method,t] of [["Wild",m.wild],["Surf",m.water],...Object.entries(m.fishing?.rods||{})]){
    if(!t?.rate && method==="Wild")continue;
    if(method==="Wild"&&!m.behavior.some((b,i)=>!m.collision[i]&&World.isGrass(World.blockAt(m.name,i%m.width,Math.floor(i/m.width)))))continue;
    if(method!=="Wild"&&!m.behavior.some(b=>World.isSurfable(b)))continue;
    for(const slot of t?.slots||[])for(const field of ["species","morning","night"])add(slot[field],method+" — "+m.title);
  }
}
for(const [map,name] of Object.entries({Route204:"Turtwig",Route207:"Chimchar",Route205FloaromaSide:"Piplup"})){
  const rolls=Array.from({length:100},(_,i)=>World.pickWild(WORLD_MAPS[map],()=>(i+.5)/100));
  assert.equal(rolls.filter(r=>r.species===name).length,5);
}
for(const n of Object.values(d.daily.honey).flat())add(n,"Honey trees");
for(const n of Object.values(d.daily.marsh).flat())add(n,"Great Marsh daily encounters");
for(const n of d.daily.garden)add(n,"Trophy Garden daily encounters");
for(const trainerId of [1,2]){
  const player=Player.create("FOSSIL");player.trainerId=trainerId;
  const pool=Object.fromEntries(SinnohUnderground.pool(player));
  assert(pool["armor-fossil"] && pool["skull-fossil"]);
}
assert(maps.some(m=>m.people.some(p=>p.script?.endsWith("FossilScientist"))));
for(const [n,where] of Object.entries({
  Cranidos:"Mine a Skull Fossil underground and revive it in Oreburgh",Shieldon:"Mine an Armor Fossil underground and revive it in Oreburgh",
  Riolu:"Riley’s Egg on Iron Island",Togepi:"Cynthia’s Egg in Eterna City",
  Spiritomb:"Mine an Odd Keystone in Mt. Coronet (Mining Lv. 50+), then insert it at Hallowed Tower on Route 209 and interact again",Drifloon:"Valley Windworks on Friday",
  Manaphy:"Ranger Egg from the Jubilife Mart deliveryman",Regigigas:"Jubilife Mart event gift",
  Giratina:"Distortion World or Turnback Cave"
}))add(n,where);
for(const [key,where] of Object.entries({
  Rotom:"Old Chateau TV at night",Uxie:"Acuity Cavern",Azelf:"Valor Cavern",Mesprit:"Verity Cavern",
  Heatran:"Stark Mountain",Dialga:"Spear Pillar",Palkia:"Spear Pillar",Cresselia:"Fullmoon Island",
  Darkrai:"Newmoon Island",Shaymin:"Flower Paradise",Arceus:"Hall of Origin"
})){
  const e=d.sidequests.encounters[key]||d.legends.encounters[key];
  assert(e,key);add(e.species,where);
}
for(const lake of ["MtCoronet","MtCoronet_3"]){
  for(const level of [1,50,100])assert.equal(Fishing.encounter(lake,level,()=>.04).species,"Feebas");
}
add("Feebas","Fishing — Mt. Coronet");
assert(sources.has("Ditto"));
for(const parent of ["Magmar","Electabuzz"]){
  assert(sources.has(parent));
  const baby=Breeding.makeEgg(Party.create(parent,50),Party.create("Ditto",50));
  add(baby.species,"Breed "+parent+" and Ditto in Solaceon Town");
}
const egg=Breeding.makeEgg(Party.create("Manaphy",50),Party.create("Ditto",50));
assert.equal(egg.species,"Phione");
add(egg.species,"Breed Manaphy with Ditto in Solaceon Town");
for(const n of sources.keys())for(const e of EVOLUTIONS[n]||[]){
  if(sources.has(e.into) || (e.into==="Milotic" && !e.beauty))continue;
  let how=[e.method,e.level,e.move,e.item,e.time,e.gender].filter(Boolean).join(", ");
  if(e.beauty)how="level up with Beauty "+e.beauty+" or higher";
  if(["Glaceon","Leafeon","Magnezone","Probopass"].includes(e.into)){
    const at=maps.find(m=>m.platinumEvolution&&SinnohCompletion.evolutions({species:n},{trigger:"level",location:m.name}).some(x=>x.into===e.into));
    assert(at,e.into);how="level up at "+at.title;
  }else if(e.item && names.includes(e.into))assert(d.completion.items.some(i=>i.item===e.item),e.item);
  add(e.into,"Evolve "+n+" ("+how+")");
}
assert.deepEqual(names.filter(n=>!sources.has(n)),[]);
const regional=d.legends.regionalDex;
assert.equal(regional.length,210);
assert.deepEqual(regional.filter(n=>!sources.has(n)),[]);
console.log("All 107 Sinnoh species and all 210 Platinum regional entries have Sinnoh sources.");
if(process.argv[2])require("fs").writeFileSync(process.argv[2],[
  "# Sinnoh species 387–493","",
  "One candidate source per species. Includes postgame events and daily encounters. For trade evolutions, visit the Tradeback Guy in Jubilife City’s Pokémon Center. The audit checks game data and assumes successful story events and catches.","",
  "| No. | Pokémon | Sinnoh source |","|---|---|---|",
  ...names.map((n,i)=>"| "+(387+i)+" | "+n+" | "+sources.get(n)+" |"),"",
  "## Platinum regional entries from earlier generations","",
  "| National number | Pokémon | Sinnoh source |","|---|---|---|",
  ...regional.filter(n=>!names.includes(n)).map(n=>"| "+DEX[n].id+" | "+n+" | "+sources.get(n)+" |"),""
].join("\n"));
