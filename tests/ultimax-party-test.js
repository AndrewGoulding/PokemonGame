"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const p=Player.create("RED"),U=Ultimax,P=UltimaxParty;
Object.assign(p.realms,{area:"kamurocho",debtCollected:true});
p.party=[Party.create("Bulbasaur",22)];
assert.deepEqual(P.roster(p).map(f=>f.lv),[1,1,22]);
p.party=Array.from({length:6},()=>Party.create("Bulbasaur",5));
const team=P.roster(p),before=p.party.map(m=>m.exp);
assert.equal(team.length,8);
const foes=[U.yakuza("Thug",6,"thug")];
const battle=U.create(team,foes);
battle.manualReserves=true;
for(const f of battle.allies){f.hp=1;f.status="burn";}
U.turn(battle,battle.allies.map(()=>({act:"defend"})));
assert(!battle.over);
assert(battle.allies.every(f=>!f.hp));
assert.equal(U.vacancy(battle),0);
assert.throws(()=>U.turn(battle,[]),/reserve/);
assert.throws(()=>U.replace(battle,4),/Invalid reserve/);
for(const i of [3,1,2,0]){
  const slot=U.vacancy(battle);
  U.replace(battle,i);
  assert.equal(battle.allies[slot].key,team[i+4].key);
  assert.equal(battle.reserve[i].hp,0);
  assert.throws(()=>U.replace(battle,i),/Invalid reserve/);
}
assert.equal(U.vacancy(battle),-1);
const loot=P.award(p,team,foes);
assert.equal(loot.exp,50);
assert.deepEqual(p.party.map((m,i)=>m.exp-before[i]),Array(6).fill(50));
p.realms=Realms.load(JSON.parse(JSON.stringify(p.realms)));
assert.deepEqual(P.roster(p).slice(0,2).map(f=>f.lv),[2,2]);
console.log("Independent levels, shared EXP, save reload and multiple reserve choices passed.");
