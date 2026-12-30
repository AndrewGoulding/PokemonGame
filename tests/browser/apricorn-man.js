"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  for (const x of [30, 31]) {
    const s = await T.start(p => {
      p.flags.gameClear = true;
      p.badges = Player.REGION_BADGES.kanto.slice();
    }, {map:"Route30", x, y:39, facing:"up"},
    {out:"/tmp/apricorn-man", storage:{"pokemon-options":JSON.stringify({textSpeed:2, followerModes:2})}});
    try {
      await s.boot();
      await s.eval(() => Screen.setCharDelay(1));
      await s.walk("up", 1);
      await s.page.waitForFunction(() => document.body.innerText.includes("Hey, kiddo"), null, {timeout:10000});
      const man = await s.eval(() => Overworld.personPosition("obj_R30_gsmiddleman1"));
      assert.equal(Math.abs(man.x-x) + Math.abs(man.y-38), 1);
      assert.equal(man.facing, man.y === 39 ? "up" : "right");
      for (let i=0; i<100 && !await s.eval(() => Overworld.idle()); i++) await s.press("z",70);
      assert(await s.eval(() => Overworld.idle()));
      assert.deepEqual(await s.eval(() => Overworld.position()), {map:"Route30", x, y:38, facing:man.y === 39 ? "down" : "left"});
      assert.equal(await s.eval(() => Player.itemCount(Game.player,"apricorn-box")), 1);
      assert.equal(await s.eval(() => Game.player.flags.johto.v.VAR_SCENE_ROUTE_30_OW), 1);
      assert(await s.eval(() => Game.player.flags.johto.f.FLAG_HIDE_ROUTE_30_APRICORN_MAN));
      assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
      console.log("Apricorn Box passed at x=" + x);
    } catch (e) {
      console.error(s.errors, await s.text(), await s.eval(() => [Overworld.position(), Overworld.personPosition("obj_R30_gsmiddleman1")]));
      throw e;
    } finally { await s.close(); }
  }
})();
