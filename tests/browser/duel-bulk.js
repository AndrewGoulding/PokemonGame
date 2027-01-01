"use strict";
const T = require("./lib"), assert = require("node:assert/strict");

(async () => {
  const s = await T.start(p => {
    Realms.enter(p, "hub");
    Realms.enter(p, "duel");
    const trunk = {};
    const ids = Object.keys(YUGIOH_CARDS.packById).filter(id => KameGame.packOf(id) === "redeyes");
    ids.forEach((id, i) => trunk[id] = i < 5 ? 2 : 3);
    Object.assign(p.realms, {gotPackTokens:true, exp:99999, dp:150*304+1, trunk});
  }, {map:"RD_07", x:5, y:5, facing:"up"});
  const press = async (...keys) => { for (const k of keys) await s.press(k); };
  const inventory = () => press("m","z","z","ArrowDown","ArrowRight","z","ArrowDown");
  const copies = async () => Object.values((await s.player()).realms.trunk).reduce((n,v) => n+v, 0);
  const observe = () => s.eval(() => {
    const results = CardShop.results;
    window.batches = [];
    CardShop.results = opts => {
      batches.push(opts.cards.reduce((n,c) => n+c.count, 0));
      return results(opts);
    };
  });
  const open = async (batch, fail = false) => {
    const before = await copies();
    await press("z");
    for (let j=0; j<10; j++) await s.page.keyboard.press("ArrowUp");
    if (fail) await s.eval(() => {
      const fit = TrunkScreen.fitText;
      TrunkScreen.fitText = () => {
        TrunkScreen.fitText = fit;
        throw Error("simulated summary render failure");
      };
    });
    await press("z","z");
    await s.wait(1250);
    await s.page.keyboard.press("x");
    await s.page.waitForFunction(n => batches.length === n, batch, {timeout:5000});
    assert.equal(await s.eval(() => batches.at(-1)), 891);
    assert.equal(await copies(), before+891);
    await press("ArrowDown");
    assert(await s.page.isVisible("#card-shop"));
    await press("z");
    assert(!await s.page.isVisible("#card-shop"));
  };
  try {
    await s.boot();
    // Like file:// in Brave, an image from another origin may be drawn but
    // reading its pixels throws. Exercise a real Kuriboh scan deterministically.
    await s.eval(async () => {
      const C = YUGIOH_CARDS;
      const id = Object.keys(C.scenes).find(n => !C.artFiles[n] && KameGame.packOf(n) === "redeyes");
      if (!id) throw Error("Expected a Kuriboh scene");
      const img = new Image();
      img.src = "http://127.0.0.1:" + location.port + "/assets/yugioh/cards/scenes/" + (C.sceneFiles[id] || id+".png");
      await img.decode();
      const ctx = document.createElement("canvas").getContext("2d");
      C.drawArt(ctx, () => img, +id, 0, 0, 80, 80);
      if (!C.scenePanels.has(+id)) throw Error("Missing scene panel");
      try { ctx.getImageData(0,0,1,1); }
      catch (error) { if (error.name === "SecurityError") return; throw error; }
      throw Error("Test image should have restricted pixel access");
    });
    await press("z","z","z","z");
    for (const n of [99,198,297,304]) {
      await press("ArrowLeft","z","z");
      assert.equal((await s.player()).realms.packs.redeyes, n);
      await press("z");
    }
    assert.equal((await s.player()).realms.dp, 1);
    await press("x","x","z","z"); // Barter summary, then farewell.
    await s.wait(500);
    await observe();
    await inventory();
    await open(1);
    await open(2);
    await s.eval(() => localStorage.setItem("pokemon-game-save", Player.serialize(Game.player)));
    await open(3);
    assert.equal((await s.player()).realms.packs.redeyes, 7);

    await s.page.reload();
    await s.boot();
    assert.equal((await s.player()).realms.packs.redeyes, 106);
    await observe();
    await inventory();
    await open(1, true);
    assert.equal((await s.player()).realms.packs.redeyes, 7);
    await press("z","x");
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("Bulk buying, three 99-pack openings and reloaded results recovery passed.");
  } finally {
    await s.shot("bulk-end");
    await s.close();
  }
})().catch(e => { console.error(e); process.exitCode=1; });
