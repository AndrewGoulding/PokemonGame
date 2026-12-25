"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const s = await T.start(p => { p.flags.gameClear = true; }, { map: "CeruleanCity", x: 1, y: 14, facing: "up" });
  try {
    await s.boot();
    const states = await s.eval(() => {
      const p = Game.player, f = p.flags;
      const guard = () => Overworld.people().some(m => m.def.flag === "FLAG_HIDE_CERULEAN_CAVE_GUARD");
      const loaded = guard();
      delete f.gameClear;
      Overworld.refreshPeople();
      const before = guard();
      League.record(f, p.party, p);
      Overworld.refreshPeople();
      return [loaded, before, guard(), !!f.canLinkWithRS, Sevii.leagueClosed(f)];
    });
    assert.deepEqual(states, [false, true, false, false, true]);
    await s.walk("up", 2);
    await s.page.waitForFunction(() => Overworld.position().map === "CeruleanCave_1F", null, { timeout: 5000 });
    console.log("Champion save and first Hall of Fame entry unlock Cerulean Cave before the Sapphire.");
  } finally { await s.close(); }
})();
