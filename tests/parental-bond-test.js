"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();

function hits(move) {
  const b = new Battle({ seed: 1, debug: true,
    p1: { name: "A", team: [{ species: "Kangaskhan", item: "kangaskhanite", level: 50, moves: [move] }] },
    p2: { name: "B", team: [{ species: "Snorlax", level: 100, moves: ["Splash"] }] }
  });
  b.start();
  b.random = () => 0.6; // Same roll on both strikes, no critical hits.
  let hp = b.sides.p2.active.hp;
  b.choose("p1", { type: "move", move: 0, mega: true });
  b.choose("p2", { type: "move", move: 0 });
  if (move === "Power-Up Punch") assert.equal(b.sides.p1.active.boosts.atk, 2);
  return b.events.filter(e => e[0] === "-damage").map(e => {
    const before = hp;
    hp = parseInt(e[2], 10);
    return before - hp;
  });
}

assert.deepEqual(hits("Tackle"), [28, 14]);
assert.deepEqual(hits("Double Kick"), [24, 24]);
assert.deepEqual(hits("Growl"), []);
assert.equal(hits("Power-Up Punch").length, 2);
assert.deepEqual(hits("Seismic Toss"), [50, 25]);
console.log("Parental Bond passed");
