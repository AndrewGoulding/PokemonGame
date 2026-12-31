"use strict";
const assert = require("node:assert/strict");
global.window = global;
require("../data/duel-cards");
require("../game/duel-engine");
const D = DuelMonsters;

async function battle(timing) {
  const player = {choose(d, req) {
    const find = predicate => {
      const index = req.options.findIndex(predicate);
      assert(index >= 0, req.prompt);
      return index;
    };
    if (req.type === "battle") {
      const activate = req.options.find(o => o.act === "activate");
      if (trap.faceUp) assert(!activate);
      else {
        assert.equal(activate?.zone, trap);
        if (timing === "manual") return req.options.indexOf(activate);
      }
      return find(o => attacker.attacks ? o.end : o.zone === attacker);
    }
    if (req.type === "respond") {
      if (timing === "damage" && req.event?.type === "before-damage") return find(o => o.zone === trap);
      return find(o => o.pass);
    }
    if (req.type === "zones") return find(o => o.zone === attacker);
    assert.equal(req.type, "attack-target");
    return 0;
  }};
  const d = D.create({decks:[[],[]],controllers:[player,D.ai()]});
  d.phase = "battle";
  d.turn = 3;
  const zone = (name,p,opts) => D.newZone(D.newCard(D.numberOf(name),p),opts);
  const trap = d.players[0].zones[5] = zone("Metalmorph",0,{faceUp:false,placedTurn:2});
  assert.equal(d.responses(0,null,[]).length,0);
  const attacker = d.players[0].zones[0] = zone("Blue-Eyes White Dragon",0);
  d.players[1].zones[0] = zone("Dark Magician",1);
  trap.placedTurn = d.turn;
  assert.equal(d.responses(0,null,[]).length,0);
  trap.placedTurn--;
  await d.battlePhase(0);
  assert.equal(trap.equippedTo,attacker);
  assert.equal(d.players[1].lp,8000-(3000+300+1250-2500));
  assert.equal(d.atkOf(attacker),3300);
  assert.equal(d.defOf(attacker),2800);
}
(async()=>{
  await battle("manual");
  await battle("damage");
  console.log("Metalmorph works between attacks and before damage calculation.");
})();
