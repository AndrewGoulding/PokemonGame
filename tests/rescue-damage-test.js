"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const C=RescueCombat,D=RescueCombatData,examples=require("./fixtures/rescue-damage.json");
const cents=n=>Number(n.toFixed(2));
assert.equal(examples.length,5);
for(const e of examples){
  const {attacker,defender,move,modifiers:m,inputs:{A,P,D:def,L}}=e;
  const a=C.unit(attacker.name,attacker.level),b=C.unit(defender.name,defender.level);
  const data=D.moves[move.id],special=D.split.Special.includes(data.type);
  assert.equal(RescueLearnsets.moves[move.id][0],move.name);
  assert.deepEqual([special?a.spAtk:a.atk,data.power,special?b.spDef:b.def,a.level],[A,P,def,L],e.title);
  assert.equal(cents(C.baseDamage(A,P,def,L)),e.base_damage_log_formula,e.title);
  assert.equal(C.effectiveness(data.type,b.types),m.type_mult);
  if(m.burn!==1)a.fx.status="Burned";
  const args=[a,b,data,m.crit>1,m.weather>1?"sun":undefined];
  assert.equal(cents(C.beforeVariance(...args)),e.final_damage_before_variance,e.title);
  const range=D.mod.random_variance_range.map(v=>C.damage(...args,v));
  assert.deepEqual(range,e.final_damage_range_with_variance,e.title);
}
assert.equal(C.baseDamage(1,1,255,1),1);
assert.equal(C.baseDamage(1,1,1000,1),1);
assert.equal(C.damage(C.unit("Charmander",1),C.unit("Gastly",100),{type:"Normal",power:1},false,null,0.875),1);
console.log("All five supplied base values, modified values and damage ranges passed.");
