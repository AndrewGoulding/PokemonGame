// Tera Raid dens (this game's own, after Scarlet and Violet's Tera Raid
// Battles and Sword and Shield's dens): eighteen dens around Kanto, one
// of each type. A den sleeps until you use a Lure on it; then it glows with a
// Tera Raid of 1 to 5 stars (the more Badges you have, the more stars it can
// have, and the stronger the Lure, the more: 1-2, 3-4 or 5), until you
// win it. The Tera Raid Pokémon is Terastallized into the den's type, with
// more HP the more stars, and must be beaten within a number of turns;
// beaten, it gives money, Exp. Candies, Wings (1-2 stars) or vitamins (3+), Berries and Tera Shards of
// the den's type (more and better the more stars), and you may catch it.
// Depends on: window.WORLD_MAPS, window.DEX, window.ITEMS, window.Party (when used).
//
//   RaidDens.DENS                        // [{ id, map, x, y, type }]
//   RaidDens.byScript(script)            // the den a map person's script is ("RaidDen_<id>"), or null
//   RaidDens.active(flags, id)           // the raid glowing in den `id` ({ stars, species, level }), or null
//   RaidDens.maxStars(badges)            // the most stars a raid can have with that many Badges
//   RaidDens.rollStars(lure, badges, rng)  // a raid's stars, from the Lure used (LURE_STARS)
//   RaidDens.start(flags, den, lure, badges, rng)  // use a Lure on a den: its raid, now glowing
//   RaidDens.boss(den, raid, rng)        // the Tera Raid Pokémon, a party record (Terastallizes as soon as it's out)
//   RaidDens.HP / LEVELS / IVS / TURNS   // by stars (index 1-5)
//   RaidDens.rewards(stars, rng, type)   // { money, items: [[id, count], ...] } (with the den type's Tera Shards)
//   RaidDens.finish(flags, id)           // won: the den sleeps again
//   RaidDens.leaders(flags)              // those you could invite to a raid: [{ name, label, ... }]
//   RaidDens.allies(den, raid, invited, rng)  // the three on your side: [{ trainer, record, leader }]
//   RaidDens.setTeams(teams, labels)     // the game's own teams for them ({ name: () => [team, ...] }), names shown
//   RaidDens.teamOf(L)                   // the species of L's highest-levelled team
//   RaidDens.ALLY_HP                     // the Tera Raid Pokémon's HP, times this again with allies
//
// player.flags.raidDens: { [den id]: { stars, species, level } } while it glows.

