"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(p => {
    p.flags.pokedex = false;
    p.bag = { tm10:1, hm01:1, tm02:1, tm100:1, tm01:1 };
    p.flags.bagOrder = { "TMs & HMs": Object.keys(p.bag), Berries:["oran-berry"] };
  }, {map:"Route1", x:10, y:6});
  try {
    await s.boot();
    await s.page.waitForFunction(() => Overworld.idle());
    await s.eval(() => {
      const open = BagScreen.open;
      BagScreen.open = opts => {
        window.machineIds = () => opts.pockets().find(p => p.name === "TMs & HMs").items.map(i => i.id);
        const actions = opts.actions;
        opts.actions = item => { window.selectedMachine = item.id; return actions(item); };
        return open(opts);
      };
    });
    const ids = () => s.eval(() => machineIds());
    for (const key of ["Escape","ArrowDown","z","ArrowRight","ArrowRight","ArrowRight"]) await s.press(key);
    const manual = ["tm10","hm01","tm02","tm100","tm01"];
    assert.deepEqual(await ids(), manual);
    await s.press("m");
    await s.press("x");
    assert.deepEqual(await ids(), manual);
    await s.eval(() => document.dispatchEvent(new KeyboardEvent("keydown", {key:"Start"})));
    await s.wait(200);
    await s.press("z");
    assert.deepEqual(await ids(), ["tm100","hm01","tm02","tm10","tm01"]);
    await s.press("z");
    assert.equal(await s.eval(() => selectedMachine), "tm10");
    await s.press("x");
    await s.press("m");
    await s.press("ArrowDown");
    await s.press("z");
    assert.deepEqual(await ids(), ["tm01","tm02","tm10","tm100","hm01"]);
    const flags = await s.eval(() => Player.load(JSON.parse(Player.serialize(Game.player))).player.flags);
    assert.equal(flags.tmSort, "number");
    assert.deepEqual(flags.bagOrder, {Berries:["oran-berry"]});
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("TM sorting, cancellation, selection and save persistence passed.");
  } finally { await s.close(); }
})();
