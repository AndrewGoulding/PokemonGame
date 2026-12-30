"use strict";
const T = require("./lib");
const assert = require("node:assert/strict");
(async () => {
  const s = await T.start(p => {
    p.flags.gameClear = true;
    p.badges = Player.REGION_BADGES.kanto.slice();
    p.party = [Party.create("Mewtwo", 100, {moves: ["Psychic"], ivs: 31})];
    p.party[0].ot = { name: p.name, id: p.trainerId };
    // Isolate the Master from the four other Champion rematches.
    for (const name of ["HITOSHI", "HIDEKI", "AARON", "MIKE"]) {
      const id = "TRAINER_BLACK_BELT_" + name;
      p.flags[id] = true;
      (p.flags.dojoRematch ??= {})[id] = true;
    }
  }, {map: "SaffronCity_Dojo", x: 5, y: 6, facing: "up"}, {out: "/tmp/dojo-rematch",
    storage: {"pokemon-options": JSON.stringify({sound: 2, textSpeed: 2, battleScene: 1, battleStyle: 1})}});
  const state = () => s.eval(() => {
    const f = Game.player.flags, id = "TRAINER_BLACK_BELT_KOICHI";
    return {...Overworld.position(), idle: Overworld.idle(), menu: GbaMenus.showing, text: document.getElementById("textbox").textContent,
      invitable: RaidDens.leaders(f).some(t => t.name === "Koichi"), won: f[id], rematch: f.dojoRematch?.[id], first: f.dojoHitmon, second: f.dojoHitmon2, claimed: f.dojoPrizeThisVisit};
  });
  async function finish(label) {
    for (let i = 0; i < 500; i++) {
      const p = await state();
      if (p.idle && !p.menu) { console.log(label, p); return p; }
      if (i % 80 === 0) console.log(i, p.text, p.menu);
      await s.press(/nickname/i.test(p.text) ? "x": "z", 55);
    }
    throw Error(JSON.stringify(await state()));
  }
  async function step(dir) {
    await s.press("Arrow" + dir, 100);
    await s.wait(240);
  }
  async function walk(dir, test) {
    for (let i = 0; i < 16; i++) {
      const p = await state();
      if (test(p)) return;
      if (p.idle) await step(dir); else await s.wait(300);
    }
    throw Error(JSON.stringify(await state()));
  }
  try {
    await s.boot();
    await step("Up");
    const won = await finish("first fight");
    assert(!won.invitable && won.won && !won.rematch && !won.first);
    await s.press("z");
    assert(!(await finish("prize invitation")).rematch);
    await walk("Up", p => p.idle && p.y === 4);
    await s.press("z");
    const prize = await finish("first prize");
    assert.equal(prize.first, "Hitmonlee");
    assert(prize.claimed && !prize.rematch);
    // Hitmonlee can gain shared experience during the rematch.
    assert.equal((await s.player()).party[1].level, 25);
    assert(await s.eval(() => Save.write(Game.player).ok));
    await s.page.reload();
    await s.boot();
    assert((await state()).claimed, "Reloading inside the Dojo must not count as leaving");
    await walk("Down", p => p.idle && p.y === 5);
    await step("Right");
    await s.press("z");
    assert(!(await finish("same visit")).rematch);
    await walk("Down", p => p.idle && p.map === "SaffronCity");
    assert(!(await state()).claimed);
    await walk("Up", p => p.idle && p.map === "SaffronCity_Dojo");
    // Koichi spots the returning player from two tiles away.
    await walk("Up", p => p.y === 7 && !p.idle);
    const again = await finish("rematch");
    assert(again.rematch && again.invitable);
    assert.equal(again.second, "Hitmonchan");
    const party = (await s.player()).party;
    assert.deepEqual(party.slice(1).map(r => r.species), ["Hitmonlee", "Hitmonchan"]);
    assert.equal(party[2].level, 50);
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
  } finally {
    await s.shot("last");
    await s.close();
  }
})().catch(e => {console.error(e);process.exitCode = 1;});
