"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
function battle(move="Soak",species="Mew",foe="Shuckle",reply="Splash"){
  const b=new Battle({seed:7,p1:{name:"A",team:[{species,level:50,moves:[move]},{species:"Eevee",level:50,moves:["Tackle"]}]},
    p2:{name:"B",team:[{species:foe,level:50,moves:[reply]}]}});
  b.start();
  const u=b.sides.p1.active,t=b.sides.p2.active;
  const turn=()=>{for(const id of ["p1","p2"])assert(b.choose(id,{type:"move",move:0}).ok);};
  const use=name=>{const m=b.getActiveMove(name);return b.statusMove(u,m.target==="self"?u:t,m);};
  return {b,u,t,turn,use};
}
{
  const {u,t,turn}=battle("Sketch","Smeargle","Parasect","False Swipe");
  t.stats.spe=400;
  turn();
  assert.equal(u.moves[0].name,"False Swipe");
  assert.equal(u.moves[0].pp,40);
  assert.equal(u.moves[0].maxpp,40);
}
{
  const {t,turn,use}=battle();
  turn();
  assert.deepEqual(t.types,["Water"]);
  assert(!use("Soak"));
  assert(use("Forest's Curse"));
  assert(use("Trick-or-Treat"));
  assert.deepEqual(t.types,["Water","Ghost"]);
  assert(use("Reflect Type"));
  assert(use("Camouflage"));
  assert(use("Conversion"));
  assert(use("Conversion 2"));
}
{
  const {b,u,t,turn,use}=battle("Skill Swap");
  const before=[u.ability,t.ability];
  turn();
  assert.deepEqual([u.ability,t.ability],before.reverse());
  t.ability="Wonder Guard";
  assert(!use("Skill Swap"));
  b.switchIn(u.side,1);
  assert.equal(u.ability,u.baseAbility);
}
{
  const {u,t,use}=battle();
  assert(use("Role Play"));
  assert.equal(u.ability,t.ability);
  assert(use("Simple Beam"));
  assert.equal(t.ability,"Simple");
  t.status="slp";
  assert(use("Worry Seed"));
  assert.equal(t.status,"");
  assert(use("Entrainment"));
  assert.equal(t.ability,u.ability);
}
{
  const {b,u,t,use}=battle();
  t.boosts.atk=2;t.boosts.def=1;
  assert(use("Power Swap"));assert.equal(u.boosts.atk,2);
  assert(use("Guard Swap"));assert.equal(u.boosts.def,1);
  assert(use("Heart Swap"));assert.equal(t.boosts.def,1);
  assert(use("Topsy-Turvy"));assert.equal(t.boosts.atk,-2);
  assert(use("Psych Up"));assert.deepEqual(u.boosts,t.boosts);
  const orig={...u.stats};
  assert(use("Power Split"));assert.equal(u.stats.atk,t.stats.atk);
  assert(use("Guard Split"));assert.equal(u.stats.def,t.stats.def);
  b.switchIn(u.side,1);
  assert.deepEqual(u.stats,orig);
}
{
  const {b,u,t,use}=battle();
  t.types=["Grass"];
  assert(use("Rototiller"));assert.equal(t.boosts.atk,1);
  assert(use("Flower Shield"));assert.equal(t.boosts.def,1);
  u.ability="Plus";
  assert(use("Magnetic Flux"));assert.equal(u.boosts.spd,1);
  u.status="psn";
  assert(use("Psycho Shift"));assert.equal(t.status,"psn");
  assert(use("Venom Drench"));assert.equal(t.boosts.spe,-1);
  t.hp=1;
  assert(use("Heal Pulse"));assert.equal(t.hp,1+Math.ceil(t.maxhp/2));
  t.lastMove="splash";
  const pp=t.moves[0].pp;
  assert(use("Spite"));assert.equal(t.moves[0].pp,pp-4);
  assert(use("Mind Reader"));assert(!use("Lock-On"));
  b.turn+=2;
  assert(!b.lockedOn(u,t));assert(use("Lock-On"));assert(b.lockedOn(u,t));
  assert(use("Happy Hour"));assert(u.side.happyHour);
  u.item="oran-berry";
  b.consumeItem(u);
  assert(use("Recycle"));assert(use("Bestow"));assert.equal(t.item,"oran-berry");
  assert(!use("Recycle"));
}
console.log("Sketch, type and ability changes, stat moves, targeting, status and item effects passed.");
