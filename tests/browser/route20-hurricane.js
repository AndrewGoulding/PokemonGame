"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const missing = [];
  const s = await T.start(p => {
    p.party = [Party.create("Lapras", 55, { moves: ["Surf", "Ice Beam"] })];
    p.badges.push("soul");
    p.flags.avatar = "surf";
    p.repelSteps = 100;
  }, { map: "Route20", x: 30, y: 12, facing: "right" }, {
    out: "/tmp/route20-hurricane",
    onMissing: path => { if (path !== "/favicon.ico") missing.push(path); }
  });
  const state = () => s.eval(() => ({
    ...Overworld.position(), avatar: Overworld.avatar(), idle: Overworld.idle(),
    count: Player.itemCount(Game.player, "tm262"),
    taken: !!Game.player.flags["itemBall:Route20:tm262"],
    visible: Overworld.people().some(p => p.x === 32 && p.y === 12 && p.def.item === "tm262")
  }));
  try {
    await s.boot();
    const start = await state();
    console.log("Approach", start);
    assert.equal(start.avatar, "surf");
    assert.equal(start.count, 0);
    assert(start.visible);
    await s.shot("surf");
    await s.press("ArrowRight");
    await s.wait(600);
    const landed = await state();
    console.log("Landing", landed);
    assert.deepEqual([landed.map, landed.x, landed.y, landed.avatar], ["Route20", 31, 12, "walk"]);
    await s.press("z");
    await s.page.waitForFunction(() => document.getElementById("textbox").textContent.includes("TM262 Hurricane"), null, { timeout: 6000 });
    await s.shot("pickup");
    for (let i = 0; i < 20; i++) {
      const current = await state();
      if (current.idle && current.taken) break;
      await s.press("z");
    }
    const collected = await state();
    console.log("Collected", collected);
    assert(collected.idle && collected.taken && !collected.visible);
    assert.equal(collected.count, 1);
    assert(await s.eval(() => Save.write(Game.player).ok));
    await s.page.reload();
    await s.boot();
    await s.press("z");
    await s.wait(400);
    const again = await state();
    console.log("Reloaded", again);
    assert(again.idle && again.taken && !again.visible);
    assert.equal(again.count, 1);
    await s.shot("reloaded");
    assert.deepEqual(missing, []);
    assert.deepEqual(s.errors.filter(e => !e.startsWith("Failed to load resource:")), []);
  } finally {
    console.log("Missing resources", missing);
    await s.shot("last");
    await s.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
