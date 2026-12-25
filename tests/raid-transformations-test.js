"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();

const ally = (trainer, species, item, leader = true) => ({
  trainer, leader, set: {species, item, level: 40, moves: ["Tackle"], teraType: "Water"}
});
function raid(raidAllies, tera = true) {
  const b = new Battle({
    seed: 42, raid: 5, raidAllies, wild: true,
    p1: {name: "Player", tera, team: [{species: "Venusaur", level: 40, item: "venusaurite", moves: ["Tackle"]}]},
    p2: {name: "Boss", team: [{species: "Shuckle", level: 60, moves: ["Splash"], raidHp: 50}]}
  });
  b.start();
  return b;
}
function turn(b, both = false) {
  assert(b.choose("p1", {type:"move", move:0, mega:both, tera:both}).ok);
  assert(b.choose("p2", {type:"move", move:0}).ok);
}
const b = raid([ally("Brock","Steelix"), ally("Lorelei","Slowbro"), ally("Gary","Alakazam")]);
turn(b);
assert.deepEqual(b.raidAllies.map(m=>m.species), ["Steelix-Mega","Slowbro-Mega","Alakazam-Mega"]);
assert(!b.sides.p1.megaUsed && !b.sides.p1.teraUsed);
assert(b.getRequest("p1").active.canMega && b.getRequest("p1").active.canTera);
const firstMove = b.events.findIndex(e=>e[0]==="move");
for (const m of b.raidAllies) {
  assert.equal(m.terastallized,"Water");
  assert.deepEqual(m.teraBaseTypes,DEX[m.species].types);
  assert.deepEqual(b.events.slice(0,firstMove).filter(e=>e[1]===m.ident).map(e=>e[0]).filter(t=>["-mega","-terastallize"].includes(t)),["-mega","-terastallize"]);
}
b.damage(b.raidAllies[0], b.raidAllies[0].hp);
turn(b,true);
assert.equal(b.sides.p1.active.species,"Venusaur-Mega");
assert(b.sides.p1.active.terastallized);
for (const type of ["-mega","-terastallize"]) assert.equal(b.events.filter(e=>e[0]===type).length,4);

const other = raid([ally("Blaine","Charizard","charizardite-y"),ally("Leaf","Onix"),ally("Local","Gyarados",null,false)],false);
turn(other);
assert.equal(other.raidAllies[0].species,"Charizard-Mega-Y");
assert.deepEqual(other.raidAllies.map(m=>!!m.terastallized),[true,true,false]);
assert(!other.raidAllies[1].mega && !other.raidAllies[2].mega);

RaidDens.setTeams({Blaine:()=>[[{species:"Charizard",level:62,item:"charizardite-y",teraAce:true,teraType:"Flying"}]]});
const picks = RaidDens.allies(RaidDens.DENS[0],{stars:5,level:60},["Blaine","Agatha","Red"],()=>0.5);
assert(picks.every(a=>a.leader));
assert.equal(picks[0].record.item,"charizardite-y");
assert.equal(picks[0].record.teraType,"Flying");
console.log("Invited raid Megas, Tera, trainer independence, recovery and variant selection passed.");
