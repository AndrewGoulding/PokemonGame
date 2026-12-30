// Usage: node tools/report-rescue-coverage.js path/to/B24E.gba [--scenes]
// Read-only. These are review leads, not tests that require a gap to stay open.
"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict");
const rom=fs.readFileSync(process.argv[2]);
assert.equal(require("node:crypto").createHash("sha256").update(rom).digest("hex"),
  "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68");

const offset=s=>{
  const pos=rom.indexOf(s);
  return pos<0?null:"0x"+pos.toString(16);
};
// A missing same-key track can mean an alternate director, a menu or plain text.
if(process.argv.includes("--scenes")){
  global.window=global;
  require("../data/rescue-scenes.js");
  const beats=RescueDirection.beats;
  const keys=new Set([...Object.keys(RescueScenes),...Object.keys(beats)]);
  console.log("Key,Message entries,Same-key beat entries,Review,Verified");
  for(const key of keys){
    const pages=RescueScenes[key]?.length||0,tracks=Object.keys(beats[key]||{}).length;
    const review=!tracks?"Check alternate staging or text only":!pages?"Check alternate message key":
      pages!==tracks?"Check branch and key mapping":"Check playback";
    console.log(['"'+key.replaceAll('"','""')+'"',pages,tracks,review,""].join(","));
  }
  return;
}
require("../tests/browser/lib").loadHeadless();
const C=RescueCombat,F=RescueFriends,D=RescueCombatData;
const runtime=["game","ui"].flatMap(dir=>fs.readdirSync(dir).filter(f=>/^rescue.*\.js$/.test(f))
  .map(f=>fs.readFileSync(dir+"/"+f,"utf8"))).join("\n");
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
const text=norm(runtime);
const species=[...new Set(RescueLearnsets.species.slice(1,417).map(row=>row[0]))];
const wild=new Set(Object.values(RescueData.species).map(row=>row[0]));
const evolved=new Set(RescueEvolutionData.map(row=>RescueLearnsets.species[row[1]][0]));
const blue=[];
for(let i=0;i<12;i++){
  const at=0x10ad0c+i*4;
  if(!rom[at+2]&&rom[at+3])blue.push(RescueLearnsets.species[rom.readUInt16LE(at)][0]);
}
console.log("Blue-only rows in B24E",blue);
const missing=species.filter(n=>!wild.has(n)&&!evolved.has(n));
console.log("Adventure Log unique names",species.length,"with neither wild table row nor evolution into that name",missing);
console.log("Check gifts, wishes, starters and special encounters separately.");
console.log("Entrances",Rescue.groups.flatMap(g=>g[1]).length,"sections",Object.keys(Rescue.zones).length,
  "Friend Areas",F.areas.length,"IQ skills",RescueIQData.skills.length-1);
console.log("Item IDs outside ordinary catalog (includes special records and unused slots)",
  D.items.flatMap((item,i)=>RescueItems.catalog.includes(i)?[]:[i+" "+item.name.replace(/^\x87N/,"")]));
console.log("Ability names absent from Rescue game and UI source (check indirect dispatch separately)",
  D.abilities.slice(1).filter(name=>!text.includes(norm(name))));
for(const phrase of ["Speed Boost","Run Away","Lightningrod","Quicksave","Game Options","Message log","Recruitment search","Mission objectives","Rescue Team Basics"])
  console.log(phrase,offset(phrase));
const mon=C.unit("Ninjask",25),field={belly:100};
let firstSpeedChange=null;
for(let i=1;i<=300;i++){
  C.tick(mon,field,()=>0.5);
  if(mon.fx.speed){firstSpeedChange=i;break;}
}
console.log("Ninjask",mon.abilities,"first speed change in 300 isolated ticks",firstSpeedChange);
console.log("Area gates with a nonzero HM mask");
for(const id of Rescue.groups.flatMap(g=>g[1])){
  const mask=rom[0x109d30+16*id+11];
  const local=RescueRules.dungeons[id]?.requires||0;
  if(mask||local)console.log(id,Rescue.zones[id].name,"ROM",mask,"local",local);
}
const required=[],differences=[],absent=[];
for(const z of Object.keys(Rescue.zones).map(Number)){
  const base=0x109d30+16*z,d=RescueRules.dungeons[z];
  const expected=[rom[base+2],rom.readInt8(base+3),...rom.subarray(base+4,base+10),rom[base+11],rom.readInt16LE(base+12)];
  if(!rom[base+10])required.push([z,Rescue.zones[z].name]);
  if(!d){absent.push(z);continue;}
  const actual=[+d.recruit,d.rescues,d.items,d.party,+d.reset,+d.money,
    +RescueActions.switchZones.includes(z),+d.twoPart,d.requires,d.turns];
  if(expected.some((v,i)=>v!==actual[i]))differences.push([z,expected,actual]);
}
console.log("Sections checked",Object.keys(Rescue.zones).length-absent.length);
console.log("Rule differences by section (ROM then local)",JSON.stringify(differences));
console.log("B24E forced-save sections",required);
console.log("Sections without a rules row",absent);
