"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(p => {
    p.flags.pokedex = false; // Pokémon is the first START entry.
    p.party = [Party.create("Pikachu", 12)];
  }, {map:"Route1", x:10, y:6}, {out:"/tmp/party-rename"});
  try {
    await s.boot();

    const edit = async (keys, initial = "") => {
      await s.page.waitForFunction(() => PartyMenu.showing);
      for (const k of ["z", "ArrowUp", "ArrowUp", "z"]) await s.press(k);
      await s.page.waitForFunction(() => NamingScreen.active?.state.ready);
      assert.equal(await s.eval(() => NamingScreen.active.state.text), initial);
      assert.equal(await s.page.locator("#enter-text").count(), 0);
      if (!initial) await s.shot("nickname");
      for (const key of keys) {
        await s.press(key);
        if (key === "Backspace") await s.page.waitForFunction(() => NamingScreen.active.state.page === "lower" && NamingScreen.active.state.ready);
      }
      await s.page.waitForFunction(() => PartyMenu.showing);
      return s.eval(() => Party.displayName(Game.player.party[0]));
    };
    await s.press("Enter");
    await s.wait(500);
    await s.press("z");
    assert.equal(await edit(["z", "ArrowRight", "z", "x", "Backspace", "ArrowRight", "z", "Enter", "z"]), "Ac");
    assert.equal(await s.eval(() => Save.fromFile(Save.toFile(Game.player)).player.party[0].nickname), "Ac");
    assert.equal(await edit(["x", "Escape"], "Ac"), "Ac");
    assert.equal(await edit(["x", "x", "Enter", "z"], "Ac"), "Pikachu");
    assert(!(await s.player()).party[0].nickname);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("Party rename, save round trip, cancellation and species name reset passed.");
  } finally { await s.close(); }
})();
