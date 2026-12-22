// Wild Pokémon and trainers, scaled to the player's party
// Depends on: window.DEX, window.EVOLUTIONS, window.LEARNSETS_GEN6, window.Party
//
//   Encounters.wild(partyLevel)       // -> a party record for a wild Pokémon
//   Encounters.trainer(partyLevel)    // -> { name, team: [records] }
//   Encounters.withHeldItem(record, lead)   // a wild Pokémon holding what it rolls (data/wild-items.js)
//
// A species can appear from its "minimum level": 1 for a base form, its
// evolution level for level-up evolutions, the same as its pre-evolution for
// friendship evolutions (so Pikachu shows up as early as Pichu), and 20 levels
// later for stone, trade and other evolutions. Legendary and mythical Pokémon
// never appear.

(function () {
  "use strict";

  const LEGENDARY_EGG_STEPS = 20480;   // every legendary and mythical has at least this
  const LATE_EVOLUTION_GAP = 20;
  const TRAINER_NAMES = [
    "Youngster Ben", "Lass Amy", "Bug Catcher Rick", "Hiker Doug", "Fisherman Ned",
    "Picnicker Rosa", "Camper Leo", "Ace Trainer Vera", "Swimmer Kai", "Psychic Iris"
  ];

  let minLevels = null;

  function buildMinLevels() {
    const prevo = {};
    for (const [from, list] of Object.entries(window.EVOLUTIONS)) {
      for (const e of list) if (!prevo[e.into]) prevo[e.into] = { from, e };
    }
    const memo = {};
    const minLevel = (species) => {
      if (memo[species] != null) return memo[species];
      const p = prevo[species];
      let lvl = 1;
      if (p) {
        const base = minLevel(p.from);
        if (p.e.method === "level" || p.e.method === "shed") lvl = Math.max(base, p.e.level || 1);
        else if (p.e.method === "friendship") lvl = base;
        else lvl = base + LATE_EVOLUTION_GAP;
      }
      return (memo[species] = lvl);
    };
    const out = {};
    for (const [name, dex] of Object.entries(window.DEX)) {
      // Alternate formes only when something evolves into them (Wormadam's cloaks).
      if ((dex.id >= 10000 && !prevo[name]) || dex.baseEggSteps >= LEGENDARY_EGG_STEPS) continue;
      if (!window.LEARNSETS_GEN6[name]) continue;
      out[name] = minLevel(name);
    }
    return out;
  }

  // Species that can appear at `level`.
  function speciesFor(level) {
    if (!minLevels) minLevels = buildMinLevels();
    return Object.keys(minLevels).filter((s) => minLevels[s] <= level);
  }

  const clampLevel = (n) => Math.max(2, Math.min(100, n));
  const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

  // A wild Pokémon a little below the party's level.
  function wild(partyLevel, rng) {
    rng = rng || Math.random;
    const level = clampLevel(partyLevel - randInt(rng, 0, 3));
    return window.Party.create(pick(speciesFor(level), rng), level, { rng });
  }

  // A trainer with 1-3 Pokémon around the party's level.
  function trainer(partyLevel, rng) {
    rng = rng || Math.random;
    const size = randInt(rng, 1, 3);
    const team = [];
    while (team.length < size) {
      const level = clampLevel(partyLevel + randInt(rng, -2, 0));
      const species = pick(speciesFor(level), rng);
      if (team.some((r) => r.species === species)) continue;
      team.push(window.Party.create(species, level, { rng }));
    }
    return { name: pick(TRAINER_NAMES, rng), team };
  }

  // What a wild Pokémon is holding (data/wild-items.js: FireRed's, else
  // Emerald's): as SetWildMonHeldItem, 45% nothing, 50% the common item and
  // 5% the rare one; with a lead Pokémon with Compound Eyes (as in Emerald),
  // 20% nothing, 60% common and 20% rare; both the same item, always that.
  // -> an item id, or "".
  function heldItem(species, rng, compoundEyes) {
    const items = (window.WILD_ITEMS || {})[species];
    if (!items) return "";
    const [common, rare] = items;
    if (common === rare) return common || "";
    const r = Math.floor((rng || Math.random)() * 100);
    const none = compoundEyes ? 20 : 45, notRare = compoundEyes ? 80 : 95;
    return (r < none ? "" : r < notRare ? common : rare) || "";
  }
  // A wild Pokémon's record, holding what it rolls (`lead`: your lead Pokémon's record, for Compound Eyes).
  function withHeldItem(record, lead, rng) {
    record.item = heldItem(record.species, rng, !!lead && lead.ability === "Compound Eyes");
    return record;
  }

  // ---------- The lead Pokémon's abilities outside of battle ----------
  //
  // As the latest games that have them (Sword and Shield, Scarlet and Violet)
  // do: `lead` is your first Pokémon that's neither an Egg nor fainted.
  //
  // How often wild Pokémon appear: Stench, White Smoke, Quick Feet and
  // Infiltrator halve it; Illuminate, Arena Trap and No Guard double it.
  const RATE_HALF = ["Stench", "White Smoke", "Quick Feet", "Infiltrator"];
  const RATE_DOUBLE = ["Illuminate", "Arena Trap", "No Guard"];
  function leadRateScale(lead) {
    if (!lead) return 1;
    return RATE_HALF.includes(lead.ability) ? 0.5 : RATE_DOUBLE.includes(lead.ability) ? 2 : 1;
  }
  // Which wild Pokémon turns up (`mon`: World.pickWild's { species, level,
  // slot }; `table`: the map's table it came from, { slots }): Static and
  // Lightning Rod make it an Electric type half the time, Magnet Pull a Steel
  // type, Flash Fire a Fire type, Storm Drain a Water type, Harvest a Grass
  // type, if the table has one; Keen Eye and Intimidate turn away half the
  // Pokémon five or more levels below the lead's; Hustle, Pressure and Vital
  // Spirit make it its slot's highest level half the time. -> mon or null.
  const TYPE_LURES = { "Static": "Electric", "Lightning Rod": "Electric", "Magnet Pull": "Steel", "Flash Fire": "Fire", "Storm Drain": "Water", "Harvest": "Grass" };
  const slotSpecies = (s) => [s.species, s.morning, s.night, s.alt, s.altMorning, s.altNight].filter((k, i, all) => k && all.indexOf(k) === i);
  const hasType = (species, type) => !!window.DEX[species] && window.DEX[species].types.includes(type);
  function leadWild(mon, lead, table, rng) {
    if (!mon || !lead) return mon;
    rng = rng || Math.random;
    const a = lead.ability, slots = (table && table.slots) || [];
    if (TYPE_LURES[a] && rng() < 0.5) {
      const found = [];
      slots.forEach((s, i) => slotSpecies(s).forEach((sp) => { if (hasType(sp, TYPE_LURES[a])) found.push([i, sp]); }));
      if (found.length) {
        const [slot, species] = found[Math.floor(rng() * found.length)], s = slots[slot];
        mon = { species, level: s.min + Math.floor(rng() * (s.max - s.min + 1)), slot };
      }
    }
    if ((a === "Keen Eye" || a === "Intimidate") && mon.level <= lead.level - 5 && rng() < 0.5) return null;
    if ((a === "Hustle" || a === "Pressure" || a === "Vital Spirit") && slots[mon.slot] && rng() < 0.5) mon.level = slots[mon.slot].max;
    return mon;
  }
  // What it's like (`record`: its Party record): Synchronize gives it the
  // lead's nature; Cute Charm makes it the opposite gender two times in three.
  function leadRecord(record, lead, rng) {
    if (!record || !lead) return record;
    rng = rng || Math.random;
    if (lead.ability === "Synchronize" && window.NATURES[lead.nature]) record.nature = lead.nature;
    if (lead.ability === "Cute Charm" && record.gender !== "N" && (lead.gender === "M" || lead.gender === "F") && rng() < 2 / 3)
      record.gender = lead.gender === "M" ? "F" : "M";
    return record;
  }

  // Scarlet and Violet Pickup percentages after a successful activation.
  // https://www.serebii.net/scarletviolet/pickup.shtml
  // Each column covers ten levels, starting with 1–10 and ending with 91–100.
  const pickupRates = {
    "potion":         [35, 10,  0,  0,  0,  0,  0,  0,  0,  0],
    "super-potion":   [15, 15, 15, 10,  0,  0,  0,  0,  0,  0],
    "poke-doll":      [10, 10, 10, 10,  0,  0,  0,  0,  0,  0],
    "full-heal":      [10, 20, 20, 20, 20, 10,  0,  0,  0,  0],
    "revive":         [ 3,  5, 10, 10, 10, 10, 15,  0,  0,  0],
    "hyper-potion":   [ 3,  3,  5, 10, 20, 20, 20, 20, 10,  0],
    "ether":          [ 1,  2,  3,  4,  5,  0,  0,  0,  0,  0],
    "tiny-mushroom":  [20, 10,  0,  0,  0,  0,  0,  0,  0,  0],
    "big-mushroom":   [ 3, 15, 10,  0,  0,  0,  0,  0,  0,  0],
    "max-potion":     [ 0,  3,  3,  3, 10, 10, 10, 20, 20, 20],
    "rare-candy":     [ 0,  1,  1,  2,  2,  3,  3,  4,  4,  5],
    "sun-stone":      [ 0,  3,  3,  5,  5,  7,  7,  7, 10, 12],
    "moon-stone":     [ 0,  3,  3,  5,  5,  7,  7,  7, 10, 12],
    "max-revive":     [ 0,  0,  3,  3,  3, 10, 10, 10, 10, 10],
    "max-ether":      [ 0,  0,  1,  2,  3,  4,  5,  0,  0,  0],
    "pp-up":          [ 0,  0,  1,  2,  2,  3,  3,  4,  4,  5],
    "nugget":         [ 0,  0,  5,  5,  5,  5,  5,  5,  5,  5],
    "balm-mushroom":  [ 0,  0,  1,  3,  3,  3,  3,  5,  5,  5],
    "big-nugget":     [ 0,  0,  1,  1,  1,  1,  3,  6,  8, 10],
    "white-herb":     [ 0,  0,  1,  1,  1,  1,  1,  1,  1,  1],
    "power-herb":     [ 0,  0,  1,  1,  1,  1,  1,  1,  1,  1],
    "mental-herb":    [ 0,  0,  1,  1,  1,  1,  1,  1,  1,  1],
    "destiny-knot":   [ 0,  0,  1,  1,  1,  1,  1,  1,  1,  1],
    "leftovers":      [ 0,  0,  1,  1,  1,  1,  1,  1,  1,  1],
    "elixir":         [ 0,  0,  0,  0,  1,  2,  3,  4,  5,  5],
    "max-elixir":     [ 0,  0,  0,  0,  0,  0,  1,  2,  3,  5],
    "bottle-cap":     [ 0,  0,  0,  0,  0,  0,  0,  1,  1,  1],
  };
  const PICKUP = Array.from({ length: 10 }, (_, i) =>
    Object.entries(pickupRates).filter(([, rates]) => rates[i]).map(([item, rates]) => [item, rates[i]]));
  const PICKUP_CHANCE = 0.1;
  function pickupItem(level, rng) {
    const row = PICKUP[Math.min(PICKUP.length - 1, Math.max(0, Math.floor((level - 1) / 10)))];
    let roll = (rng || Math.random)() * 100;
    for (const [item, pct] of row) { if (roll < pct) return item; roll -= pct; }
    return row[0][0];
  }
  // -> [[record, item]] for each of `party` that picked something up (it holds it now).
  function pickup(party, rng) {
    rng = rng || Math.random;
    const out = [];
    for (const r of party || []) {
      if (r.egg || r.ability !== "Pickup" || r.item || rng() >= PICKUP_CHANCE) continue;
      r.item = pickupItem(r.level, rng);
      out.push([r, r.item]);
    }
    return out;
  }

  window.Encounters = { speciesFor, wild, trainer, heldItem, withHeldItem, minLevel: (s) => (minLevels || (minLevels = buildMinLevels()))[s],
    leadRateScale, leadWild, leadRecord, pickup, pickupItem, PICKUP, PICKUP_CHANCE, RATE_HALF, RATE_DOUBLE, TYPE_LURES };
})();
