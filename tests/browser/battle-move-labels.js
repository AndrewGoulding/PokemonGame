"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
    await page.setContent('<body style="margin:0"><canvas width="240" height="160" style="width:960px;image-rendering:pixelated"></canvas>');
    for (const file of ["data/gba-menus.js", "ui/gba-menus.js"]) {
      await page.addScriptTag({ path: path.resolve(__dirname, "../..", file) });
    }
    const result = await page.evaluate(async () => {
      const canvas = document.querySelector("canvas");
      const pixels = () => canvas.getContext("2d").getImageData(0, 0, 240, 160).data;
      const show = (names) => GbaMenus.battleMoves(canvas, {
        moves: names.map(name => ({ name, type: "Fairy", pp: 30, maxpp: 30 }))
      });
      const empty = show(["", "", "", ""]);
      const baseline = pixels();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "x" }));
      await empty;
      const choice = show(["Baby-Doll Eyes", "Baby-Doll Eyes", "Light That Burns the Sky", "Thunderbolt"]);
      const actual = pixels();
      // The final "s" must still be visible at the end of both 64px slots.
      const hasFinalS = x => {
        const sample = GbaMenus.Surface();
        sample.text("s", x, 121, [72,72,72], [208,208,200], "small");
        const expected = sample.px;
        for (let y = 121; y < 137; y++) {
          for (let col = x; col < x + 5; col++) {
            const i = (240 * y + col) * 4;
            if (expected[i + 3] && expected[i] !== actual[i]) return false;
          }
        }
        return true;
      };
      let overflow = 0;
      for (let i = 0; i < actual.length; i += 4) {
        const x = i / 4 % 240;
        if (x >= 16 && x < 80 || x >= 88 && x < 152) continue;
        if (actual[i] !== baseline[i]) overflow++;
      }
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "z" }));
      return { overflow, complete: hasFinalS(75) && hasFinalS(147), index: (await choice).index };
    });
    assert.deepEqual(result, { overflow: 0, complete: true, index: 1 });
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, clip: {x:0,y:448,width:960,height:192} });
    console.log("Battle move names fit both columns and selection works.");
  } finally { await browser.close(); }
})();
