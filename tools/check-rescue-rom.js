// Usage: node tools/check-rescue-rom.js path/to/B24E.gba
const fs=require("node:fs"),assert=require("node:assert/strict");
const b=fs.readFileSync(process.argv[2]);
assert.equal(b.toString("ascii",172,176),"B24E");
const u16=i=>b.readUInt16LE(i),ptr=i=>b.readUInt32LE(i)-0x08000000;
global.window=global;
require("../data/rescue-verified");
require("../data/rescue-soundtrack");
require("../data/rescue-scripted");
const base=0x35e678;
assert.deepEqual([b[base+9],b[base+29],...[30,36,38,40,42].map(i=>u16(base+i))],[1,0,50,15,15,15,15]);
let shops=0;
for(const row of RescueVerified.floors.flat()){
  const table=ptr(0x4c2a9c+4*row[26]);
  let level=0;
  for(let i=0;i<64;i++){
    const packed=u16(table+8*i);
    if(!(packed&511))break;
    if((packed&511)===380)level=packed>>>9;
  }
  assert.equal(level,90);
  if(row[7])shops++;
}
assert.equal(shops,561);
RescueSoundtrack.floors.forEach((id,i)=>assert.equal(u16(0xf5668+2*i),id));
for(const {mapId} of RescueScripted.areas){
  const file="ground_data_"+mapId.toLowerCase()+"_station.c";
  const offset=b.indexOf(file);
  assert(offset>0);
  const end=(offset+file.length+4)&~3;
  const ids=[];
  for(let p=ptr(end+8);p<end-12;p+=16)if(b.readUInt32LE(p)===68)ids.push(b.readUInt32LE(p+4));
  assert.deepEqual(ids,[RescueSoundtrack.areas[mapId]]);
}
for(const {song_index:i} of Object.values(RescueSoundtrack.songs))assert(b[ptr(0x1e866bc+8*i)]>0);
console.log("B24E floor levels, keeper profile, music lookup, area scripts and song headers passed");