(function () {
  "use strict";

  // [id, map, x, y, type]. Three are in places made for them (tools/build-raid-dens.js,
  // data/raid-den-rooms.js): the Fighting den in the Fighting Dojo's back
  // room, open once you've beaten its Karate Master; the Psychic den in Mr.
  // Psychic's back room, open once he's given you his TM; and the Grass den
  // in Celadon's Berry Farm (through the trees south of its Gym: tools/build-berry-farm.js).
  const DENS = [
    ["route1", "Route1", 5, 8, "Normal"],
    ["viridianForest", "ViridianForest", 3, 33, "Bug"],   // (the south-west corner, below the grass)
    ["seafoam", "SeafoamIslands_1F", 4, 17, "Ice"],
    ["powerPlant", "PowerPlant", 2, 10, "Electric"],
    ["dojo", "SaffronCity_Dojo_DenRoom", 6, 5, "Fighting"],
    ["rockTunnel", "RockTunnel_1F", 12, 21, "Rock"],
    ["diglettsCave", "DiglettsCave_B1F", 36, 33, "Ground"],
    ["route25", "Route25", 60, 8, "Water"],   // (on the shore at the east end, by the sea: it was out in the water once, past anyone's reach)
    ["route18", "Route18", 44, 13, "Flying"],   // (among the Bird Keepers, out of their sight)
    ["mtEmber", "MtEmber_Exterior", 24, 47, "Fire"],   // (Sevii's One Island: just west of the way in from Kindle Road)
    ["lavender", "PokemonTower_1F", 11, 2, "Ghost"],   // (at the top of Pokémon Tower's ground floor)
    ["silph", "SilphCo_1F", 27, 6, "Steel"],
    ["indigo", "IndigoPlateau_Exterior", 14, 12, "Dragon"],   // (in a corner of the plaza, off the way to the door)
    ["berryFarm", "CeladonCity_BerryFarm", 17, 14, "Grass"],
    ["mansion", "PokemonMansion_1F", 3, 30, "Poison"],
    ["mrPsychic", "SaffronCity_MrPsychicsHouse_DenRoom", 5, 4, "Psychic"],
    ["rocketHideout", "RocketHideout_B1F", 14, 15, "Dark"],
    ["mtMoon", "MtMoon_B2F", 16, 4, "Fairy"]
  ].map(([id, map, x, y, type]) => ({ id, map, x, y, type, script: "RaidDen_" + id }));
  const byScript = (script) => DENS.find((d) => d.script === script) || null;

  // Each den on its map: a person who doesn't move or turn (inanimate), drawn as the den
  // (assets/world/sprites/raid_den.png; raid_den_active.png while it glows).
  for (const d of DENS) {
    const m = window.WORLD_MAPS && window.WORLD_MAPS[d.map];
    if (!m || m.people.some((p) => p.script === d.script)) continue;
    m.people.push({ id: 900 + DENS.indexOf(d), x: d.x, y: d.y, movement: "face_down", rangeX: 0, rangeY: 0, script: d.script,
      flag: null, text: null, localId: "LOCALID_RAID_DEN", sprite: "raid_den", width: 16, height: 32, frames: 1, inanimate: true });
  }

  // By stars (1-5; index 0 unused): the Badges a raid needs, its Pokémon's
  // level (and up to 3 more), IVs, HP (times its usual)...
  const BADGES = [0, 0, 2, 4, 6, 8];
  const LEVELS = [0, 12, 20, 35, 45, 75];   // (Scarlet and Violet's)
  const IVS = [0, 10, 15, 20, 25, 31];
  const HP = [0, 2, 3, 4, 6, 8];
  // ...and the turns you have to win it (as Scarlet and Violet's raids have a
  // time limit), more for the bigger ones.
  const TURNS = [0, 10, 12, 15, 20, 25];
  const maxStars = (badges) => BADGES.reduce((n, need, s) => (s && badges >= need ? s : n), 1);

  // The stars each Lure brings: a Lure 1 or 2, a Super Lure 3 or 4, a Max Lure 5,
  // as many as your Badges allow (BADGES); a Lure stronger than they allow
  // brings the most they do.
  const LURE_STARS = { "lure": [1, 2], "super-lure": [3, 4], "max-lure": [5] };
  function rollStars(lure, badges, rng) {
    rng = rng || Math.random;
    const can = (LURE_STARS[lure] || LURE_STARS.lure).filter((s) => s <= maxStars(badges));
    return can.length ? can[Math.floor(rng() * can.length)] : maxStars(badges);
  }

  // The Pokémon each den's raids can bring, by type and stars: Kanto's own
  // (Bulbasaur to Mew, no legendaries or starters), their regional forms
  // (Alolan Sandshrew, Hisuian Growlithe, ...), and the evolutions later
  // generations gave them (Scizor, Magnezone, Crobat, Perrserker, ...).
  const POOLS = {
    Normal: [["Rattata", "Meowth", "Eevee", "Pidgey", "Jigglypuff"], ["Raticate", "Lickitung", "Doduo", "Farfetch'd", "Chansey"],
      ["Persian", "Kangaskhan", "Tauros", "Wigglytuff", "Porygon"], ["Snorlax", "Porygon2", "Lickilicky", "Kangaskhan", "Dodrio"],
      ["Snorlax", "Blissey", "Porygon-Z", "Tauros", "Lickilicky"]],
    Bug: [["Caterpie", "Weedle", "Paras", "Venonat"], ["Metapod", "Kakuna", "Paras", "Venonat"],
      ["Butterfree", "Beedrill", "Parasect", "Venomoth"], ["Scyther", "Pinsir", "Scizor", "Kleavor"],
      ["Scizor", "Kleavor", "Pinsir"]],
    Ice: [["Seel", "Shellder", "Vulpix-Alola", "Sandshrew-Alola"], ["Dewgong", "Jynx", "Vulpix-Alola", "Sandshrew-Alola"],
      ["Dewgong", "Cloyster", "Jynx", "Sandslash-Alola", "Ninetales-Alola"], ["Lapras", "Cloyster", "Ninetales-Alola", "Glaceon", "Sandslash-Alola"],
      ["Lapras", "Cloyster", "Glaceon", "Ninetales-Alola"]],
    Electric: [["Pikachu", "Voltorb", "Magnemite", "Voltorb-Hisui"], ["Magneton", "Electabuzz", "Pikachu", "Voltorb"],
      ["Raichu", "Electrode", "Electabuzz", "Jolteon", "Raichu-Alola"], ["Magnezone", "Electivire", "Jolteon", "Electrode-Hisui", "Raichu"],
      ["Magnezone", "Electivire", "Raichu-Alola", "Jolteon"]],
    Fighting: [["Machop", "Mankey"], ["Machoke", "Primeape", "Farfetch'd-Galar"],
      ["Hitmonlee", "Hitmonchan", "Primeape", "Machoke", "Poliwrath"], ["Machamp", "Poliwrath", "Hitmonlee", "Hitmonchan", "Annihilape"],
      ["Machamp", "Annihilape", "Poliwrath", "Hitmonlee", "Hitmonchan"]],
    Rock: [["Geodude", "Onix", "Omanyte", "Kabuto"], ["Graveler", "Omanyte", "Kabuto", "Rhyhorn", "Geodude-Alola"],
      ["Golem", "Omastar", "Kabutops", "Rhydon", "Graveler-Alola"], ["Aerodactyl", "Rhyperior", "Golem", "Omastar", "Kabutops"],
      ["Aerodactyl", "Rhyperior", "Golem-Alola", "Omastar", "Kabutops"]],
    Ground: [["Diglett", "Sandshrew", "Cubone", "Rhyhorn"], ["Dugtrio", "Sandslash", "Marowak", "Rhyhorn"],
      ["Rhydon", "Marowak", "Nidoqueen", "Nidoking", "Dugtrio"], ["Rhyperior", "Nidoqueen", "Nidoking", "Golem", "Marowak"],
      ["Rhyperior", "Nidoking", "Nidoqueen", "Golem"]],
    Water: [["Psyduck", "Poliwag", "Horsea", "Goldeen", "Krabby"], ["Staryu", "Krabby", "Seel", "Poliwhirl", "Shellder", "Tentacool"],
      ["Golduck", "Kingler", "Starmie", "Seaking", "Vaporeon", "Tentacruel"], ["Gyarados", "Lapras", "Vaporeon", "Kingdra", "Starmie"],
      ["Gyarados", "Kingdra", "Lapras", "Vaporeon"]],
    Flying: [["Pidgey", "Spearow", "Zubat", "Doduo"], ["Pidgeotto", "Fearow", "Golbat", "Farfetch'd", "Doduo"],
      ["Pidgeotto", "Fearow", "Dodrio", "Golbat", "Farfetch'd"], ["Pidgeot", "Aerodactyl", "Crobat", "Dodrio", "Dragonite"],
      ["Pidgeot", "Dragonite", "Crobat", "Aerodactyl"]],
    Fire: [["Vulpix", "Growlithe", "Ponyta", "Growlithe-Hisui"], ["Ponyta", "Growlithe", "Vulpix", "Magmar", "Growlithe-Hisui"],
      ["Ninetales", "Rapidash", "Magmar", "Flareon", "Marowak-Alola"], ["Arcanine", "Magmortar", "Flareon", "Ninetales", "Arcanine-Hisui"],
      ["Arcanine", "Magmortar", "Arcanine-Hisui", "Rapidash", "Flareon"]],
    // (Kanto has only the Gastly line for Ghost: the eerie ones beside it.)
    Ghost: [["Gastly", "Zubat", "Drowzee", "Cubone"], ["Gastly", "Haunter", "Golbat", "Cubone", "Drowzee"],
      ["Haunter", "Hypno", "Golbat", "Marowak", "Marowak-Alola"], ["Gengar", "Haunter", "Crobat", "Marowak-Alola", "Hypno"],
      ["Gengar", "Crobat", "Marowak-Alola", "Hypno"]],
    Steel: [["Magnemite", "Diglett-Alola", "Sandshrew-Alola", "Onix"], ["Magneton", "Onix", "Dugtrio-Alola", "Sandslash-Alola", "Meowth-Galar"],
      ["Magneton", "Steelix", "Dugtrio-Alola", "Sandslash-Alola", "Perrserker"], ["Magnezone", "Steelix", "Scizor", "Perrserker"],
      ["Magnezone", "Steelix", "Scizor"]],
    Grass: [["Oddish", "Bellsprout", "Exeggcute", "Tangela"], ["Gloom", "Weepinbell", "Exeggcute", "Tangela", "Paras"],
      ["Vileplume", "Victreebel", "Exeggutor", "Bellossom", "Parasect"], ["Exeggutor", "Tangrowth", "Leafeon", "Vileplume", "Victreebel", "Exeggutor-Alola"],
      ["Tangrowth", "Leafeon", "Exeggutor-Alola", "Bellossom", "Vileplume"]],
    Poison: [["Ekans", "Nidoran-F", "Nidoran-M", "Zubat", "Grimer", "Koffing"], ["Nidorina", "Nidorino", "Golbat", "Grimer", "Koffing", "Tentacool", "Venonat"],
      ["Arbok", "Muk", "Weezing", "Tentacruel", "Venomoth", "Grimer-Alola"], ["Nidoking", "Nidoqueen", "Crobat", "Muk-Alola", "Weezing-Galar", "Gengar"],
      ["Crobat", "Nidoking", "Nidoqueen", "Muk", "Weezing-Galar"]],
    Psychic: [["Abra", "Drowzee", "Slowpoke", "Slowpoke-Galar", "Ponyta-Galar"], ["Kadabra", "Drowzee", "Slowpoke", "Mr. Mime", "Jynx", "Exeggcute"],
      ["Kadabra", "Hypno", "Slowbro", "Mr. Mime", "Jynx", "Rapidash-Galar"], ["Alakazam", "Slowbro", "Slowking", "Espeon", "Exeggutor", "Mr. Mime-Galar"],
      ["Alakazam", "Espeon", "Slowking", "Slowbro-Galar", "Mr. Rime"]],
    // (Kanto has only the Dratini line and its odd Dragons: Horsea and Seadra, which become Kingdra, beside them.)
    Dragon: [["Dratini", "Horsea"], ["Dratini", "Dragonair", "Seadra"],
      ["Dragonair", "Seadra", "Exeggutor-Alola", "Gyarados"], ["Dragonite", "Kingdra", "Exeggutor-Alola", "Aerodactyl", "Dragonair"],
      ["Dragonite", "Kingdra", "Exeggutor-Alola", "Gyarados"]],
    // (Kanto's Dark-types are Umbreon and Alola's forms; no Galarian Moltres.)
    Dark: [["Rattata-Alola", "Meowth-Alola", "Grimer-Alola"], ["Rattata-Alola", "Raticate-Alola", "Meowth-Alola", "Grimer-Alola"],
      ["Raticate-Alola", "Persian-Alola", "Muk-Alola", "Umbreon"], ["Umbreon", "Persian-Alola", "Muk-Alola", "Raticate-Alola"],
      ["Umbreon", "Muk-Alola", "Persian-Alola"]],
    Fairy: [["Clefairy", "Jigglypuff"], ["Clefairy", "Jigglypuff", "Mr. Mime"],
      ["Clefable", "Wigglytuff", "Mr. Mime", "Rapidash-Galar", "Ninetales-Alola", "Weezing-Galar"], ["Clefable", "Wigglytuff", "Sylveon", "Ninetales-Alola", "Rapidash-Galar", "Weezing-Galar"],
      ["Sylveon", "Clefable", "Ninetales-Alola", "Rapidash-Galar"]]
  };
  // (Kanto's: Bulbasaur to Mew, their regional forms, and their later evolutions.)
  const KANTO_LATER = ["Crobat", "Bellossom", "Politoed", "Slowking", "Steelix", "Scizor", "Kingdra", "Porygon2", "Porygon-Z", "Espeon",
    "Umbreon", "Leafeon", "Glaceon", "Sylveon", "Blissey", "Magnezone", "Lickilicky", "Rhyperior", "Tangrowth", "Electivire", "Magmortar",
    "Kleavor", "Annihilape", "Perrserker", "Sirfetch'd", "Mr. Rime"];
  const isKanto = (sp) => !!window.DEX[sp] && (window.DEX[sp].id <= 151 || KANTO_LATER.includes(sp) ||
    (/-(Alola|Galar|Hisui)$/.test(sp) && (window.DEX[sp.replace(/-(Alola|Galar|Hisui)$/, "")] || {}).id <= 151));
  // A few raid Pokémon whose own moves are too few to make a battle of it:
  // what their pre-evolutions can learn (Caterpie's Tackle, Weedle's Poison Sting).
  const RAID_MOVES = { Metapod: ["Tackle", "String Shot", "Harden"], Kakuna: ["Poison Sting", "String Shot", "Harden"] };

  // (A raid left glowing by an older version, from before its den moved or
  // changed type, isn't one of its den's now: it's gone.)
  const active = (flags, id) => {
    // (The Fire den was on Cinnabar Island's beach once: a raid glowing there moves with it.)
    if (id === "mtEmber" && flags.raidDens && flags.raidDens.cinnabar) {
      flags.raidDens.mtEmber = flags.raidDens.mtEmber || flags.raidDens.cinnabar;
      delete flags.raidDens.cinnabar;
    }
    const raid = flags.raidDens && flags.raidDens[id], den = DENS.find((d) => d.id === id);
    return raid && den && POOLS[den.type].some((pool) => pool.includes(raid.species)) ? raid : null;
  };
  // ---------- The other three on your side ----------
  // Invited trainers favour their ace on their strongest available team.
  // Regional trainers still prioritise matchups against the den's Tera type.
  const LEADERS = [["Brock", "TRAINER_LEADER_BROCK", "Rock", ["HGSS_TRAINER_LEADER_BROCK_BROCK_2"]],
    ["Misty", "TRAINER_LEADER_MISTY", "Water", ["HGSS_TRAINER_LEADER_MISTY_MISTY_2"]],
    ["Lt. Surge", "TRAINER_LEADER_LT_SURGE", "Electric", ["HGSS_TRAINER_LEADER_LT_SURGE_LT__SURGE_2"]],
    ["Erika", "TRAINER_LEADER_ERIKA", "Grass", ["HGSS_TRAINER_LEADER_ERIKA_ERIKA_2"]],
    ["Koga", "TRAINER_LEADER_KOGA", "Poison", ["HGSS_TRAINER_ELITE_FOUR_KOGA_KOGA_2"]],
    ["Sabrina", "TRAINER_LEADER_SABRINA", "Psychic", ["HGSS_TRAINER_LEADER_SABRINA_SABRINA_2"]],
    ["Blaine", "TRAINER_LEADER_BLAINE", "Fire", ["HGSS_TRAINER_LEADER_BLAINE_BLAINE_2"]]]
    .map(([name, id, type, more]) => ({ name, id, type, ids: [id].concat(more) }));
  // And, once you've battled beside or against them, the Elite Four (beaten
  // once: League.reset clears their trainers' flags, so flags.leagueEverBeaten
  // keeps them, and the Hall of Fame counts for all), your rival (beaten at
  // Victory Road, or once you're Champion), Red (beside you at Silph Co.) and
  // Leaf (beside you in Pokémon Tower).
  // Yellow ProfOakData has three variants. Oak keeps the starter left
  // after the player and Leaf have chosen at the lab.
  function oakTeam(starter) {
    const last = { Bulbasaur: "Charizard", Charmander: "Blastoise", Squirtle: "Venusaur" };
    return [["Tauros", 66], ["Exeggutor", 67], ["Arcanine", 68],
      [last[starter] || "Blastoise", 69], ["Gyarados", 70]];
  }
  const dojoTeam = [["Hitmonlee", 52], ["Hitmonchan", 52], ["Hitmontop", 52]];
  const OTHERS = [
    { name: "Lorelei", flags: ["TRAINER_ELITE_FOUR_LORELEI", "TRAINER_ELITE_FOUR_LORELEI_2"], clear: true, ids: ["TRAINER_ELITE_FOUR_LORELEI", "TRAINER_ELITE_FOUR_LORELEI_2"] },
    { name: "Bruno", flags: ["TRAINER_ELITE_FOUR_BRUNO", "TRAINER_ELITE_FOUR_BRUNO_2"], clear: true,
      ids: ["TRAINER_ELITE_FOUR_BRUNO", "TRAINER_ELITE_FOUR_BRUNO_2", "HGSS_TRAINER_ELITE_FOUR_BRUNO_BRUNO", "HGSS_TRAINER_ELITE_FOUR_BRUNO_BRUNO_2"] },
    { name: "Agatha", flags: ["TRAINER_ELITE_FOUR_AGATHA", "TRAINER_ELITE_FOUR_AGATHA_2"], clear: true, ids: ["TRAINER_ELITE_FOUR_AGATHA", "TRAINER_ELITE_FOUR_AGATHA_2"] },
    { name: "Lance", flags: ["TRAINER_ELITE_FOUR_LANCE", "TRAINER_ELITE_FOUR_LANCE_2"], clear: true,
      ids: ["TRAINER_ELITE_FOUR_LANCE", "TRAINER_ELITE_FOUR_LANCE_2", "HGSS_TRAINER_CHAMPION_LANCE", "HGSS_TRAINER_CHAMPION_LANCE_2"] },
    { name: "Blue", flags: ["victoryRoadRival"], clear: true,
      team: [["Pidgeot", 50], ["Arcanine", 50], ["Gyarados", 50], ["Exeggutor", 49], ["Alakazam", 50], ["Umbreon", 53]] },
    { name: "Red", flags: ["TRAINER_BOSS_GIOVANNI_2"], ids: ["HGSS_TRAINER_PKMN_TRAINER_RED_RED"],
      team: [["Pikachu", 72], ["Espeon", 72], ["Blastoise", 73], ["Venusaur", 73], ["Snorlax", 74], ["Charizard", 75]] },
    { name: "Leaf", flags: ["megaTowerDone"],
      team: [["Butterfree", 47], ["Wigglytuff", 47], ["Nidoqueen", 48], ["Politoed", 48], ["Venusaur", 50], ["Dragonite", 53]] },
    { name: "Koichi", unlocked: f => !!(f.gameClear && f.dojoRematch?.TRAINER_BLACK_BELT_KOICHI), team: dojoTeam },
    { name: "Professor Oak", flags: ["oakBattleWon"], team: oakTeam() }
  ];
  const ever = (flags, f) => !!(flags[f] || (flags.leagueEverBeaten || {})[f]);
  const others = (flags) => OTHERS.filter((o) => o.unlocked ? o.unlocked(flags) : o.flags.some((f) => ever(flags, f)) || (o.clear && flags.gameClear));
  // The teams each battles with, as [{ species, level }]: from their trainers
  // (WORLD_TRAINERS) and `team`; or, once the game has said (RaidDens.setTeams,
  // ui/game.js: its own changes to them, its rematches), those.
  let TEAMS = {}, LABELS = {};
  const fromIds = (ids) => (ids || []).map((id) => ((window.WORLD_TRAINERS || {})[id] || {}).party).filter((p) => p && p.length)
    .map((p) => p.map((m) => ({ species: m.species, level: m.level })));
  function teamsOf(L) {
    if (TEAMS[L.name]) return TEAMS[L.name]();
    return fromIds(L.ids).concat(L.team ? [L.team.map(([species, level]) => ({ species, level }))] : []);
  }
  // The highest-levelled of them (its top level; then its levels in all).
  const top = (t) => Math.max(...t.map((r) => r.level));
  const sum = (t) => t.reduce((n, r) => n + r.level, 0);
  const highest = (teams) => teams.filter((t) => t.length).sort((a, b) => top(b) - top(a) || sum(b) - sum(a))[0] || [];
  const strongestTeam = (L) => highest(teamsOf(L));
  const teamOf = (L) => strongestTeam(L).map((r) => r.species);
  // (ui/game.js: { name: () => [team, ...] } for their teams as it battles them; and names shown: { Blue: () => your rival's }.)
  const setTeams = (teams, labels) => { TEAMS = teams || {}; LABELS = labels || {}; };
  const label = (name) => (LABELS[name] ? LABELS[name]() : name);
  // Best offensive type matchup against the den.
  const hits = (species, type) => Math.max(...(window.DEX[species].types || []).map((t) => window.Damage.typeEffectiveness(t, [type])));
  const signatures = { Red: "Pikachu", Blue: "Umbreon", Leaf: "Butterfree" };
  function chooseMember(team, type, level, stars, rng, name) {
    const members = new Map();
    for (const m of team) {
      if (!window.DEX[m.species]) continue;
      const prev = members.get(m.species);
      if (!prev || m.teraAce || (!prev.teraAce && (m.saveForLast || m.level > prev.level))) members.set(m.species, m);
    }
    const roster = [...members.values()];
    if (!roster.length) return;
    const ace = roster.find(m => m.teraAce) || roster.find(m => m.saveForLast)
      || roster.find(m => m.species === signatures[name])
      || roster.reduce((a,b) => a.level > b.level ? a : b);
    // Test the actual four moves at the rolled level. Low-star allies can
    // use their TM, tutor and egg pool if level-up moves give no counter.
    const effective = move => {
      const m = window.MOVES[move];
      return m && m.cat !== "Status" && m.power > 0 && window.Damage.typeEffectiveness(m.type, [type]) > 1;
    };
    const choices = [];
    for (const source of roster) {
      const sp = source.species;
      let moves = movesetFor(sp, level, { stars, against: type });
      if (stars < 3 && !moves.some(effective)) moves = movesetFor(sp, level, { stars: 3, against: type });
      if (moves.some(effective)) choices.push({ source, moves });
    }
    // Prefer a natural type advantage. A specialist with none can bring coverage.
    const natural = choices.filter(c => hits(c.source.species, type) > 1);
    const pool = natural.length ? natural : choices;
    if (pool.length < 2) return pool[0];
    const favourite = pool.find(c => c.source === ace);
    const roll = rng();
    if (!favourite) return pool[Math.floor(roll * pool.length)];
    if (roll < 0.65) return favourite;
    const others = pool.filter(c => c !== favourite);
    return others[Math.floor((roll - 0.65) / 0.35 * others.length)] || others.at(-1);
  }
  function allyRecord(name, record) {
    if (name === "Misty" && record.species === "Gyarados") record.teraType = "Water";
    return record;
  }
  const trainerName = (t) => (t.className ? t.className + " " : "") + t.name;
  const TRAINER_POOL = {
    kanto: (id) => /^TRAINER_/.test(id) && !/LEADER|ELITE|CHAMPION|RIVAL|BOSS|ADMIN|GRUNT|TEAM_ROCKET|TWINS|COUPLE|SIS_AND_BRO|OLD_COUPLE|CRUSH_KIN|PAINTER/.test(id),
    johto: (id) => /^HGSS_TRAINER_/.test(id) && !/LEADER|ELITE|CHAMPION|RIVAL|PASSERBY|ROCKET|EXECUTIVE|GRUNT|TWINS|COUPLE/.test(id)
  };
  // The leaders you could invite: those you've beaten (`label`: the name shown).
  const leaders = (flags) => LEADERS.filter((L) => flags[L.id]).concat(others(flags)).map((L) => Object.assign({}, L, { label: label(L.name) }));
  // The three on your side: those of `invited` (leaders' names), then the region's trainers.
  function allies(den, raid, invited, rng) {
    rng = rng || Math.random;
    const type = den.type, lv = () => raid.level - 1 + Math.floor(rng() * 3), out = [];
    for (const name of invited || []) {
      const L = LEADERS.find((x) => x.name === name) || OTHERS.find((x) => x.name === name);
      if (!L || out.length >= 3) continue;
      const teams = teamsOf(L), level = lv();
      const pick = chooseMember(highest(teams), type, level, raid.stars, rng, L.name)
        || chooseMember(teams.flat(), type, level, raid.stars, rng, L.name);
      if (!pick) continue;
      const { source, moves } = pick;
      const record = window.Party.create(source.species, level, { ivs: 31, moves });
      if (window.ITEMS[source.item]?.category === "mega-stones") record.item = source.item;
      if (source.teraAce && source.teraType) record.teraType = source.teraType;
      out.push({ trainer: label(L.name), identity: L.name, leader: true, record: allyRecord(L.name, record) });
    }
    const region = ((window.WORLD_MAPS || {})[den.map] || {}).region === "johto" ? "johto" : "kanto";
    const T = window.WORLD_TRAINERS || {}, seen = new Set(out.map((a) => a.trainer));
    // (Each trainer once: their rematches, TRAINER_..._2 and on, with them, their highest-levelled team theirs.)
    const groups = {};
    for (const id of Object.keys(T)) {
      if (!TRAINER_POOL[region](id) || !T[id].party || !T[id].party.length || !T[id].name || /&/.test(T[id].name)) continue;
      (groups[id.replace(/_\d+$/, "")] || (groups[id.replace(/_\d+$/, "")] = [])).push(id);
    }
    const picks = Object.keys(groups).map((base) => {
      const ids = groups[base], party = highest(fromIds(ids)).filter(m => window.DEX[m.species]);
      const score = Math.max(...party.map(m => hits(m.species, type)));
      return { id: ids.find((id) => id === base) || ids[0], party, score, r: rng() };
    }).filter((x) => x.party.length).sort((a, b) => b.score - a.score || a.r - b.r);
    for (const x of picks) {
      if (out.length >= 3) break;
      const name = trainerName(T[x.id]);
      if (seen.has(name)) continue;
      const level = lv();
      const pick = chooseMember(x.party, type, level, raid.stars, rng);
      if (!pick) continue;
      seen.add(name);
      out.push({ trainer: name, record: window.Party.create(pick.source.species, level, { ivs: 20, moves: pick.moves }) });
    }
    return out;
  }

  // A Lure on a sleeping den: a raid of rolled stars, a Pokémon from its pool, its level.
  function start(flags, den, lure, badges, rng) {
    rng = rng || Math.random;
    const stars = rollStars(lure, badges, rng), pool = POOLS[den.type][stars - 1];
    const raid = { stars, species: pool[Math.floor(rng() * pool.length)], level: LEVELS[stars] + Math.floor(rng() * 4) };
    (flags.raidDens || (flags.raidDens = {}))[den.id] = raid;
    return raid;
  }
  function finish(flags, id) {
    if (flags.raidDens) delete flags.raidDens[id];
  }
  // ---------- Movesets ----------
  // A raid's Pokémon, and those beside you, get competitive movesets (as
  // Scarlet and Violet's raid Pokémon have), not just their latest level-up
  // moves: from what they learn by level, and from 3 stars on their TMs,
  // tutor and Egg moves too. Never a move that takes the user out (Golem's
  // Explosion, Memento, Final Gambit), one that needs a turn to charge or
  // recharge, or a one-hit KO.
  //   movesetFor(species, level, { stars, tera })      // the boss: STAB of its Tera Type
  //       first (Tera Blast if it has none), its own types', a setup or
  //       status move, coverage
  //   movesetFor(species, level, { stars, against })   // an ally: what's super
  //       effective against the raid's Tera Type first, then its own STAB
  const selfDestructs = (move) => !!(window.MOVES[move] || {}).selfdestruct;
  const SETUP = { Physical: ["Swords Dance", "Dragon Dance", "Bulk Up", "Shell Smash", "Coil", "Victory Dance", "Hone Claws"],
    Special: ["Nasty Plot", "Quiver Dance", "Calm Mind", "Shell Smash", "Tail Glow", "Take Heart", "Work Up"],
    any: ["Will-O-Wisp", "Thunder Wave", "Toxic", "Recover", "Roost", "Slack Off", "Soft-Boiled", "Synthesis", "Moonlight", "Leech Seed", "Iron Defense", "Amnesia"] };
  // (Nor moves that only work some of the time, or later: Focus Punch, Dream
  // Eater, Future Sight and the like.)
  const AWKWARD = new Set(["Focus Punch", "Dream Eater", "Future Sight", "Doom Desire", "Snore", "Sleep Talk", "Last Resort", "Belch",
    "Fling", "Natural Gift", "Spit Up", "Synchronoise", "Shell Trap", "Hidden Power", "Steel Roller", "Ice Spinner", "Dig", "Dive",
    "Fly", "Bounce", "Phantom Force", "Shadow Force", "Sky Drop", "Outrage", "Petal Dance", "Thrash", "Uproar", "Rollout", "Ice Ball",
    "Fake Out", "First Impression", "Counter", "Mirror Coat", "Metal Burst", "Bide", "Endeavor", "Final Gambit", "Struggle"]);
  function movesetFor(species, level, opts) {
    opts = opts || {};
    const M = window.MOVES, dex = window.DEX[species], L = (window.LEARNSETS_GEN6 || {})[species];
    if (!dex || !L) return window.RandomTeam.levelUpMoves(species, level, selfDestructs);
    const known = new Set(L.levelup.filter(([lv]) => lv <= level).map(([, m]) => m));
    if ((opts.stars || 0) >= 3) for (const k of ["tm", "tutor", "egg"]) for (const m of L[k] || []) known.add(m);
    const pool = [...known].filter((m) => M[m] && !selfDestructs(m) && !M[m].ohko && !(M[m].flags && (M[m].flags.charge || M[m].flags.recharge))
      && !M[m].isZ && !M[m].isMax && !AWKWARD.has(m));
    const cat = dex.atk >= dex.spa ? "Physical" : "Special";
    const close = Math.abs(dex.atk - dex.spa) <= Math.max(dex.atk, dex.spa) * 0.1;
    const stab = new Set(dex.types.concat(opts.tera ? [opts.tera] : []));
    const power = (m) => {
      const mv = M[m];
      if (mv.cat === "Status" || !mv.power) return 0;
      const hits = Array.isArray(mv.multihit) ? (mv.multihit[0] + mv.multihit[1]) / 2 : mv.multihit || 1;
      return mv.power * hits * Math.min(1, (mv.acc === true ? 100 : mv.acc || 100) / 100) * (stab.has(mv.type) ? 1.5 : 1)
        * (mv.cat === cat || close ? 1 : 0.55);
    };
    const attacks = pool.filter((m) => power(m) > 0).sort((a, b) => power(b) - power(a) || (a < b ? -1 : 1));
    const out = [];
    const add = (m) => { if (m && !out.includes(m) && out.length < 4) out.push(m); };
    const bestOf = (type) => attacks.find((m) => M[m].type === type);
    if (opts.against) {
      const eff = (m) => window.Damage.typeEffectiveness(M[m].type, [opts.against]);
      attacks.filter((m) => eff(m) > 1).slice(0, 2).forEach(add);
      for (const t of dex.types) add(bestOf(t));
      attacks.filter((m) => eff(m) >= 1).forEach(add);
    } else {
      add(bestOf(opts.tera) || (opts.tera && M["Tera Blast"] && opts.stars >= 3 ? "Tera Blast" : null));
      for (const t of dex.types) add(bestOf(t));
      const setup = SETUP[cat].concat(SETUP.any).find((m) => known.has(m));
      if (out.length < 4) add(setup);
      // (Coverage: the strongest of another type than those it has.)
      add(attacks.find((m) => !out.some((o) => M[o].type === M[m].type)));
    }
    attacks.forEach(add);
    pool.forEach(add);
    return out.length ? out : window.RandomTeam.levelUpMoves(species, level, selfDestructs);
  }
  // The Tera Raid Pokémon: Terastallized into the den's type as soon as it's out.
  function boss(den, raid, rng) {
    const moves = RAID_MOVES[raid.species] || movesetFor(raid.species, raid.level, { stars: raid.stars, tera: den.type });
    const r = window.Party.create(raid.species, raid.level, { ivs: IVS[raid.stars], rng, moves });
    return Object.assign(r, { teraType: den.type, teraAce: true });
  }
  // "Bug Catcher Garret, Lass Janice and
  //  Cooltrainer Nathan joined the Tera Raid!": the names and the rest in
  // lines of at most `width` letters, so long names don't run off the text box.
  function joinedText(names, width) {
    width = width || 34;
    const words = (names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0] || "Nobody")
      .split(" ").concat(["joined", "the", "Tera", "Raid!"]);
    const lines = [""];
    for (const w of words) {
      const cur = lines[lines.length - 1];
      if (cur && (cur + " " + w).length > width) lines.push(w);
      else lines[lines.length - 1] = cur ? cur + " " + w : w;
    }
    return lines.join("\n");
  }

  // ---------- Rewards ----------

  const VITAMINS = ["hp-up", "protein", "iron", "calcium", "zinc", "carbos"];
  const WINGS = ["health-wing", "muscle-wing", "resist-wing", "genius-wing", "clever-wing", "swift-wing"];
  const BERRIES = {
    common: ["oran-berry", "cheri-berry", "chesto-berry", "pecha-berry", "rawst-berry", "aspear-berry", "persim-berry"],
    good: ["sitrus-berry", "leppa-berry", "lum-berry", "figy-berry", "wiki-berry", "mago-berry", "aguav-berry", "iapapa-berry"],
    // (The ones that lower EVs and raise friendship.)
    training: ["pomeg-berry", "kelpsy-berry", "qualot-berry", "hondew-berry", "grepa-berry", "tamato-berry"],
    rare: ["liechi-berry", "ganlon-berry", "salac-berry", "petaya-berry", "apicot-berry", "lansat-berry", "starf-berry"]
  };
  // By stars: money, Exp. Candies, how many Wings (1 and 2 stars) or vitamins
  // (3 stars and up), and how many Berries from which kinds.
  const REWARDS = [null,
    { money: 1500, candies: [["exp-candy-xs", 3]], wings: 5, vitamins: 0, berries: [2, ["common"]] },
    { money: 3000, candies: [["exp-candy-xs", 3], ["exp-candy-s", 2]], wings: 10, vitamins: 0, berries: [3, ["common", "good"]] },
    { money: 6000, candies: [["exp-candy-s", 3], ["exp-candy-m", 2]], vitamins: 2, berries: [4, ["good"]] },
    { money: 10000, candies: [["exp-candy-m", 3], ["exp-candy-l", 2]], vitamins: 3, berries: [5, ["good", "training"]] },
    { money: 20000, candies: [["exp-candy-l", 3], ["exp-candy-xl", 2]], vitamins: 5, berries: [6, ["training", "rare"]] }
  ];
  // ...and Tera Shards of the den's type (`type`), by stars.
  const SHARDS = [0, 4, 6, 10, 15, 25];
  function rewards(stars, rng, type) {
    rng = rng || Math.random;
    const R = REWARDS[stars], got = {};
    if (type) got[type.toLowerCase() + "-tera-shard"] = SHARDS[stars];
    const add = (id, n) => { if (window.ITEMS[id]) got[id] = (got[id] || 0) + n; };
    const pick = (list) => list[Math.floor(rng() * list.length)];
    // (The first kind of candy, one more half the time.)
    R.candies.forEach(([id, n], i) => add(id, n + (i === 0 && rng() < 0.5 ? 1 : 0)));
    for (let i = 0; i < (R.wings || 0); i++) add(pick(WINGS), 1);
    for (let i = 0; i < R.vitamins; i++) add(pick(VITAMINS), 1);
    const berries = [].concat(...R.berries[1].map((k) => BERRIES[k]));
    for (let i = 0; i < R.berries[0]; i++) add(pick(berries), 1);
    return { money: R.money, items: Object.entries(got) };
  }

  window.RaidDens = { oakTeam, dojoTeam, LEADERS, OTHERS, leaders, allies, allyRecord, setTeams, teamOf, strongestTeam, ALLY_HP: 2.5, DENS, byScript, active, maxStars, rollStars, start, finish, boss, movesetFor, joinedText, rewards, POOLS, isKanto, RAID_MOVES, BADGES, LEVELS, IVS, HP, TURNS, LURE_STARS, REWARDS, SHARDS };
})();
