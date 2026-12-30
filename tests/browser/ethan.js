// Run after Elm's greeting, as if resuming a save before choosing a starter.
// node tests/browser/ethan.js [Chikorita|Cyndaquil|Totodile]
"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");
const { makeG } = require("./johto-story");

async function check(starter, opponent) {
  const full = starter === "Totodile";
  const s = await T.start(p => {
    p.flags.gameClear = true;
    p.badges = Player.REGION_BADGES.kanto.slice();
    p.party = Array.from({length:full ? 6 : 1}, () => Party.create("Charizard", 50));
  }, {map:"NewBarkTown", x:23, y:13, facing:"down"},
  {storage:{"pokemon-options":JSON.stringify({textSpeed:2, followerModes:2})}});
  try {
    await s.boot();
    const g = makeG(s);
    await s.eval(async lose => {
      const j = Game.player.flags.johto ||= {f:{}, v:{}};
      j.f.FLAG_ELMS_LAB_PREVENT_PLAYER_ESCAPE = true;
      await Overworld.teleport({map:"NewBarkTown_ElmsLab", x:6, y:5, facing:"up"});
      const run = BattleScreen.run;
      window.matches = [];
      BattleScreen.run = async opts => {
        const team = side => side.team.map(r => [r.species, r.level]);
        const {x,y,facing} = Overworld.personPosition("ElmLabEthan");
        const match = {name:opts.p2.name, own:team(opts.p1), foe:team(opts.p2), pos:[x,y,facing]};
        window.matches.push(match);
        // Exercise both outcomes in the real battle engine with short battles.
        (lose ? opts.p1 : opts.p2).team[0].hp = 1;
        const result = await run(opts);
        match.outcome = result.outcome;
        return result;
      };
    }, full);
    await g.talk("ElmBall_" + starter);
    await g.expect("FLAG_GOT_STARTER", "FLAG_GOT_POKEGEAR");
    assert.deepEqual(await s.eval(() => window.matches), [{
      name:"Pokémon Trainer Ethan", own:[[starter,5]], foe:[[opponent,5]],
      pos:[7,5,"left"], outcome:full ? "lost" : "won"
    }]);
    assert.ok(await s.eval(({starter,full}) => {
      const p = Game.player;
      const records = (full ? p.boxes.flat() : p.party).filter(r => r?.species === starter);
      return records.length === 1 && records[0].hp === Party.maxHp(records[0]) &&
        p.party.length === (full ? 6 : 2) && p.party[0].species === "Charizard" &&
        !Overworld.personPosition("ElmLabEthan") && !Overworld.people().some(p => p.def.starter);
    }, {starter,full}));
    console.log("ok", starter, "vs", opponent);
  } finally { await s.close(); }
}

(async () => {
  const cases = {Chikorita:"Totodile", Cyndaquil:"Chikorita", Totodile:"Cyndaquil"};
  if (process.argv[2]) assert.ok(Object.hasOwn(cases, process.argv[2]));
  for (const [starter, opponent] of Object.entries(cases))
    if (!process.argv[2] || starter === process.argv[2]) await check(starter, opponent);
})().catch(e => { console.error(e); process.exitCode = 1; });
