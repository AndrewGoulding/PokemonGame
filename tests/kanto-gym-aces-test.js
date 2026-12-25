"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/kanto-gyms");
require("../ui/kanto-field");
require("../ui/kanto-league");
const source = require("fs").readFileSync(require.resolve("../ui/game"), "utf8");
let captured;
const env = {
  player: { flags: {} },
  TEAM_SWAPS: eval("(" + /const TEAM_SWAPS = (\{[\s\S]*?\n  \});/.exec(source)[1] + ")"),
  trainerTeam: id => WORLD_TRAINERS[id].party.map(m => Object.assign(Party.create(m.species, m.level, { ivs: 31 }), { item: m.item || "" })),
  music() {}, say() {}, machineFor() {}, canBattle: () => true, confirm: () => true,
  battle(type, { foe }) { captured = foe.team; return "lost"; }
};
env.swappedTeam = KantoLeague.create(env).swappedTeam;
env.kogaTeam = KantoField.create(env).kogaTeam;
const gyms = KantoGyms.create(env);
const { leaderTeam } = gyms;
const rematches = Object.values(eval("(" + /const KANTO_REMATCH = (\{[\s\S]*?\n  \});/.exec(source)[1] + ")"));

const rosters = {
  "Brock": ["Golem", "Omastar", "Kabutops", "Steelix", "Crobat", "Aerodactyl"],
  "Misty": ["Golduck", "Lapras", "Vaporeon", "Togekiss", "Gyarados", "Starmie"],
  "Lt. Surge": ["Jolteon", "Magnezone", "Golem-Alola", "Electivire", "Electrode-Hisui", "Raichu"],
  "Erika": ["Vileplume", "Tangrowth", "Exeggutor", "Parasect", "Bellossom", "Victreebel"],
  "Koga": ["Venomoth", "Arbok", "Muk", "Crobat", "Weezing", "Beedrill"],
  "Sabrina": ["Espeon", "Mr. Mime", "Jynx", "Hypno", "Slowking", "Alakazam"],
  "Blaine": ["Ninetales", "Marowak-Alola", "Rapidash", "Magmortar", "Flareon", "Charizard"],
};

function check(team, ace, stone = "") {
  assert.equal(team.at(-1).species, ace);
  assert.deepEqual(team.filter(m => m.saveForLast).map(m => m.species), [ace]);
  assert.equal(team.at(-1).teraAce, true);
  assert.deepEqual(team.filter(m => Battle.MEGA_MAP()[m.item]).map(m => m.item), stone ? [stone] : []);
  // Keep real species, items and AI matchups. Force quick knockouts to exercise each replacement.
  const battle = new Battle({ seed: 1, debug: true,
    p1: { name: "Player", team: [{ species: "Mewtwo", level: 100, moves: ["Swift", "Splash"] }] },
    p2: { name: "Leader", tera: true, team: team.map(m => ({ ...Party.toBattleSet(m), hp: 1, moves: ["Splash"] })) }
  });
  battle.start();
  const foe = battle.sides.p2;
  for (let turn = 0; turn < 30 && foe.active.species !== ace; turn++) {
    if (battle.getRequest("p1").phase === "move") assert(battle.choose("p1", { type: "move", move: 0 }).ok);
    assert(battle.choose("p2", OpponentAI.choose(battle, "p2", () => 0.1)).ok);
  }
  assert.equal(foe.active.species, ace);
  assert.equal(foe.pokemon.filter(m => !m.fainted).length, 1);
  assert(battle.choose("p1", { type: "move", move: 1 }).ok);
  assert(battle.choose("p2", OpponentAI.choose(battle, "p2", () => 0.1)).ok);
  const form = { "raichunite-x": "Raichu-Mega-X", "charizardite-y": "Charizard-Mega-Y" }[stone];
  assert.equal(foe.active.species, stone ? form || ace + "-Mega" : ace);
}
(async () => {
  const cases = [
    ["brock", "Brock", "Onix", "", "Aerodactyl", "aerodactylite"],
    ["misty", "Misty", "Starmie", "", "Starmie", "starminite"],
    ["ltSurge", "Lt. Surge", "Raichu", "", "Raichu", "raichunite-x"],
    ["erika", "Erika", "Vileplume", "", "Victreebel", "victreebelite"],
    ["koga", "Koga", "Beedrill", "beedrillite"], ["sabrina", "Sabrina", "Alakazam", "alakazite"],
    ["blaine", "Blaine", "Charizard", "charizardite-y"], ["giovanniGym", "Giovanni", "Kangaskhan", "kangaskhanite"]
  ];
  assert.equal(rematches.length, 7);
  for (const [scene, name, ace, stone, second = ace, rematchStone = stone] of cases) {
    captured = null;
    await gyms[scene]({ trainer: { intro: [] } });
    check(captured, ace, stone);
    if (name === "Giovanni") continue;
    const leader = rematches.find(r => r.name === name);
    env.player.flags = { gameClear: true, [leader.id]: true, [leader.tm]: true };
    captured = null;
    await gyms.leaderRematch(leader);
    assert.deepEqual(captured.map(m => m.species), rosters[name], name);
    assert(captured.every(m => m.moves.length && m.moves.every(move => MOVES[move.name])), name);
    check(captured, second, rematchStone);
  }
  console.log("Kanto Gym aces saved for last in 8 first battles and 7 rematches.");
})().catch(err => { console.error(err); process.exitCode = 1; });
