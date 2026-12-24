"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();

for (const [steps, high] of [[0,true],[299,true],[300,false],[599,false],[600,true]]) {
  const p = Player.create("RED");
  Player.advanceClock(p, steps);
  assert.equal(Player.shoalHighTide(p), high);
  assert.equal(Player.shoalHighTide(Player.load(JSON.parse(Player.serialize(p))).player), high);
}

assert.equal(Catching.ballBonus("dusk-ball", {night:true}), 1);
assert.equal(Catching.ballBonus("dusk-ball", {underwater:true}), 1);
for (const [map, expected] of [
  ["MtMoon_1F", 3.5], ["UnovaChargestoneCave", 3.5], ["RuinsOfAlph_UndergroundHall", 3.5],
  ["GalarTunnelTop", 3.5], ["ShoalCave_LowTideEntranceRoom", 3.5],
  ["Route1", 1], ["AlolaHome", 1], ["PalletTown", 1]
]) {
  assert(WORLD_MAPS[map], map);
  const team = [{species:"Pikachu", level:10, moves:["Tackle"]}];
  const b = new Battle({seed:5, wild:true, p1:{name:"Red", team}, p2:{name:"Wild", team},
    catchContext:{underground:World.isUnderground(map)}});
  b.start();
  let bonus;
  const original = Catching.BALLS["dusk-ball"];
  try {
    Catching.BALLS["dusk-ball"] = ctx => (bonus = original(ctx));
    b.throwBall(b.sides.p1.active, "dusk-ball");
    assert.equal(bonus, expected, map);
  } finally { Catching.BALLS["dusk-ball"] = original; }
}
console.log("Dusk Ball battle bonuses and saved tide boundaries passed.");
