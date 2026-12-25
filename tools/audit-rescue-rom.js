// Usage: node tools/audit-rescue-rom.js /path/to/B24E.gba
// Read-only. Compare decoded records with the cartridge, then measure which
// generator the game actually uses for each playable floor at preseed 1.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const rom = fs.readFileSync(process.argv[2]);
assert.equal(crypto.createHash("sha256").update(rom).digest("hex"),
  "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68");
require("../tests/browser/lib").loadHeadless();
const word = i => rom.readUInt16LE(i);
const addr = i => rom.readUInt32LE(i) - 0x08000000;
const records = RescueRecordData;
function recordString(ref) {
  const start = addr(ref);
  return rom.toString("latin1", start, rom.indexOf(0, start)).replaceAll("~27", "'");
}
assert.deepEqual(records.log, Array.from({length:32}, (_,i)=>recordString(0x10b04c+4*i)));
assert.deepEqual(records.wishes, Array.from({length:5}, (_,i)=>recordString(0x10579c+8*i)));
assert.deepEqual(records.strength, [...rom.subarray(0x1074fc,0x107504)]);
assert.deepEqual(records.money, Array.from({length:100}, (_,i)=>rom.readUInt32LE(0x10a3f0+4*i)));
assert.deepEqual(records.offsets, Array.from({length:25}, (_,i)=>[rom.readInt16LE(0xf4468+4*i),rom.readInt16LE(0xf446a+4*i)]));
console.log("Adventure Log and wish tables matched.");
const D = RescueVerified;
const root = 0x4cb834;
const [zones, layouts, loot, wild, traps] = [0, 4, 8, 12, 16].map(offset => addr(root + offset));
assert.equal(D.pins.length, 64);
D.pins.forEach((pin, i) => assert.deepEqual(pin, [word(0xd3f14 + 4*i), word(0xd3f16 + 4*i)], "pin " + i));

// The supplied floor rows omit the reserved byte at 9 and floor number at 17.
const offsets = [0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,18,19,20,21,22];
assert.equal(D.floors.length, 64);
assert.equal(D.floors.flat().length, 1767);
D.floors.forEach((zone, z) => zone.forEach((row, j) => {
  const start = addr(zones + 4*z) + 16*(j+1);
  const refs = Array.from({length:7}, (_, i) => word(start + 2*i));
  const label = "zone " + z + " floor " + (j+1);
  assert.deepEqual([row[27], row[26], ...row.slice(21,26)], refs, label + " references");
  assert.deepEqual(row.slice(0,21), offsets.map(i => rom[layouts + 28*refs[0] + i]), label + " parameters");
}));
assert.equal(D.traps.length, 148);
D.traps.forEach((row, i) => assert.deepEqual(row,
  Array.from({length:20}, (_, j) => word(addr(traps + 4*i) + 2*j)), "trap table " + i));

assert.equal(RescueLoot.length, 178);
RescueLoot.forEach(({categories, choices}, i) => {
  const weights = Array(252).fill(0);
  for (const [id, weight] of categories) weights[id] = weight;
  for (const [id, weight] of Object.values(choices).flat()) weights[id+12] = weight;
  const actual = [];
  // A word over 30000 encodes a run of zero thresholds.
  for (let pos = addr(loot + 4*i); actual.length < 252; pos += 2) {
    const value = word(pos);
    if (value > 30000) actual.push(...Array(value-30000).fill(0));
    else actual.push(value);
  }
  assert.deepEqual(weights, actual, "item table " + i);
});
assert.equal(RescueSpawns.tables.length, 839);
RescueSpawns.tables.forEach((table, i) => {
  const rows = [];
  for (let pos = addr(wild + 4*i); word(pos) & 511; pos += 8) {
    assert.equal(word(pos+2),word(pos+4),"Monster House thresholds " + i);
    rows.push([word(pos) & 511, word(pos) >>> 9, word(pos+2)]);
  }
  assert.deepEqual(table, rows, "wild table " + i);
});
let compared = 0;
const skipped = [];
for (let i = 0; i < 422; i++) {
  const name = RescueLearnsets.species[i][0], stats = RescueBattle.profiles[name];
  if (!stats) { skipped.push([i,name]); continue; }
  assert.deepEqual([stats.hp,stats.atk,stats.spAtk,stats.def,stats.spDef],
    [30,36,38,40,42].map(off => word(0x357b98 + 72*i + off)), "base stats " + i);
  compared++;
}
console.log("ROM tables matched. Base stat rows compared", compared, "without a profile", skipped);

