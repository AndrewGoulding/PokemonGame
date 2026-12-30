"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const C=RescueCombat,D=RescueCombatData,examples=require("./fixtures/rescue-damage.json");
const cents=n=>Number(n.toFixed(2));
assert.equal(examples.length,5);
// B24E CalcDamage, using the stat inputs from the earlier log-model fixtures.
const results=[[24.17,24.17,21,27],[12.32,27.71,24,31],[10.05,33.91,30,38],
               [11.51,38.85,34,44],[13.32,6.66,6,7]];
for(const [i,e] of examples.entries()){
  const [base,modified,low,high]=results[i];
  const {attacker,defender,move,modifiers:m,inputs:{A,P,D:def,L}}=e;
  const a=C.unit(attacker.name,attacker.level),b=C.unit(defender.name,defender.level);
  const data=D.moves[move.id],special=D.split.Special.includes(data.type);
  assert.equal(RescueLearnsets.moves[move.id][0],move.name);
  assert.deepEqual([special?a.spAtk:a.atk,data.power,special?b.spDef:b.def,a.level],[A,P,def,L],e.title);
  assert.equal(cents(C.baseDamage(A,P,def,L)),base,e.title);
  assert.equal(C.effectiveness(data.type,b.types),m.type_mult);
  if(m.burn!==1)a.fx.status="Burned";
  const args=[a,b,data,m.crit>1,m.weather>1?"sun":undefined];
  assert.equal(cents(C.beforeVariance(...args)),modified,e.title);
  const range=[0xe000/65536,0x11fff/65536].map(v=>C.damage(...args,v));
  assert.deepEqual(range,[low,high],e.title);
}
assert.equal(C.baseDamage(1,1,255,1),1);
assert.equal(C.baseDamage(1,1,1000,1),1);
assert.equal(C.damage(C.unit("Charmander",1),C.unit("Gastly",100),{type:"Normal",power:1},false,null,0.875),0);
console.log("All five B24E base values, modified values and damage ranges passed.");
{
  const a=C.unit("Bulbasaur",10),b=C.unit("Pidgey",8),basic=D.moves[RescueLearnsets.moves.findIndex(([n])=>n==="attack")];
  const full=C.beforeVariance(a,b,{...basic},false);
  assert.equal(C.beforeVariance(a,b,basic,false),Math.round(full*32768)/65536);
  a.side=1;
  const wild=C.beforeVariance(a,b,basic,false);
  a.level=70;
  assert.equal(C.beforeVariance(a,b,basic,false),wild);
  assert.equal(wild,Math.round(C.baseDamage(a.atk,basic.power,b.def,70,a.atk)*32768)/65536);
}
