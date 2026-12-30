// node tools/check-rescue-item-menu.js path/to/B24E.gba
const assert=require("node:assert/strict"),rom=require("node:fs").readFileSync(process.argv[2]);
assert.equal(rom.toString("ascii",172,176),"B24E");
require("../tests/browser/lib").loadHeadless();
const ptr=i=>rom.readUInt32LE(i)-0x8000000;
const str=i=>rom.toString("latin1",i,rom.indexOf(0,i));
// Projectile hit percentage, then thrown/eaten Blast Seed damage on normal and boss floors.
assert.deepEqual(Array.from({length:5},(_,i)=>rom.readUInt16LE(0xf4fa2+i*2)),[90,20,45,15,30]);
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
