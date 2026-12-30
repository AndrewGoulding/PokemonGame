"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(p => {
    p.flags.gameClear = true;
    p.badges = Player.REGION_BADGES.kanto.slice();
  }, {map:"Route30", x:35, y:5, facing:"up"}, {out:"/tmp/mr-pokemon"});
  try {
    await s.boot();
    await s.eval(() => {
      Screen.setCharDelay(1);
      window.talks = [];
      const read = Screen.read;
      Screen.read = text => {
        talks.push([text, Overworld.position(), Overworld.personPosition("obj_R30R0201_gsgentleman"), Overworld.personPosition("obj_R30R0201_ookido")]);
        return read(text);
      };
    });
    await s.walk("up", 1);
    for (let i=0; i<180; i++) {
      if (await s.eval(() => Game.player.flags.johto.f.FLAG_GOT_POKEDEX && Overworld.idle())) break;
      await s.press("z",65);
    }
    const talks = await s.eval(() => window.talks);
    const oakTalks = talks.filter(([text]) => text.includes("Professor Oak:") || text.includes("discover here"));
    assert(oakTalks.length >= 3);
    for (const [,p,,oak] of oakTalks) {
      assert.deepEqual([oak.x,oak.y,oak.facing,p.facing],[p.x+1,p.y,"left","right"]);
    }
    assert(!talks.some(([text]) => /Pokédex is ready/.test(text)));
    for (const line of ["You must be", "This is what", "A friend of mine", "You are returning"]) {
      const talk = talks.find(([text]) => text.includes(line));
      assert(talk, line);
      const [,p,h] = talk;
      assert.deepEqual([h.x,h.y,h.facing],[p.x,p.y-1,"down"]);
    }
    assert(await s.eval(() => Game.player.flags.johto.f.FLAG_GOT_POKEDEX && Overworld.idle()));
    assert.deepEqual(s.errors.filter(e => !e.includes("404")), []);
    console.log("Mr. Pokémon greeted the player, handed over the Egg and finished Oak's visit.");
  } catch(e) {
    console.log(await s.eval(() => [Overworld.position(),window.talks?.slice(0,8)]),s.errors);
    throw e;
  } finally { await s.close(); }
})();
