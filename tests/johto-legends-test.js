"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/johto-script");
(async () => {
  const p = Player.create("Gold"), battles = [], cries = [];
  const env = new Proxy({
    player: () => p, isGirl: () => false, cry: name => cries.push(name),
    wildBattle: (name, level) => { battles.push([name,level]); return "caught"; }
  }, { get: (obj,key) => obj[key] || (()=>{}) });
  const j = JohtoScript.create(env);
  for (const zone of ["D40R0107", "D17R0110"]) {
    await j.run(zone, "scr_seq_"+zone+"_000", {});
  }
  assert.deepEqual(cries, ["Lugia","Ho-Oh"]);
  assert.deepEqual(battles.map(b=>b[0]), cries);
  assert.deepEqual(battles.map(b=>b[1]).sort(), [45,70]);
  console.log("Whirl Islands and Bell Tower both resolve on the same player.");
})().catch(e=>{console.error(e);process.exitCode=1;});
