"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const s = await T.start(p => {
    Realms.enter(p, "hub");
    Realms.enter(p, "duel");
    Object.assign(p.realms, {gotPackTokens:true, dp:300, tokens:{c:100, x:3}});
  }, {map:"RD_07", x:5, y:5, facing:"up"});
  const press = async (...keys) => { for (const k of keys) await s.press(k); };
  const wallet = async () => (await s.player()).realms;
  try {
    await s.boot();
    await press("z", "z", "ArrowUp", "z", "ArrowDown", "z", "z", "ArrowRight", "x");
    assert.equal((await wallet()).tokens.c, 100);
    await press("z", "z", "z", "x");
    assert.deepEqual((await wallet()).tokens, {c:50, r:1, x:3});
    await press("ArrowUp", "z", "ArrowUp", "z", "z", "ArrowRight");
    await s.shot("token-quantity");
    await press("z", "z", "x");
    assert.equal((await wallet()).packTokens, 2);
    assert.equal((await wallet()).tokens.c, 0);
    await press("z", "ArrowDown", "z", "ArrowRight", "z", "z");
    const bought = await wallet();
    assert.equal(bought.packTokens, 1);
    assert.equal(bought.dp, 300);
    assert.equal(bought.packs.darkhole, 1);
    await press("z", "x", "ArrowUp", "z", "z", "z", "z", "s", "ArrowLeft");
    await s.shot("rarity-sort");
    await press("z", "z", "z");
    const traded = await wallet();
    const first = YUGIOH_CARDS.cards.findIndex((c, no) => c && YUGIOH_RARITY[no] === "x" &&
      KameGame.packsSold(traded).includes(KameGame.packOf(no)));
    assert.equal(traded.trunk[first], 1);
    assert.equal(traded.tokens.x, 0);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
  } finally {
    await s.shot("token-result");
    await s.close();
  }
})();
