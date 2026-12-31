"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  // The pickup by Route 36 is on the Violet City side of the map seam.
  const s = await T.start(p => {
    p.flags.pokedex = false;
    p.bag = {};
  }, {map:"VioletCity", x:7, y:17, facing:"up"});
  try {
    await s.boot();
    await s.eval(() => Screen.setCharDelay(1));
    await s.press("z");
    for (let i=0; i<40 && !await s.eval(() => Overworld.idle()); i++) await s.press("z",50);
    await s.page.waitForFunction(() => Overworld.idle() && Game.player.bag["pp-up"] === 1);
    await s.wait(1300);
    for (const key of ["Escape","ArrowDown","z","ArrowRight","z","z","z"]) {
      await s.press(key);
      await s.wait(250);
    }
    await s.page.waitForFunction(() => GbaMenus.showing === "multichoice");
    await s.press("z");
    await s.page.waitForFunction(() => !Game.player.bag["pp-up"]);
    assert.deepEqual(await s.eval(() => Game.player.party[0].moves[0]), {name:"Slash", pp:24, ppUps:1});
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("Picked up PP Up and increased Slash from 20 to 24 PP.");
  } finally {
    await s.close();
  }
})();
