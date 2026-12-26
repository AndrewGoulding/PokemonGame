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
assert.deepEqual(b.events.slice(0,firstMove).filter(e=>["-mega","-terastallize"].includes(e[0])).map(e=>e.slice(0,2)),
  b.raidAllies.flatMap(m=>[["-mega",m.ident],["-terastallize",m.ident]]));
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

// An eligible ace can be tied for level. Alternatives
// still belong to the rematch team and retain their own Tera settings.
RaidDens.setTeams({Misty:()=>[
  [{species:"Staryu",level:18}],
  [{species:"Lapras",level:56},{species:"Gyarados",level:60,teraType:"Dragon"},
    {species:"Starmie",level:60,teraAce:true,teraType:"Psychic",item:"starminite"}]
]});
const misty = roll => RaidDens.allies({type:"Fire"}, {stars:5,level:40}, ["Misty","Blue","Red"], ()=>roll)[0].record;
const ace = misty(0.649);
assert.equal(ace.species,"Starmie");
assert.equal(ace.teraType,"Psychic");
assert.equal(misty(0.65).species,"Lapras");
const fish = misty(0.999);
assert.equal(fish.species,"Gyarados");
assert.equal(fish.teraType,"Water");
const water = raid([{trainer:"Misty",leader:true,set:Party.toBattleSet(fish)}]);
turn(water);
assert.equal(water.raidAllies[0].species,"Gyarados-Mega");
assert.equal(water.raidAllies[0].terastallized,"Water");
assert.equal(RaidDens.allyRecord("Blue",{species:"Gyarados",teraType:"Dragon"}).teraType,"Dragon");
console.log("Ace selection, alternatives and Misty's Water Tera Mega Gyarados passed.");

// An unsuitable ace must never bypass the type filter, even at the lowest roll.
RaidDens.setTeams({Red:()=>[[{species:"Pikachu",level:75,teraAce:true},
  {species:"Venusaur",level:72},{species:"Blastoise",level:72}]]});
const counter = roll => RaidDens.allies({type:"Ground"},{stars:5,level:75,species:"Gyarados"},["Red"],()=>roll)[0];
assert.equal(counter(0).record.species,"Venusaur");
assert.equal(counter(0.99).record.species,"Blastoise");
// A trainer with no super-effective attacks cannot occupy a raid slot.
RaidDens.setTeams({Red:()=>[[{species:"Wobbuffet",level:75,teraAce:true}]]});
const replacements = RaidDens.allies({type:"Ghost"}, {stars:1,level:12}, ["Red"], ()=>0.5);
assert.equal(replacements.length,3);
assert(!replacements.some(a=>a.identity==="Red"));
RaidDens.setTeams({});
const trainers = [...RaidDens.LEADERS,...RaidDens.OTHERS].map(t=>t.name);
for (const type of Object.keys(TYPE_CHART)) {
  for (const stars of [1,2,3,4,5]) {
    const den = {type,map:"Route1"}, raid = {stars,level:RaidDens.LEVELS[stars]};
    for (let i=-3;i<trainers.length;i+=3) {
      const allies = RaidDens.allies(den,raid,i<0?[]:trainers.slice(i,i+3),()=>stars/6);
      assert.equal(allies.length,3,type);
      for (const {trainer,record} of allies) {
        assert(Party.toBattleSet(record).moves.some(name=>{
          const move = MOVES[name];
          return move.power>0 && move.cat!=="Status" && Damage.typeEffectiveness(move.type,[type])>1;
        }),trainer+" "+record.species+" vs "+type+" "+stars);
      }
    }
  }
}
console.log("All raid types and star tiers have three allies with super-effective attacks.");
