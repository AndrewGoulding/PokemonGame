"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const missing = [];
  const s = await T.start(p => {
    p.boxes[0][0] = Party.create("Pikachu", 12);
    p.boxes[0][1] = Party.create("Eevee", 14);
  }, { map: "ViridianCity_PokemonCenter_1F", x: 11, y: 2, facing: "up" }, {onMissing: url => { if (url !== "/favicon.ico") missing.push(url); }});
  try {
    await s.boot();
    await s.eval(() => {
      // Observe the actual cursor tiles and their positions on the storage canvas.
      window.framesDrawn = [];
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(img, ...args) {
        if (img.src?.endsWith("/pc/cursor.png")) {
          const m = this.getTransform();
          framesDrawn.push([args[1] / 32, m.e / m.a, m.f / m.d]);
        }
        return draw.call(this, img, ...args);
      };
    });
    // Open the terminal, choose Someone's PC, then Withdraw Pokémon.
    for (let i = 0; i < 30 && !await s.eval(() => framesDrawn.length); i++) {
      await s.press("z", 70);
      await s.wait(260);
    }
    assert(await s.eval(() => framesDrawn.length), "PC did not open");
    await s.wait(800);
    for (const i of [0, 1]) {
      if (i) await s.press("ArrowRight");
      await s.press("z");
      await s.eval(() => { framesDrawn.length = 0; });
      await s.press("z");
      await s.page.waitForFunction(n => Game.player.party.length === n, i + 2, {timeout: 18000});
      const frames = await s.eval(() => framesDrawn);
      for (const tile of [3, 2]) assert(frames.some(([f,x,y]) => f === tile && x === 152 && y === (tile === 3 ? 12 : 11) + 24*i));
      assert(frames.at(-1)[0] < 2);
      assert.equal(frames.at(-1)[1], 100 + 24*i);
      assert.equal((await s.player()).boxes[0][i], null);
    }
    assert.deepEqual((await s.player()).party.map(r => r.species), ["Charizard","Pikachu","Eevee"]);
    await s.shot("withdraw-complete");
    assert.deepEqual(missing, []);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
  } catch (e) {
    console.log(s.errors.slice(0,2), await s.eval(() => framesDrawn.slice(-15)));
    await s.shot("withdraw-failure");
    throw e;
  } finally { await s.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
