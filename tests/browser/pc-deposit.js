"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const missing = [];
  const s = await T.start(p => {
    p.party.push(Party.create("Pikachu", 12), Party.create("Meowth", 15));
    p.boxes[0][0] = Party.create("Eevee", 14);
  }, { map: "ViridianCity_PokemonCenter_1F", x: 11, y: 2, facing: "up" }, {onMissing: url => { if (url !== "/favicon.ico") missing.push(url); }});
  try {
    await s.boot();
    await s.eval(() => {
      // Observe the actual cursor tiles and their positions on the storage canvas.
      window.framesDrawn = [];
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(img, ...args) {
        if (img.src?.endsWith("/pc/cursor.png")) {
          window.pcCanvas = this.canvas;
          const m = this.getTransform();
          framesDrawn.push([args[1] / 32, m.e / m.a, m.f / m.d]);
        }
        return draw.call(this, img, ...args);
      };
    });
    // Select Deposit at Bill's PC and store the second party member twice.
    for (let i = 0; i < 30; i++) {
      if (await s.eval(() => document.getElementById("textbox").textContent.includes("withdraw a Pokémon"))) break;
      await s.press("z", 70);
      await s.wait(260);
    }
    await s.press("ArrowDown");
    await s.press("z");
    await s.page.waitForFunction(() => framesDrawn.length);
    await s.wait(900);
    await s.press("ArrowRight");
    for (const i of [0, 1]) {
      await s.press("z");
      await s.press("z");
      if (i) await s.press("ArrowRight");
      await s.wait(300);
      await s.shot("store-" + i);
      // Read the label and capacity inside the gold picker, excluding the border.
      assert(await s.eval(() => {
        const ctx = pcCanvas.getContext("2d");
        return [72, 88].every(y => {
          const pixels = ctx.getImageData(128, y, 64, 16).data;
          return pixels.some((v, k) => k % 4 === 0 && v === 98 && pixels[k+1] === 98 && pixels[k+2] === 98);
        });
      }), "Box and capacity should both use dark lettering");
      await s.eval(() => { framesDrawn.length = 0; });
      await s.press("z");
      await s.page.waitForFunction(n => Game.player.party.length === n, 2 - i, {timeout: 20000});
      const frames = await s.eval(() => framesDrawn);
      const dest = i ? 100 : 124;
      assert(frames.some(([f,x,y]) => f === 3 && x === dest && y === 40));
      assert(frames.some(([f,x,y]) => f === 2 && x === dest && y === 39));
      assert(frames.at(-1)[0] < 2 && frames.at(-1)[1] === 152);
      assert.equal((await s.player()).boxes[i][1-i].species, i ? "Meowth" : "Pikachu");
      await s.shot("deposited-" + i);
      await s.press("z");
    }
    assert.deepEqual((await s.player()).party.map(r => r.species), ["Charizard"]);
    assert.deepEqual(missing, []);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
  } catch (e) {
    console.log(s.errors.slice(0,2), await s.eval(() => framesDrawn.slice(-15)));
    await s.shot("deposit-failure");
    throw e;
  } finally { await s.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
