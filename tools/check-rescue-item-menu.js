// node tools/check-rescue-item-menu.js path/to/B24E.gba
const assert=require("node:assert/strict"),rom=require("node:fs").readFileSync(process.argv[2]);
assert.equal(rom.toString("ascii",172,176),"B24E");
require("../tests/browser/lib").loadHeadless();
const ptr=i=>rom.readUInt32LE(i)-0x8000000;
const str=i=>rom.toString("latin1",i,rom.indexOf(0,i));
// Projectile hit percentage, then thrown/eaten Blast Seed damage on normal and boss floors.
assert.deepEqual(Array.from({length:5},(_,i)=>rom.readUInt16LE(0xf4fa2+i*2)),[90,20,45,15,30]);
const halfwords=(base,n)=>Array.from({length:n},(_,i)=>rom.readUInt16LE(base+i*2));
assert.deepEqual(halfwords(0xf4fb6,5),[100,0,100,2,3]);
assert.deepEqual(halfwords(0xf503a,8),[1,5,6,7,8,9,20,15]);
for(const i of RescueIQ.ids){
  assert.equal(RescueIQData.skills[i].points,rom.readInt32LE(0x10a390+4*i));
  assert.equal(RescueIQData.groups[i],rom.readInt32LE(0x1076e4+4*i));
}
// Friend Area score thresholds and the one-in-sixteen all-stat branch.
assert.equal(rom.subarray(0x91688,0x91698).toString("hex"),"0020082906dc0120042903dc03200229");
assert.equal(rom.subarray(0x916a4,0x916b4).toString("hex"),"00280dd1102074f781fd0a2808d10f20");
assert.deepEqual(halfwords(0x1097e0,4),[1,2,4,8]);
for(let i=1;i<=17;i++){
  assert.deepEqual(RescueIQData.iq[i-1],halfwords(0x10a580+i*36+2,17));
  assert.deepEqual(RescueIQData.belly[i-1],halfwords(0x10a808+i*36+2,17));
}
for(let id=1;id<=104;id++){
  const p=0x30cc28+id*32;
  assert.equal(RescueIQData.targets[id],rom[p+20]+2*rom[p+21]+4*rom[p+22]);
}
console.log("Verified B24E projectile and healing values, IQ groups and thresholds, Gummi scores and held item targets.");
const labels=[0xf7e60,0xf7e70,0xf7e78,0xf7e80,0xf7e88,0xf7ef0,0xf7f30,0xf7f44,0xfe990];
assert.deepEqual(labels.map(str),["Pick Up","Swap","Take","Give","Deselect","Set","Info","Place","Items"]);
const clean=text=>text.replace(/#c.|#r/gi,"").replace(/#n/g," ")
  .replace(/~([0-9a-f]{2})/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16))).replace(/\s+/g," ").trim();
for(const id of RescueItems.catalog){
  const p=0x30cc28+32*id,item=RescueCombat.items[id];
  assert.equal(RescueItems.verb(id),str(ptr(0xf7b18+8*rom[p+30])),item.name);
  assert.equal(clean(item.description),clean(str(ptr(p+16))),item.name);
}
console.log("Verified menu labels, verbs and descriptions for",RescueItems.catalog.length,"items.");
