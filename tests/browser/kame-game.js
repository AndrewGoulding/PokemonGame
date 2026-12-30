"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const s = await T.start(p => {
    Realms.enter(p, "hub");
    Realms.enter(p, "duel");
    Object.assign(p.realms, {gotPackTokens:true, dp:300, packTokens:2, trunk:{3:6}});
  }, {map:"RD_07", x:5, y:5, facing:"up"});
  const press = async (...keys) => { for (const k of keys) await s.press(k); };
  const wallet = async () => (await s.player()).realms;
  try {
    await s.boot();
    const price = KameGame.SELL_DP[YUGIOH_RARITY[3]];
    await press("z", "z", "ArrowUp", "z");
    assert.equal((await wallet()).trunk[3], 3);
    assert.equal((await wallet()).dp, 300 + 3*price);
    await press("z", "ArrowDown", "z", "z", "ArrowRight", "x");
    assert.equal((await wallet()).trunk[3], 3);
    await press("z", "ArrowRight", "z");
    assert.equal((await wallet()).trunk[3], 1);
    assert.equal((await wallet()).dp, 300 + 5*price);
    await press("z", "x", "z", "ArrowDown", "z", "ArrowRight", "z", "z");
    const bought = await wallet();
    assert.equal(bought.packTokens, 1);
    assert.equal(bought.dp, 300 + 5*price);
    assert.equal(bought.packs.darkhole, 1);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
  } finally {
    await s.shot("shop-result");
    await s.close();
  }
})();
