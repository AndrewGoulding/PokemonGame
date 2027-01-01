"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const s = await T.start(p => {
    Realms.enter(p, "hub");
    Realms.enter(p, "duel");
    Object.assign(p.realms, {gotPackTokens:true, exp:99999, dp:1300, packTokens:2, trunk:{3:6}});
  }, {map:"RD_07", x:5, y:5, facing:"up"});
  const press = async (...keys) => { for (const k of keys) await s.press(k); };
  const wallet = async () => (await s.player()).realms;
  try {
    await s.boot();
    assert(await s.eval(()=>{
      const top=GbaMenus.Surface();
      return Object.values(YUGIOH_SETS).every(set=>74+top.textWidth(set.name,"small")+6<=220-top.textWidth("100%"));
    }), "Pack names must fit beside the completion percentage");
    const price = KameGame.SELL_DP[YUGIOH_RARITY[3]];
    await press("z", "z", "ArrowDown", "z", "ArrowDown", "z");
    assert.equal((await wallet()).trunk[3], 3);
    assert.equal((await wallet()).dp, 1300 + 3*price);
    await press("z", "z", "z", "ArrowRight", "x");
    assert.equal((await wallet()).trunk[3], 3);
    await press("z", "ArrowRight", "z");
    assert.equal((await wallet()).trunk[3], 1);
    assert.equal((await wallet()).dp, 1300 + 5*price);
    await press("z", "x", "x", "z", "ArrowDown", "z", "ArrowRight", "z", "z");
    const bought = await wallet();
    assert.equal(bought.packTokens, 1);
    assert.equal(bought.dp, 1300 + 5*price);
    assert.equal(bought.packs.redeyes, 1);
    // Add a level 1 pack, wrap to level 25, and try adding two copies.
    await press("z", "x", "z", "z", "ArrowRight", "ArrowUp", "ArrowRight", "ArrowRight");
    await s.shot("mixed-pack-prices");
    await press("z", "z");
    const mixed = await wallet();
    assert.equal(mixed.dp, bought.dp - 1150);
    assert.equal(mixed.packTokens, 1);
    assert.deepEqual(mixed.packs, {redeyes:2, slifer:1});
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
  } finally {
    await s.shot("shop-result");
    await s.close();
  }
})();
