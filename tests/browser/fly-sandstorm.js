"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(p => {
    p.flags.visitedSections = ["PALLET_TOWN", "ROUTE_4_POKECENTER", "ROUTE_10_POKECENTER"];
  }, {map: "PalletTown", x: 10, y: 10});
  try {
    await s.boot();
    const open = async () => {
      await s.eval(() => { Game.townMap({fly:true}); });
      await s.page.waitForSelector(".town-map.flying");
    };
    const region = () => s.page.locator(".tm-map").getAttribute("alt");
    const travel = async map => {
      await s.press("Escape");
      await s.eval(async map => {
        await Overworld.resume();
        await Overworld.teleport({map, x: 5, y: 9, facing: "up"});
      }, map);
      await s.wait(700);
      await open();
    };
    await open();
    await s.press("r");
    assert.equal(await region(), "Map of Kanto");
    await travel("LittlerootTown");
    assert.equal(await region(), "Map of Hoenn");
    assert.equal(await s.eval(() => Game.player.flags.visitedHoenn), true);
    await travel("PalletTown");
    await s.press("r");
    assert.equal(await region(), "Map of Hoenn");
    await s.press("Escape");
    await s.eval(() => { delete Game.player.flags.visitedHoenn; });
    await open();
    await s.press("r");
    assert.equal(await region(), "Map of Hoenn");
    await s.press("Escape");
    console.log("Fly region checks passed");

    for (const options of [{move:"Sandstorm"}, {anim:"general", id:"SANDSTORM_CONTINUES"}]) {
      const coverage = await s.eval(async options => {
        const field = document.querySelector("#field");
        field.classList.remove("hidden");
        const play = BattleAnim.play({...options, field, sprites:[null,null], attacker:0, target:1, seed:7});
        const canvas = field.querySelector(".battle-anim-screen");
        const ctx = canvas.getContext("2d");
        let best = 0;
        for (let frame = 0; frame < 300 && canvas.isConnected; frame++) {
          await new Promise(requestAnimationFrame);
          const {width, height} = canvas;
          let covered = width;
          for (const y of [0,72,143]) {
            const pixels = ctx.getImageData(0, Math.floor(y*height/144), width, 1).data;
            let count = 0;
            for (let j=3; j<pixels.length; j+=4) if (pixels[j]) count++;
            covered = Math.min(covered, count);
          }
          best = Math.max(best, covered / width);
          if (best === 1) break;
        }
        if (!await play) throw Error("Animation failed");
        return best;
      }, options);
      console.log(options, coverage);
      assert.equal(coverage, 1, "Sand should span the top, middle and bottom in the same frame");
    }
    assert.deepEqual(s.errors.filter(e => !/^Failed to load resource:/.test(e)), []);
  } finally { await s.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
