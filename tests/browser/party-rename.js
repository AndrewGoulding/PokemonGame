"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(p => {
    p.flags.pokedex = false; // Pokémon is the first START entry.
    p.party = [Party.create("Pikachu", 12)];
  }, {map:"Route1", x:10, y:6});
  try {
    await s.boot();
    const input = s.page.locator("#enter-text");
    const edit = async (text, key = "Enter") => {
      await s.page.waitForFunction(() => PartyMenu.showing);
      for (const k of ["z", "ArrowUp", "ArrowUp", "z"]) await s.press(k);
      await input.waitFor({timeout:5000});
      assert.equal(await input.getAttribute("maxlength"), "10");
      await input.fill(text);
      await s.press(key);
      await s.page.waitForFunction(() => PartyMenu.showing);
      return s.eval(() => Party.displayName(Game.player.party[0]));
    };
    await s.press("Enter");
    await s.wait(500);
    await s.press("z");
    assert.equal(await edit("Sparky"), "Sparky");
    assert.equal(await s.eval(() => Save.fromFile(Save.toFile(Game.player)).player.party[0].nickname), "Sparky");
    assert.equal(await edit("Cancel", "Escape"), "Sparky");
    assert.equal(await edit("Pikachu"), "Pikachu");
    assert(!(await s.player()).party[0].nickname);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("Party rename, save round trip, cancellation and species name reset passed.");
  } finally { await s.close(); }
})();
