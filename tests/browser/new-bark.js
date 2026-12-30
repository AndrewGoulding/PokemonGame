"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(p => {
    p.flags.gameClear = true;
    p.badges = Player.REGION_BADGES.kanto.slice();
  }, {map:"NewBarkTown", x:12, y:8, facing:"up"});
  const go = async (map,x,y,facing) => {
    await s.eval(p => Overworld.teleport(p), {map,x,y,facing});
    await s.wait(500);
  };
  const check = async (map,x,y,facing) => {
    await s.wait(1250);
    assert.deepEqual(await s.eval(() => Overworld.position()), {map,x,y,facing});
  };
  async function talk(text) {
    await s.press("z");
    await s.page.waitForFunction(t => document.body.innerText.includes(t), text, {timeout:10000});
    for (let i=0; i<6; i++) await s.press("x");
  }
  try {
    await s.boot();
    await s.walk("up",1);
    await check("NewBarkTown_ElmsLab_2F",4,9,"up");
    await s.walk("down",1);
    await check("NewBarkTown",12,8,"down");
    for (const city of ["NewBarkTown","ViridianCity"]) {
      const center = city + "_PokemonCenter_";
      await go(center+"1F",2,6,"left");
      await s.press("ArrowLeft",1450);
      await check(center+"2F",2,6,"right");
      await s.walk("left",1);
      await check(center+"1F",2,6,"right");
    }
    await go("NewBarkTown",13,17,"up");
    await talk("MARILL: Murfu!");
    await go("NewBarkTown",17,12,"up");
    await talk("Ethan's House");
    await go("NewBarkTown_PlayerHouse_1F",3,2,"left");
    await talk("Champion of Kanto");
    await go("Route27",30,24,"left");
    await s.walk("left",1);
    await check("Route27",29,24,"left");
    await s.press("z");
    await s.wait(1200);
    assert.deepEqual(await s.eval(() => Overworld.personPosition("obj_R27_gsbigman")), {x:28,y:24,facing:"right"});
    console.log("Lab, Center escalators, Marill, Ethan's house and Route 27 passed.");
  } finally { await s.close(); }
})();
