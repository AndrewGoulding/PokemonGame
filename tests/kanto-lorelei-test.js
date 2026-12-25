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
function checkAce(name, roster, levels, stone, rematch) {
  const team = swappedTeam("TRAINER_ELITE_FOUR_" + name.toUpperCase() + (rematch ? "_2" : ""));
  assert.deepEqual(team.map(m => m.species), roster);
  assert.equal(team[4].level, levels[rematch ? 1 : 0]);
  assert.equal(team[4].item, stone);
  assert.equal(team[4].saveForLast, true);
  const battle = new Battle({ seed: 1, debug: true,
    p1: { name: "Player", team: [{ species: "Zekrom", level: 100, moves: [name === "Agatha" ? "Dark Pulse" : "Thunderbolt", "Shadow Ball", "Splash"] }] },
    p2: { name, tera: team.some(m => m.teraAce), team: team.map(m => Party.toBattleSet(m)) }
  });
  battle.start();
  for (let turn = 0; turn < 24; turn++) {
    const ace = battle.sides.p2.active.species === roster[4];
    if (ace) assert.equal(battle.sides.p2.pokemon.filter(m => !m.fainted).length, 1);
    if (battle.getRequest("p1").phase === "move") {
      // Cursed Body can disable the first attack during Agatha’s battle.
      const move = ace ? 2 : battle.getRequest("p1").active.moves.findIndex(m => !m.disabled);
      assert(battle.choose("p1", { type: "move", move }).ok);
    }
    assert(battle.choose("p2", OpponentAI.choose(battle, "p2", () => 0.1)).ok);
    if (ace) break;
  }
  assert.equal(battle.sides.p2.active.species, roster[4] + "-Mega");
}
for (const rematch of [false, true]) {
  checkAce("Lorelei", ["Dewgong", "Cloyster", "Lapras", "Jynx", "Slowbro"], [54, 66], "slowbronite", rematch);
  checkAce("Bruno", ["Machamp", "Hitmonchan", "Hitmonlee", "Hitmontop", "Steelix"], [56, 68], "steelixite", rematch);
  checkAce("Agatha", ["Typhlosion-Hisui", "Cursola", "Marowak-Alola", "Mismagius", "Gengar"], [58, 70], "gengarite", rematch);
  checkAce("Lance", ["Gyarados", "Kingdra", "Charizard", "Aerodactyl", "Dragonite"], [60, 72], "dragoninite", rematch);
}
console.log("All eight Kanto Elite Four battles ended with the intended Mega Evolution as the final opponent.");
