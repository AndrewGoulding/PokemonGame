"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/kanto-league");
const source = require("fs").readFileSync(require.resolve("../ui/game"), "utf8");
const TEAM_SWAPS = eval("(" + /const TEAM_SWAPS = (\{[\s\S]*?\n  \});/.exec(source)[1] + ")");
const { swappedTeam } = KantoLeague.create({
  TEAM_SWAPS,
  trainerTeam: id => WORLD_TRAINERS[id].party.map(m => Party.create(m.species, m.level, { ivs: 31 }))
});
for (const rematch of [false, true]) {
  const team = swappedTeam("TRAINER_ELITE_FOUR_LORELEI" + (rematch ? "_2" : ""));
  assert.deepEqual(team.map(m => m.species), ["Dewgong", "Cloyster", "Lapras", "Jynx", "Slowbro"]);
  assert.equal(team[4].level, rematch ? 66 : 54);
  assert.equal(team[4].item, "slowbronite");
  const battle = new Battle({ seed: 1, debug: true,
    p1: { name: "Player", team: [{ species: "Zekrom", level: 100, moves: ["Thunderbolt", "Splash"] }] },
    p2: { name: "Lorelei", team: team.map(m => Party.toBattleSet(m)) }
  });
  battle.start();
  for (let turn = 0; turn < 24; turn++) {
    const ace = battle.sides.p2.active.species === "Slowbro";
    if (ace) assert.equal(battle.sides.p2.pokemon.filter(m => !m.fainted).length, 1);
    if (battle.getRequest("p1").phase === "move") {
      assert(battle.choose("p1", { type: "move", move: ace ? 1 : 0 }).ok);
    }
    assert(battle.choose("p2", OpponentAI.choose(battle, "p2", () => 0.1)).ok);
    if (ace) break;
  }
  assert.equal(battle.sides.p2.active.species, "Slowbro-Mega");
}
console.log("Lorelei saved Mega Slowbro for last in both Kanto battles.");
