"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(null, {map:"Route1", x:10, y:6}, {init: () => {
    Object.defineProperty(navigator, "maxTouchPoints", {value:5});
    window.setHidden = hidden => {
      Object.defineProperty(document, "hidden", {configurable:true, value:hidden});
      document.dispatchEvent(new Event("visibilitychange"));
    };
  }});
  try {
    await s.boot();
    const idle = () => s.page.waitForFunction(() => window.Game?.player && Overworld.idle());
    await idle();
    const original = await s.eval(() => localStorage.getItem(Save.KEY));
    const pending = () => s.eval(() => !!sessionStorage.getItem(Save.KEY + "-suspended"));
    await s.eval(() => {
      Game.player.money = 4242;
      Overworld.moveTo(10, 7, "up");
      setHidden(true);
    });
    assert(await pending());
    await s.eval(() => setHidden(false));
    assert(!await pending());
    assert.equal((await s.player()).money, 4242);

    // Interrupt a menu with temporary state, then simulate the browser
    // reclaiming the hidden tab and reloading it on return.
    await s.press("Enter");
    await s.page.waitForFunction(() => !Overworld.inControl());
    await s.eval(() => {
      Game.player.money = 0;
      setHidden(true);
    });
    assert(await pending());
    await s.page.reload();
    await idle();
    const p = await s.player();
    assert.equal(p.money, 4242);
    assert.deepEqual(p.location, {map:"Route1", x:10, y:7, facing:"up"});
    assert.equal(await s.eval(() => localStorage.getItem(Save.KEY)), original);
    assert(!await pending());
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    // A standalone Home Screen launch can lose its entire tab session.
    await s.page.addInitScript(() => Object.defineProperty(navigator, "standalone", {value:true}));
    await s.eval(() => {
      const saved = localStorage.getItem(Save.KEY);
      const p = JSON.parse(saved);
      p.money = 7373;
      localStorage.setItem(Save.KEY + "-suspended", JSON.stringify(p));
    });
    await s.page.reload();
    await idle();
    assert.equal((await s.player()).money, 7373);
    await s.eval(() => {
      Game.player.money = 8123;
      setHidden(true);
      sessionStorage.clear();
    });
    await s.page.reload();
    await idle();
    assert.equal((await s.player()).money, 8123);
    assert.equal(await s.eval(() => localStorage.getItem(Save.KEY + "-suspended")), null);
    assert.equal(await s.eval(() => localStorage.getItem(Save.KEY)), original);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("Standalone recovery passed with a fresh tab session.");
    console.log("Mobile background, live return, discarded tab recovery and manual save isolation passed.");
  } finally { await s.close(); }
})();
