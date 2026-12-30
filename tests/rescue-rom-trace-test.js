"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto");
require("./browser/lib").loadHeadless();
// Thumb 0x56b34 -> 0x6eaf4 -> 0x56b34, with neutral stages, accuracy
// 100 then 95 and optional armor. Each fixture includes the final RAM state.
const C=RescueCombat;
for(const [rng,armor,hit,end] of [
  [1,false,true,1134826466],[1,true,true,2786419917],
  [7,false,false,4110167648],[19,true,false,4192217023],
  [43,false,true,487378260],[43,true,true,339990103],
  [98765,false,true,1722166686],[98765,true,true,2954895833],
  [123456789,false,true,2759103110],[123456789,true,true,3699820705]
]){
  const a=C.unit("Rattata",10),b=C.unit("Rattata",10),r={rng,trace:[]};
  a.abilities=[];b.abilities=armor?["Shell Armor"]:[];
  const result=C.hit(a,b,"Tackle",r);
  assert.deepEqual(r.trace.map(([n])=>n),armor?[100,100,16384,100]:[100,100,100,16384,100]);
  assert.equal(r.rng,end);assert.equal(!result.missed,hit);
}
const caps=(name,fx={},seed=1)=>{
  const a=C.unit("Rattata",10),b=C.unit("Rattata",10),r={rng:seed,trace:[]};
  a.abilities=[];b.abilities=[];a.fx=fx;b.hp=b.max=999;
  C.hit(a,b,name,r);
  return r.trace.map(([n])=>n);
};
assert.deepEqual(caps("Tackle",{sure:1}),[100,100,100,16384,100]);
assert.deepEqual(caps("Sonicboom"),[100]);
assert.deepEqual(caps("Growl"),[100]);
assert.deepEqual(caps("Double Kick"),[100,100,100,16384,100,100,100,100,16384,100]);
assert.equal(caps("Fury Swipes")[0],4);
console.log("Combat draw order, armor, misses, guaranteed, fixed and multi-hit branches passed.");
assert(RescueLayout.available,"Missing native layout builder or tables");
assert.equal(typeof window.RescueFloorBuilder,"function");
assert.equal(window.RescueFloorCore,undefined,"Legacy instruction image still loaded");
// Unicorn 0x4afac with external archive, entity and floor-type services
// stubbed. Hash the entire tile buffer and ordered [cap,state before draw] pairs.
const hash=data=>crypto.createHash("sha256").update(data).digest("hex").slice(0,16);
const vectors=[
  [493, 1, 524, 468, 398, 2242566216, 3255, "8be2ccfea83f8373", "2b31e412b8bc69b9"],
  [0, 1, 284, 1403, -1, 1920063594, 1213, "b735bd6de99fb9d7", "50f73875f9077bc9"],
  [0, 98765, 190, 357, -1, 284957256, 947, "8d4524c500f54989", "2f6959c07553b7ff"],
  [100, 1, 428, 511, -1, 2072683606, 5777, "de54b01f08af3ee6", "7d6a8803a3aa07e5"],
  [100, 98765, 1406, 1293, -1, 3784010208, 1307, "a8340af33803d852", "d5495ddea535c6e9"],
  [102, 1, 513, 1239, -1, 3321098752, 11775, "fe5fda2342ac02f2", "a574c2224f344135"],
  [102, 98765, 303, 248, -1, 2266736947, 8410, "6e400d1fa04cd9f5", "27eed59c5be860f6"],
  [11, 1, 303, 432, -1, 3598881085, 3668, "276a9918a1510e35", "0eeda9f3f9381e21"],
  [11, 98765, 1382, 1378, -1, 3921235012, 7191, "1c8b348b5dd4b5ba", "99d566cdd0fbf0fb"],
  [110, 1, 369, 1377, -1, 663120439, 6826, "cfca8c35022a5611", "91d1bba156fc5973"],
  [110, 98765, 230, 340, -1, 3009867155, 3322, "eb768905c22556bf", "6eec680cd3a60392"],
  [1272, 1, 1110, 1163, -1, 4067036430, 3353, "d9be4b44e9b6a3e4", "6b708c294af0356f"],
  [1272, 98765, 1236, 322, -1, 1787481560, 13603, "a9465a51a8ecdf9e", "88c22cb436d81a55"],
  [1302, 1, 195, 124, -1, 772864639, 2498, "5aaee10c77b16540", "f7a1ea252eca4d4f"],
  [1302, 98765, 1384, 469, -1, 1415346757, 2408, "8fa497e07da483e6", "8d658163abdf98fd"],
  [150, 1, 1367, 681, -1, 2695919199, 8802, "85c2c82c03f1cd21", "5781e02f6689179d"],
  [150, 98765, 253, 1218, -1, 2364441671, 9046, "145539b4ecc82b0b", "3b888085d13c3da1"],
  [16, 1, 793, 3735495, -1, 1566083942, 1, "bbd4733aca9e1e56", "219f82ec66ebe62a"],
  [16, 98765, 793, 3735495, -1, 3918169314, 1, "bbd4733aca9e1e56", "c192b52965c2c61d"],
  [170, 1, 745, 764, -1, 3013022072, 1671, "d4f04ed30fd0fd4e", "938aa41b082d967a"],
  [170, 98765, 812, 1537, -1, 1994795786, 1561, "6b2df6623990383f", "0ff68e3c00b4907b"],
  [1763, 1, 940, 1300, -1, 3013022072, 1671, "07787ca2206b2e72", "d973c13461ca5519"],
  [1763, 98765, 1357, 643, -1, 483990153, 2068, "f04b7d07be338455", "06ee504c09e16063"],
  [178, 1, 371, 709, -1, 3303760380, 2275, "22742e2748178eea", "3ce41bcd4b60dbc1"],
  [178, 98765, 418, 541, -1, 2230931571, 2202, "ded29698ca5e5ab2", "2c017a606d4eb06e"],
  [192, 1, 526, 433, -1, 1519286124, 5491, "47c3256907ab0b43", "06dffd054442c66b"],
  [192, 98765, 248, 864, -1, 2540602534, 4541, "14cf2677f7f7c4e5", "b0939ca89aeded91"],
  [241, 1, 240, 1371, -1, 2327544898, 24741, "fbad8dd0c282c938", "9835bfa95fb181cd"],
  [241, 98765, 901, 1013, -1, 1510826900, 24775, "195c31ff9c34cf1d", "7a3a3239445f351f"],
  [3, 1, 581, 176, -1, 722914294, 4081, "094d5eae0353f501", "81631351d6b8b3d1"],
  [3, 98765, 175, 1519, -1, 592550716, 2207, "16de08be36dfbb85", "0097c81bba1ef412"],
  [30, 1, 791, 941, -1, 180886974, 4073, "6e9814627915221c", "7d4e1426eda2b9fa"],
  [30, 98765, 197, 531, -1, 966423973, 3464, "45ec3337c442eb8e", "5a4689925c2f0340"],
  [408, 1, 151, 1271, -1, 2337761143, 2154, "319eb33b828f3ed0", "b802efc832ff34d6"],
  [408, 98765, 350, 908, -1, 349946200, 2467, "3b5f9d7ec0325b1f", "9499a6f86674a7b5"],
  [45, 1, 572, 1028, -1, 3033938504, 2743, "40bdc9bd752e2f41", "7ca96570968da16b"],
  [45, 98765, 512, 1027, -1, 1842830850, 2529, "dbb88fa1bba7c734", "f771bd626e6a018a"],
  [46, 1, 1110, 297, -1, 121136752, 2703, "ea8390c2c14a120c", "f333a7a55e3b8146"],
  [46, 98765, 1010, 197, -1, 1807624424, 2835, "a31998d7012ea3c2", "d908c4c1fc88efe5"],
  [740, 1, 345, 1080, -1, 194678070, 4273, "dafbc0acfd112619", "549f067270af27d3"],
  [740, 98765, 260, 285, -1, 317197528, 1571, "7e1c02d9b830010e", "e4bb31d90b77fd21"],
  [741, 1, 1588, 1377, -1, 738166186, 7549, "6d026aefb5a13ddf", "343f6da8165436d8"],
  [741, 98765, 231, 372, -1, 2125037388, 5775, "829eb06d4ce6b428", "af8b13524c6fdd48"],
  [742, 1, 1295, 521, -1, 304180101, 4140, "f8a6d56a3f345a0e", "7af8ed23f056a9a0"],
  [742, 98765, 1518, 257, -1, 3415255147, 2498, "16e7b5788045c135", "da8bdc4a11a97f23"],
  [743, 1, 1405, 1353, -1, 3854032856, 10791, "b30c3effea036bbf", "186de6257047ceb8"],
  [743, 98765, 734, 801, -1, 4119528988, 9663, "bd3579ab45d2bae0", "10d8ec465ccd855f"],
  [744, 1, 143, 887, -1, 857997277, 9268, "8ad69c69cefa9182", "60807f1c91405c5f"],
  [744, 98765, 1273, 251, -1, 2854021130, 8473, "bea828afb453a3e4", "39443f8ae7dbd9a7"],
  [745, 1, 176, 1237, -1, 1694178064, 4079, "c9c5ea7a3e2907fa", "df615011bdf2a0bb"],
  [745, 98765, 1578, 752, -1, 1539817223, 3478, "a187bc8142361d7d", "e5bd1a02d316c06b"],
  [746, 1, 212, 1279, -1, 815451477, 6812, "39169ccbaf578967", "09e3caf2adc5fe36"],
  [746, 98765, 398, 1274, -1, 1372063342, 6069, "df32e9b29abb7e0e", "4e238d1410081de4"],
  [92, 1, 459, 3735495, -1, 3252065780, 363, "be2fa72aff6a0f14", "13a2ee574ed6dca2"],
  [92, 98765, 459, 3735495, -1, 4259256976, 363, "be2fa72aff6a0f14", "3be24cdb161be883"],
];
for(const [id,rng,...expected] of vectors){
  const r={rng,trace:[]},f=RescueLayout.generate(r,id);
  assert.deepEqual([f.start,f.goal,f.keeper,r.rng,r.trace.length,hash(f.bytes),hash(JSON.stringify(r.trace))],expected,"Layout "+id+" seed "+rng);
}
console.log(vectors.length,"B24E terrain, spawn flag, draw sequence and final state comparisons passed.");

// The native generator is fast enough to run this on every regression pass.
{
  const rows=Array.from({length:1764},(_,id)=>{
    const r={rng:1,trace:[]},f=RescueLayout.generate(r,id);
    return [id,1,f.start,f.goal,f.keeper,r.rng,r.trace.length,hash(f.bytes),hash(JSON.stringify(r.trace))];
  });
  assert.equal(crypto.createHash("sha256").update(JSON.stringify(rows)).digest("hex"),
    "6c55f51fcd8c7da13b35ceec3222cc8c2ff07a48999cfbc924f06c70eb1f05f5");
  console.log("All 1,764 B24E layout records matched at seed 1.");
}
