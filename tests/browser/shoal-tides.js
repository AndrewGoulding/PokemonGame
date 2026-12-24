"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const coast = {map: "Route125", x: 22, y: 20, facing: "up"};
  const s = await T.start(p => {
    p.flags.hoenn = {init:true, f:{}, v:{}, pos:{}, mov:{}};
  }, coast);
  try {
    await s.boot();
    const states = await s.eval(async coast => {
      const entry = {map:"ShoalCave_LowTideEntranceRoom", x:20, y:29, facing:"up"};
      const flags = [];
      async function visit() {
        await Overworld.teleport(entry);
        flags.push(Game.hoenn.flag("FLAG_SYS_SHOAL_TIDE"));
      }
      await visit();
      Player.advanceClock(Game.player, 300);
      await Overworld.teleport({map:"ShoalCave_LowTideInnerRoom", x:19, y:5, facing:"down"});
      await visit();
      await Overworld.teleport(coast);
      await visit();
      await Overworld.teleport(coast);
      Player.advanceClock(Game.player, 300);
      await visit();
      return flags;
    }, coast);
    assert.deepEqual(states, [true, true, false, true]);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("Shoal Cave keeps the tide on interior trips and updates it on re-entry.");
  } finally { await s.close(); }
})();
