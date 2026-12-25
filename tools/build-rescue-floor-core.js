// node tools/build-rescue-floor-core.js path/to/B24E.gba
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const b=fs.readFileSync(process.argv[2]);
assert.equal(require("node:crypto").createHash("sha256").update(b).digest("hex"),
  "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68","Expected the original B24E dump");
assert.equal(b.toString("ascii",172,176),"B24E");
assert.equal(b.readUInt16LE(0x4afac),0xb5f0);
const sections=[[0x4afac,0x5193c],[0x51a74,0x51e3c],[0x49e904,0x4a05ec],[0xf6e20,0xf7ae0],[0xf4448,0xf4468],[0xf4da0,0xf4daa],
  [0xf57d4,0xf5a00],[0xf6dd4,0xf6e18],[0x10acc0,0x10adc0],[0x4a9f74,0x4a9f74+1764*28]];
const data=sections.map(([p,q])=>[p,b.subarray(p,q).toString("base64")]);
const output=path.resolve(__dirname,"../data/rescue-floor-core.js");
fs.writeFileSync(output,"// Local B24E generation module.\nwindow.RescueFloorCore="+JSON.stringify(data)+";\n");