// Independent of the move and item importers. The first accuracy byte
// sits at +14. The critical rate is at +19, not the AI chance at +16.
const types = "None Normal Fire Water Grass Electric Ice Fighting Poison Ground Flying Psychic Bug Rock Ghost Dragon Dark Steel".split(" ");
const moveBytes = {weight:13, first:14, accuracy:15, aiChance:16, strikes:17, crit:19,
  coat:20, snatch:21, mouth:22, frozenAI:23, ignoresTaunt:24, range:25};
assert.equal(RescueCombatData.moves.length, 413);
RescueCombatData.moves.forEach((move, i) => {
  const pos = 0x3679a0 + 36*i;
  assert.equal(RescueEffects.caps[i],rom[pos+18],"Ginseng limit " + i);
  assert.deepEqual([move.power, move.type, move.target, move.aiTarget, RescueLearnsets.moves[i][1]],
    [word(pos+4), types[rom[pos+6]], word(pos+8), word(pos+10), rom[pos+12]], "move " + i);
  for (const [field, offset] of Object.entries(moveBytes))
    assert.equal(Number(move[field]), rom[pos+offset], "move " + i + " " + field);
});
assert.equal(RescueCombatData.items.length, 240);
RescueCombatData.items.forEach((item, i) => {
  const pos = 0x30cc28 + 32*i;
  assert.deepEqual([item.price, item.sell, item.category, item.move],
    [rom.readUInt32LE(pos+4), rom.readUInt32LE(pos+8), rom[pos+12], word(pos+24)], "item " + i);
});

// Trace the explicit unsupported-status return in an in-memory copy only.
// No disk changes or mutation of the live combat object. This is a list
// for review, not a claim that every other move works in every context.
const source = fs.readFileSync(require.resolve("../game/rescue-combat.js"), "utf8");
const fallback = "if(name&&nonDamage.has(normalize(name)))return false;";
assert(source.includes(fallback), "Recheck status fallback after combat changes");
const instrumented = source.replace("window.RescueCombat=", "")
  .replace("return {change,unit", "return {support,change,unit")
  .replace(fallback, 'if(name&&nonDamage.has(normalize(name)))return "fallback";');
const probe = require("node:vm").runInThisContext(instrumented);
const moves = RescueLearnsets.moves.map(([name], id) => [id, name])
  .filter(([,name]) => probe.support(probe.unit("Pikachu",40), probe.unit("Bulbasaur",40), name, {}) === "fallback");
const items = RescueItems.additional.map(id => [id, RescueCombatData.items[id].name]).sort((a,b) => a[0]-b[0]);
console.log("Status fallback", moves.length, JSON.stringify(moves));
console.log("Additional bag IDs", items.length, JSON.stringify(items));

const counts = {}, substitutes = {22:0,26:0,73:0,74:0};
let weather = 0;
for (const [key, zone] of Object.entries(Rescue.zones)) {
  for (let floor = 1; floor <= zone.floors.length; floor++) {
    const f = Rescue.generate(1, floor, Number(key));
    counts[f.layout] = (counts[f.layout] || 0) + 1;
    if (f.params?.weather) weather++;
    if (Object.hasOwn(substitutes, f.theme)) substitutes[f.theme]++;
  }
}
console.log("Runtime observations at preseed 1", {counts, weather, substitutes});
