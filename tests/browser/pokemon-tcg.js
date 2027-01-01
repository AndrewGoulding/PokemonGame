"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const s = await T.start(() => {}, {map:"ViridianCity_PokemonCenter_1F", x:11, y:2, facing:"up"});
  try {
    await s.boot();
    await s.eval(() => {
      const list = GbaMenus.listMenu;
      GbaMenus.listMenu = (canvas, opts) => {
        window.pcItems = opts.items;
        return list(canvas, opts);
      };
    });
    const printing = () => s.eval(() => document.querySelector("#overlay-full").dataset.printing);
    const press = async (...keys) => { for (const k of keys) await s.press(k); };
    for (let i = 0; i < 12 && !await s.eval(() => window.pcItems); i++) {
      await s.press("z");
      await s.wait(400);
    }
    assert(await s.eval(() => window.pcItems?.length));
    await press("ArrowDown", "z");
    for (let i = 0; i < 10 && !await s.eval(() => pcItems.includes("Card catalog")); i++) {
      await s.wait(350);
      if (!await s.eval(() => pcItems.includes("Card catalog"))) await s.press("z");
    }
    assert(await s.eval(() => pcItems.includes("Card catalog")));
    await press("ArrowDown", "ArrowDown", "z");
    assert.equal(await printing(), "base1-1");
    await press("z", "ArrowDown", "x", "m");
    assert.equal(await printing(), "base1-10");
    await press("ArrowRight", "ArrowUp");
    assert.equal(await printing(), "base2-64");
    await press("ArrowRight", "ArrowUp", "z");
    assert.equal(await printing(), "base3-62");
    await press("ArrowRight");
    assert.equal(await printing(), "base3-1");
    await press("x", "ArrowRight");
    assert.equal(await printing(), "base1-10");
    await s.eval(() => { window.pcItems = null; });
    await press("x");
    assert.equal(await printing(), undefined);
    await s.page.waitForFunction(() => window.pcItems?.includes("Card duel"));
    const stage = () => s.eval(() => document.querySelector("#overlay-full").dataset.duel);
    await press("ArrowDown", "ArrowDown", "ArrowDown", "z");
    assert.equal(await stage(), "decks");
    await press("z", "ArrowDown", "z");
    assert.equal(await stage(), "setup");
    for (let i=0;i<8 && await stage()==="setup";i++) await press("z");
    assert.equal(await stage(), "main");
    await press("z");
    assert.equal(await stage(), "hand");
    await press("m", "x", "x", "ArrowRight", "z");
    assert.equal(await stage(), "attack");
    await press("x", "x");
    assert.equal(await stage(), "quit");
    await press("x");
    assert.equal(await stage(), "main");
    await press("ArrowLeft", "z", "ArrowRight", "z");
    assert(["main","promote","over"].includes(await stage()));
    if (await stage()!=="over") await press("x", "ArrowRight", "z");
    else await press("x");
    assert.equal(await stage(), undefined);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("PC catalog, duel setup, hand, attack menu, turn and concession passed.");
  } catch (e) { console.log(await s.eval(() => window.pcItems), await s.text(), s.errors.filter(e=>!e.includes("404")),await s.eval(()=>document.querySelector("#overlay-full").dataset.printing)); throw e; } finally { await s.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
