"use strict";
// Encounter state shared by moves and Traits. Native Pokémon records never enter this module.
window.UltimaxEffects = ({ fighter, nativeType, elementOf, effectiveness, encounters, boost, inflict, canHave, stat, act, pokemonAbility, pokemonStats }) => {
  const all = (b) => [...b.allies, ...b.foes].filter((f) => f.hp > 0);
  const team = (b, f) => (f.side === "ally" ? b.allies : b.foes);
  const friends = (b, f) => team(b, f).filter((x) => x !== f && x.hp);
  const enemies = (b, f) => all(b).filter((x) => x.side !== f.side);
  const pick = (b, xs) => xs[Math.floor(b.rand() * xs.length)];
  const has = (f, ...names) => !f.suppressed && !f.gas && names.includes(f.trait);
  function refresh(b) {
    const active = all(b),
      gas = active.some((t) => t.trait === "Neutralizing Gas" && !t.suppressed);
    for (const f of active) {
      f.gas = gas && f.trait !== "Neutralizing Gas";
      if (has(f, "Forecast")) f.types = [sun(b) ? "Fire" : rain(b) ? "Water" : cold(b) ? "Ice" : "Normal"];
      if (has(f, "Mimicry")) f.types = b.terrain ? [terrainType(b)] : f.base.types;
    }
  }
  const terrainType = (b) =>
    ({ GrassyTerrain: "Grass", ElectricTerrain: "Electric", PsychicTerrain: "Psychic", MistyTerrain: "Fairy" })[b.terrain] ||
    "Normal";
  function release(f) {
    boost(f, { def: -f.stockpile, spd: -f.stockpile });
    f.stockpile = 0;
  }
  const bypass = (f) => has(f, "Mold Breaker", "Teravolt", "Turboblaze");
  const grounded = (b, f) =>
    !!b.field.Gravity || !(f.time.float || f.types.includes("Flying") || has(f, "Levitate", "Eelevate"));
  const activeWeather = (b) => (all(b).some((f) => has(f, "Air Lock", "Cloud Nine")) ? "" : b.weather);
  const sun = (b) => ["SunnyDay", "DesolateLand"].includes(activeWeather(b));
  const rain = (b) => ["RainDance", "PrimordialSea"].includes(activeWeather(b));
  const cold = (b) => ["Snow", "Hail"].includes(activeWeather(b));
  const setWeather = (b, key) => {
    b.weather = key;
    b.field.weather = 5;
  };
  const setTerrain = (b, key) => {
    b.terrain = key;
    b.field.terrain = 5;
  };
  const weather = {
    "Sunny Day": "SunnyDay",
    "Rain Dance": "RainDance",
    Hail: "Hail",
    Sandstorm: "Sandstorm",
    Snowscape: "Snow",
    "Shadow Sky": "ShadowSky",
  };
  const surges = {
    "Electric Surge": "ElectricTerrain",
    "Misty Surge": "MistyTerrain",
    "Grassy Surge": "GrassyTerrain",
    "Psychic Surge": "PsychicTerrain",
  };
  const climates = {
    Drought: "SunnyDay",
    Drizzle: "RainDance",
    "Sand Stream": "Sandstorm",
    "Snow Warning": "Snow",
    "Desolate Land": "DesolateLand",
    "Primordial Sea": "PrimordialSea",
    "Delta Stream": "DeltaStream",
    "Orichalcum Pulse": "SunnyDay",
  };
  const heal = (f, n) => {
    if (f.hp && !f.time.healBlock) f.hp = Math.min(f.maxHp, f.hp + Math.max(1, Math.floor(n)));
  };
  const hurt = (f, n) => {
    if (!has(f, "Magic Guard")) f.hp = Math.max(0, f.hp - Math.max(1, Math.floor(n)));
  };
  const status = (b, f, key) => {
    if (f.hp && canHave(f, key)) {
      inflict(b, f, key);
      return true;
    }
    return false;
  };
  const resetStages = (f) => {
    for (const k in f.boosts) f.boosts[k] = 0;
  };
  const screens = ["Reflect", "Light Screen", "Aurora Veil", "Safeguard", "Mist"];
  const hazards = ["Stealth Rock", "Sticky Web", "Spikes", "Toxic Spikes"];
  const clear = (s, keys) => keys.forEach((k) => delete s[k]);
  // Form changes use the same zero-IV formula as initial party translation.
  function form(f, species) {
    if (!DEX[species] || f.transformed || f.species === species || !f.hp) return;
    const stats = pokemonStats(species, f.lv, f.evs);
    Object.assign(f, {
      species,
      types: [...DEX[species].types],
      hp: Math.max(1, f.hp + stats.hp - f.maxHp),
      maxHp: stats.hp,
      str: stats.atk,
      def: stats.def,
      int: stats.spa,
      will: stats.spd,
      spd: stats.spe,
    });
  }
  function healthForm(f) {
    if (!f.species || f.transformed) return;
    const low = f.hp <= f.maxHp / 2;
    if (has(f, "Schooling") && f.species.startsWith("Wishiwashi"))
      form(f, f.lv >= 20 && f.hp > f.maxHp / 4 ? "Wishiwashi-School" : "Wishiwashi");
    if (has(f, "Shields Down") && f.species.startsWith("Minior")) form(f, low ? "Minior-Core" : "Minior");
    if (has(f, "Zen Mode") && f.species.startsWith("Darmanitan")) {
      if (f.species.includes("Galar")) form(f, low ? "Darmanitan-Galar-Zen" : "Darmanitan-Galar");
      else form(f, low ? "Darmanitan-Zen" : "Darmanitan-Standard");
    }
    if (has(f, "Power Construct") && low && f.species.startsWith("Zygarde")) form(f, "Zygarde-Complete");
  }
  function entry(b, f, say) {
    const side = b.sides[f.side];
    if (!has(f, "Magic Guard") && f.item !== "heavy-duty-boots") {
      if (side["Stealth Rock"]) hurt(f, (f.maxHp * effectiveness("Earth", f.types)) / 8);
      if (grounded(b, f)) {
        if (side.Spikes) hurt(f, f.maxHp / [0, 8, 6, 4][side.Spikes]);
        if (side["Sticky Web"]) boost(f, { spe: -1 });
        if (f.types.includes("Poison")) delete side["Toxic Spikes"];
        else if (side["Toxic Spikes"]) status(b, f, side["Toxic Spikes"] > 1 ? "toxic" : "poison");
      }
    }
    if (!f.hp || f.suppressed || f.gas || !f.trait) return;
    healthForm(f);
    const foes = enemies(b, f),
      others = friends(b, f);
    const announce = () => say(f.name + " · " + f.trait);
    if (climates[f.trait]) {
      setWeather(b, climates[f.trait]);
      announce();
    }
    if (surges[f.trait] || f.trait === "Hadron Engine") {
      setTerrain(b, surges[f.trait] || "ElectricTerrain");
      announce();
    }
    switch (f.trait) {
      case "Tera Shift":
        if (f.species === "Terapagos") {
          form(f, "Terapagos-Terastal");
          f.trait = "Tera Shell";
        }
        break;
      case "RKS System":
        if (f.species?.startsWith("Silvally") && f.item.endsWith("-memory")) {
          const type = f.item.slice(0, -7);
          form(f, "Silvally-" + type[0].toUpperCase() + type.slice(1));
        }
        break;
      case "Frisk":
        for (const t of foes) if (t.item) say(f.name + " spotted " + t.item + "!");
        break;
      case "Forewarn": {
        const m = foes.flatMap((t) => Object.values(t.abilities)).sort((a, b) => (b.power || 0) - (a.power || 0))[0];
        if (m) say(f.name + " sensed " + m.name + "!");
        break;
      }
      case "Anticipation":
        if (
          foes.some((t) => Object.values(t.abilities).some((m) => ["phys", "magic"].includes(m.kind) && effectiveness(m.type || m.element, f.types) > 1))
        )
          announce();
        break;
      case "Intimidate":
        for (const x of foes) {
          if (x.substitute || has(x, "Inner Focus", "Own Tempo", "Oblivious", "Scrappy")) continue;
          say(f.name + " · Intimidate! " + boost(x, { atk: has(x, "Guard Dog") ? 1 : -1 }, f));
        }
        break;
      case "Supersweet Syrup":
        for (const x of foes) boost(x, { evasion: -1 }, f);
        announce();
        break;
      case "Download":
        boost(f, foes.reduce((n, x) => n + x.def - x.will, 0) < 0 ? { atk: 1 } : { spa: 1 });
        announce();
        break;
      case "Intrepid Sword":
      case "Dauntless Shield":
        if (!f.entryUsed) {
          boost(f, f.trait === "Intrepid Sword" ? { atk: 1 } : { def: 1 });
          f.entryUsed = true;
          announce();
        }
        break;
      case "Trace": {
        const x = pick(
          b,
          foes.filter((x) => x.trait && x.trait !== "Trace"),
        );
        if (x) {
          announce();
          f.trait = x.trait;
        }
        break;
      }
      case "Imposter":
        if (foes.length) {
          transform(f, foes[0]);
          announce();
        }
        break;
      case "Costar":
        if (others.length) f.boosts = { ...others[0].boosts };
        break;
      case "Hospitality":
        for (const x of others) heal(x, x.maxHp / 4);
        announce();
        break;
      case "Curious Medicine":
        others.forEach(resetStages);
        break;
      case "Screen Cleaner":
        for (const side of Object.values(b.sides)) clear(side, screens.slice(0, 3));
        break;
    }
  }
  function switchIn(b, out, mode, say, choice) {
    const reserve = out.side === "ally" ? b.reserve : b.bench;
    const i = choice ?? reserve.findIndex((x) => x.hp > 0);
    if (i < 0) return false;
    const incoming = reserve[i],
      line = team(b, out);
    const passed = mode === "Baton Pass";
    if (passed) incoming.boosts = { ...out.boosts };
    if (passed || mode === "Shed Tail") incoming.substitute = out.substitute;
    if (mode === "Healing Wish" || mode === "Lunar Dance") {
      incoming.hp = incoming.maxHp;
      incoming.status = null;
      if (mode === "Lunar Dance" && incoming.resource !== "Heat") incoming.mp = incoming.maxMp;
    }
    if (out.hp && has(out, "Regenerator")) heal(out, out.maxHp / 3);
    if (has(out, "Natural Cure")) out.status = null;
    // Restore base form, moves and Trait, keeping only persistent combat resources.
    const { hp, mp, item, status: condition, base, side, entryUsed } = out;
    reserve[i] = fighter({
      ...base,
      base,
      side,
      hp,
      mp,
      item,
      status: condition,
      sleepTurns: out.sleepTurns,
      entryUsed,
      time: {},
      boosts: { ...base.boosts },
      abilities: { ...base.abilities },
    });
    if (has(out, "Zero to Hero") && out.species?.startsWith("Palafin")) form(reserve[i], "Palafin-Hero");
    encounters.set(reserve[i], b);
    line[line.indexOf(out)] = incoming;
    for (const t of all(b)) {
      if (t.trapped === out) delete t.trapped;
      if (t.attracted === out) delete t.attracted;
      if (t.octolock === out) delete t.octolock;
    }
    refresh(b);
    incoming.entered = b.turnNo + 1;
    say(incoming.name + " steps in for " + out.name + "!");
    entry(b, incoming, say);
    return true;
  }
  function trapped(b, f) {
    if (f.types.includes("Ghost") || has(f, "Run Away")) return false;
    return (
      b.field["Fairy Lock"] ||
      f.trapped ||
      enemies(b, f).some(
        (x) =>
          has(x, "Shadow Tag") ||
          (has(x, "Arena Trap") && grounded(b, f)) ||
          (has(x, "Magnet Pull") && f.types.includes("Steel")),
      )
    );
  }
  function speed(b, f) {
    let v = stat(f, "spd");
    if (b.sides[f.side].Tailwind) v *= 2;
    if (
      (has(f, "Swift Swim") && rain(b)) ||
      (has(f, "Chlorophyll") && sun(b)) ||
      (has(f, "Slush Rush") && cold(b)) ||
      (has(f, "Sand Rush") && activeWeather(b) === "Sandstorm") ||
      (has(f, "Surge Surfer") && b.terrain === "ElectricTerrain") ||
      (has(f, "Unburden") && f.consumed && !f.item)
    )
      v *= 2;
    if (has(f, "Quick Feet") && f.status) v *= f.status === "paralysis" ? 3 : 1.5;
    if (has(f, "Stall")) return -1e4;
    if (has(f, "Slow Start") && b.turnNo - (f.entered || 1) < 5) v /= 2;
    return b.field["Trick Room"] ? -v : v;
  }
  const damaging = (s) => !s || ["phys", "magic"].includes(s.kind);
  function priority(f, s) {
    let p = s?.priority || 0;
    if (s && !damaging(s) && has(f, "Prankster")) p++;
    if (s?.kind === "heal" && has(f, "Triage")) p += 3;
    if (s?.type === "Flying" && f.hp === f.maxHp && has(f, "Gale Wings")) p++;
    return p;
  }
  function intercept(b, f, x, s) {
    const flags = MOVES[s?.name]?.flags || {};
    if (MOVES[s?.name]?.flags?.wind && has(x, "Wind Rider") && !bypass(f)) {
      boost(x, { atk: 1 });
      return x.trait;
    }
    if (!bypass(f)) {
      if (
        ["Attract", "Disable", "Encore", "Heal Block", "Taunt", "Torment"].includes(s?.name) &&
        team(b, x).some((t) => t.hp && has(t, "Aroma Veil"))
      )
        return "Aroma Veil";
      if (
        (has(x, "Soundproof") && flags.sound) ||
        (has(x, "Bulletproof") && flags.bullet) ||
        (has(x, "Good as Gold") && !damaging(s)) ||
        (has(x, "Overcoat") && flags.powder)
      )
        return x.trait;
    }
    if (flags.powder && x.types.includes("Grass")) return "Grass";
    if (!damaging(s) && x.substitute && !flags.bypasssub && !flags.sound && !has(f, "Infiltrator")) return "Substitute";
    if (priority(f, s) > 0) {
      if (b.terrain === "PsychicTerrain" && grounded(b, x)) return "Psychic Terrain";
      const guard = team(b, x).find((t) => t.hp && has(t, "Dazzling", "Queenly Majesty", "Armor Tail"));
      if (guard && !bypass(f)) return guard.trait;
    }
    if (b.guards[x.side].crafty && !damaging(s)) return "Crafty Shield";
    if (b.guards[x.side].mat && damaging(s)) return "Mat Block";
    if (s?.type === "Ground" && x.time.float && !b.field.Gravity) return "Levitation";
    return "";
  }
  function accuracy(b, f, x, s, n) {
    if ((f.time.lock && f.lock === x) || has(f, "No Guard") || has(x, "No Guard") || x.time.telekinesis) return Infinity;
    if (x.confused && has(x, "Tangled Feet")) n *= 0.5;
    if (s && !damaging(s) && has(x, "Wonder Skin")) n = Math.min(0.5, n);
    if (has(f, "Compound Eyes")) n *= 1.3;
    if (has(f, "Victory Star") || friends(b, f).some((t) => has(t, "Victory Star"))) n *= 1.1;
    if (has(f, "Hustle") && (!s || s.kind === "phys")) n *= 0.8;
    if (b.field.Gravity) n *= 5 / 3;
    if ((has(x, "Sand Veil") && activeWeather(b) === "Sandstorm") || (has(x, "Snow Cloak") && cold(b))) n *= 0.8;
    return n;
  }

  // Adapt live Ultimax stats to the shared damage calculator. It handles type,
  // weather, held items, critical hits and the native offensive/defensive hooks.
  const codes = { sleep: "slp", burn: "brn", poison: "psn", toxic: "tox", freeze: "frz", paralysis: "par" };
  function view(b, f) {
    const z = f.boosts,
      swap = b.field["Wonder Room"];
    return {
      species: f.species || "",
      level: f.lv,
      hp: f.hp,
      maxhp: f.maxHp,
      types: f.types,
      ability: f.suppressed || f.gas ? "" : f.trait || "",
      item: f.time.embargo || b.field["Magic Room"] || has(f, "Klutz") ? "" : f.item,
      status: codes[f.status],
      happiness: f.happiness,
      gender: f.gender,
      stats: { hp: f.maxHp, atk: f.str, def: swap ? f.will : f.def, spa: f.int, spd: swap ? f.def : f.will, spe: f.spd },
      boosts: { atk: z.str, def: z.def, spa: z.int, spd: z.will, spe: z.spd },
    };
  }
  function damage(b, f, x, s, say) {
    if (has(f, "Gulp Missile") && f.species === "Cramorant" && ["Surf", "Dive"].includes(s?.name))
      form(f, f.hp > f.maxHp / 2 ? "Cramorant-Gulping" : "Cramorant-Gorging");
    const native = s && MOVES[s.name] && s.type;
    const name = native ? s.name : "Tackle",
      a = view(b, f),
      d = view(b, x);
    const side = b.sides[x.side],
      guard = has(f, "Infiltrator") ? {} : side;
    const allies = friends(b, f),
      others = friends(b, x);
    const allied = (trait) => allies.some((t) => has(t, trait));
    const crit = Damage.critChance(a, name, { critBoost: f.focus || 0 });
    const field = {
      weather: activeWeather(b),
      terrain: b.terrain,
      gravity: !!b.field.Gravity,
      reflect: guard.Reflect || guard["Aurora Veil"],
      lightScreen: guard["Light Screen"] || guard["Aurora Veil"],
    };
    const opts = {
      effectiveness,
      // Check the live fighter after type changes, including Protean and Soak.
      stab(type) {
        if (!f.elements.includes(elementOf(type))) return 1;
        return has(f, "Adaptability") ? 1.5 : 1.25;
      },
      crit:
        !side["Lucky Chant"] &&
        ((has(f, "Merciless") && ["poison", "toxic"].includes(x.status)) || f.time.laser || b.rand() < crit),
      ruin: {
        atk: all(b).some((t) => t !== f && has(t, "Tablets of Ruin")),
        spa: all(b).some((t) => t !== f && has(t, "Vessel of Ruin")),
        def: all(b).some((t) => t !== x && has(t, "Sword of Ruin")),
        spd: all(b).some((t) => t !== x && has(t, "Beads of Ruin")),
      },
      flowerGiftAtk: sun(b) && team(b, f).some((t) => t.hp && has(t, "Flower Gift")),
      flowerGiftSpD: sun(b) && team(b, x).some((t) => t.hp && has(t, "Flower Gift")),
      helpingHand: f.helped,
      charge: f.charge,
      stockpile: f.stockpile,
      lastDamageTaken: f.taken,
      movesAfterTarget: x.moved,
      extraAbilities: all(b)
        .filter((t) => t !== f && t !== x && !t.suppressed)
        .map((t) => t.trait)
        .filter(Boolean),
      battery: allied("Battery"),
      powerSpot: allied("Power Spot"),
      steelySpirit: allied("Steely Spirit"),
      plusMinus: has(f, "Plus", "Minus") && (allied("Plus") || allied("Minus")),
      friendGuard: others.filter((t) => has(t, "Friend Guard")).length,
    };
    if (s?.name === "Aura Wheel" && f.species === "Morpeko-Hangry") opts.moveType = "Dark";
    if (s?.name === "Multi-Attack" && has(f, "RKS System")) opts.moveType = f.types[0];
    if (!native) {
      opts.moveType = s?.element && s.element !== "Neutral" ? nativeType(s.element) : "Neutral";
      if(s?.kind==="magic")opts.moveCategory="Special";
      opts.movePower = s?.power || 40;
    }
    if (f.electrified || (b.field["Ion Deluge"] && s?.type === "Normal")) opts.moveType = "Electric";
    if (has(f, "Protean", "Libero") && native && !f.protean) {
      f.types = [s.type];
      f.protean = true;
    }
    const result = Damage.calc(a, d, name, field, opts);
    const type = result.type;
    if (!bypass(f)) {
      const absorb = { "Water Absorb": "Water", "Dry Skin": "Water", "Volt Absorb": "Electric", "Earth Eater": "Ground" };
      const gain = {
        "Lightning Rod": ["Electric", "spa"],
        "Storm Drain": ["Water", "spa"],
        "Motor Drive": ["Electric", "spe"],
        "Sap Sipper": ["Grass", "atk"],
        "Well-Baked Body": ["Fire", "def"],
        "Flash Fire": ["Fire", "fire"],
      };
      const g = gain[d.ability];
      if (absorb[d.ability] === type || g?.[0] === type) {
        if (!g) heal(x, x.maxHp / 4);
        else if (g[1] === "fire") x.flash = true;
        else boost(x, { [g[1]]: g[1] === "def" ? 2 : 1 });
        say(x.name + " · " + d.ability + "!");
        return;
      }
    }
    let amount = Damage.roll(result, b.rand) * result.hits;
    if (!amount) {
      say(x.name + " took no damage. " + result.notes.join(" "));
      return;
    }
    if (has(f, "Parental Bond") && result.hits === 1 && s?.target !== "all") amount *= 1.25;
    if (has(f, "Piercing Drill") && x.protected) amount /= 4;
    if (f.flash && type === "Fire") amount *= 1.5;
    if ((type === "Fire" && b.field["Water Sport"]) || (type === "Electric" && b.field["Mud Sport"])) amount /= 3;
    if (type === "Electric") f.charge = false;
    if (x.defending) amount /= 2;
    amount = Math.max(1, Math.round(amount));
    if (x.substitute && !MOVES[name].flags?.sound && !has(f, "Infiltrator")) {
      x.substitute = Math.max(0, x.substitute - amount);
      say(x.name + (x.substitute ? "’s substitute absorbed the hit!" : "’s substitute broke!"));
      return;
    }
    if (
      has(x, "Disguise", "Ice Face") &&
      !x.disguise &&
      !bypass(f) &&
      (has(x, "Disguise") || result.category === "Physical")
    ) {
      x.disguise = true;
      say(x.name + " · " + x.trait + "!");
      return;
    }
    const sturdy = has(x, "Sturdy") && !bypass(f) && x.hp === x.maxHp && result.hits === 1;
    const endured = amount >= x.hp && (x.enduring || sturdy);
    if (endured) {
      amount = x.hp - 1;
      if (sturdy) say(x.name + " · Sturdy!");
    }
    const before = x.hp;
    x.hp = Math.max(0, x.hp - amount);
    x.taken = before - x.hp;
    const thawed = type === "Fire" && x.status === "freeze";
    if (thawed) x.status = null;
    return { dmg: x.taken, multiplier: result.typeEffectiveness, crit: result.crit, endured, thawed, type, physical: result.category === "Physical", before };
  }
  function hit(b, f, x, s, res, say) {
    const contact = (!s || s.contact || !s.type) && !has(f, "Long Reach");
    const { type, physical, before } = res;
    if (has(x, "Wind Power") && MOVES[s?.name]?.flags?.wind) x.charge = true;
    if (has(x, "Gulp Missile") && x.species?.startsWith("Cramorant-")) {
      hurt(f, f.maxHp / 4);
      if (x.species === "Cramorant-Gorging") status(b, f, "paralysis");
      else boost(f, { def: -1 }, x);
      form(x, "Cramorant");
    }
    if (has(x, "Spicy Spray")) status(b, f, "burn");
    if (has(f, "Toxic Chain") && b.rand() < 0.3) status(b, x, "toxic");
    if (has(f, "Magician") && !f.item && x.item && !has(x, "Sticky Hold")) {
      f.item = x.item;
      x.item = "";
    }
    if (contact) {
      if (has(x, "Pickpocket") && !x.item && f.item && !has(f, "Sticky Hold")) {
        x.item = f.item;
        f.item = "";
      }
      const ailment = { Static: "paralysis", "Flame Body": "burn", "Poison Point": "poison" };
      if (has(x, "Rough Skin", "Iron Barbs")) hurt(f, f.maxHp / 8);
      if (!x.suppressed && (ailment[x.trait] || x.trait === "Effect Spore") && b.rand() < 0.3) {
        const key = ailment[x.trait] || pick(b, ["sleep", "poison", "paralysis"]);
        if (status(b, f, key)) say(x.trait + " caused " + key + "!");
      }
      if (has(x, "Gooey", "Tangling Hair")) boost(f, { spe: -1 }, x);
      if (has(x, "Mummy", "Lingering Aroma")) f.trait = x.trait;
      else if (has(x, "Wandering Spirit")) [x.trait, f.trait] = [f.trait, x.trait];
      if (has(f, "Poison Touch") && b.rand() < 0.3) status(b, x, "poison");
      if (has(x, "Perish Body")) f.time.perish = x.time.perish = 4;
      if (has(x, "Cute Charm") && f.gender !== x.gender && b.rand() < 0.3) f.attracted = x;
    }
    if (!x.hp) {
      for (const a of friends(b, x)) if (has(a, "Receiver", "Power of Alchemy") && x.trait) a.trait = x.trait;
      if (has(f, "Battle Bond") && !f.bondUsed) {
        boost(f, { atk: 1, spa: 1, spe: 1 });
        f.bondUsed = true;
      }
      if (x.bond) f.hp = 0;
      if (x.grudge && s) f.mp = 0;
      if (contact && has(x, "Aftermath") && !all(b).some((t) => has(t, "Damp"))) hurt(f, f.maxHp / 4);
      if (has(x, "Innards Out")) hurt(f, before);
      if (has(f, "Moxie", "Chilling Neigh", "As One (Glastrier)")) say(boost(f, { atk: 1 }));
      if (has(f, "Grim Neigh", "As One (Spectrier)")) say(boost(f, { spa: 1 }));
      if (has(f, "Beast Boost")) {
        const key = Object.entries({ atk: f.str, def: f.def, spa: f.int, spd: f.will, spe: f.spd }).sort(
          (a, b) => b[1] - a[1],
        )[0][0];
        say(boost(f, { [key]: 1 }));
      }
      for (const t of all(b)) if (has(t, "Soul-Heart")) boost(t, { spa: 1 });
      return;
    }
    if (has(x, "Stamina")) say(boost(x, { def: 1 }));
    if (physical && has(x, "Weak Armor")) say(boost(x, { def: -1, spe: 2 }));
    if (res.crit && has(x, "Anger Point")) x.boosts.str = 6;
    if ((has(x, "Justified") && type === "Dark") || (has(x, "Thermal Exchange") && type === "Fire")) boost(x, { atk: 1 });
    if (has(x, "Rattled") && ["Ghost", "Dark", "Bug"].includes(type)) boost(x, { spe: 1 });
    if (has(x, "Steam Engine") && ["Water", "Fire"].includes(type)) boost(x, { spe: 6 });
    if (has(x, "Water Compaction") && type === "Water") boost(x, { def: 2 });
    if (has(x, "Color Change") && type !== "Neutral") x.types = [type];
    if (has(x, "Cursed Body") && s && b.rand() < 0.3) {
      f.disabled = s.name;
      f.time.disabled = 4;
    }
    if (has(x, "Sand Spit")) setWeather(b, "Sandstorm");
    if (has(x, "Seed Sower")) setTerrain(b, "GrassyTerrain");
    if (has(x, "Electromorphosis")) x.charge = true;
    if (has(x, "Cotton Down")) for (const t of all(b)) if (t !== x) boost(t, { spe: -1 }, x);
    if (has(x, "Toxic Debris") && physical)
      b.sides[f.side]["Toxic Spikes"] = Math.min(2, (b.sides[f.side]["Toxic Spikes"] || 0) + 1);
    if (before > x.maxHp / 2 && x.hp <= x.maxHp / 2) {
      if (has(x, "Berserk")) boost(x, { spa: 1 });
      if (has(x, "Anger Shell")) boost(x, { atk: 1, spa: 1, spe: 1, def: -1, spd: -1 });
      if (has(x, "Emergency Exit", "Wimp Out")) switchIn(b, x, "", say);
    }
  }
  function tick(obj) {
    for (const k of Object.keys(obj)) if (--obj[k] <= 0) delete obj[k];
  }
  function end(b, say) {
    for (const f of all(b)) {
      if (f.time.perish === 1) {
        f.hp = 0;
        say(f.name + " fell to Perish Song!");
      }
      if (!f.hp) continue;
      if (f.time.drowsy === 1 && status(b, f, "sleep")) say(f.name + " fell asleep!");
      if (f.cursed) hurt(f, f.maxHp / 4);
      if (f.nightmare && f.status === "sleep") hurt(f, f.maxHp / 4);
      if (f.octolock) boost(f, { def: -1, spd: -1 }, f.octolock);
      if (has(f, "Speed Boost") && f.entered <= b.turnNo) say(f.name + " · Speed Boost! " + boost(f, { spe: 1 }));
      if ((has(f, "Shed Skin") && b.rand() < 1 / 3) || (has(f, "Hydration") && rain(b))) f.status = null;
      if (has(f, "Healer")) for (const x of friends(b, f)) if (b.rand() < 0.3) x.status = null;
      if (has(f, "Bad Dreams")) for (const x of enemies(b, f)) if (x.status === "sleep") hurt(x, x.maxHp / 8);
      if (
        (rain(b) && has(f, "Rain Dish")) ||
        (cold(b) && has(f, "Ice Body")) ||
        (b.terrain === "GrassyTerrain" && grounded(b, f))
      )
        heal(f, f.maxHp / 16);
      if (rain(b) && has(f, "Dry Skin")) heal(f, f.maxHp / 8);
      if (sun(b) && has(f, "Solar Power", "Dry Skin")) hurt(f, f.maxHp / 8);
      if (!has(f, "Overcoat", "Magic Guard")) {
        if (
          (activeWeather(b) === "Hail" && !f.types.includes("Ice") && !has(f, "Ice Body", "Snow Cloak")) ||
          (activeWeather(b) === "Sandstorm" &&
            !f.types.some((t) => ["Ground", "Rock", "Steel"].includes(t)) &&
            !has(f, "Sand Rush", "Sand Force", "Sand Veil")) ||
          (activeWeather(b) === "ShadowSky" && !f.types.includes("Shadow"))
        )
          hurt(f, f.maxHp / 16);
      }
      if (
        !b.field["Magic Room"] &&
        !enemies(b, f).some((t) => has(t, "Unnerve")) &&
        f.hp <= f.maxHp / 2 &&
        /^(sitrus|oran)-berry$/.test(f.item)
      )
        eat(f);
      if (f.item === "leftovers" && !f.time.embargo && !b.field["Magic Room"]) heal(f, f.maxHp / 16);
      if (f.time.chew === 1 && f.consumed && !f.item) {
        f.item = f.consumed;
        eat(f, true);
      }
      if (has(f, "Hunger Switch") && f.species?.startsWith("Morpeko"))
        form(f, f.species === "Morpeko" ? "Morpeko-Hangry" : "Morpeko");
      if (has(f, "Ice Face") && cold(b)) f.disguise = false;
      healthForm(f);
      tick(f.time);
      for (const k of ["helped", "snatch", "redirect", "coat", "electrified", "powder"]) delete f[k];
    }
    for (const wish of b.wishes || [])
      if (wish.turn === b.turnNo) {
        const recipient = wish.line[wish.slot];
        if (recipient.hp) {
          heal(recipient, wish.amount);
          say(recipient.name + " received the wish!");
        }
      }
    tick(b.field);
    if (!b.field.weather) b.weather = "";
    if (!b.field.terrain) b.terrain = "";
    for (const s of Object.values(b.sides))
      for (const k of Object.keys(s)) if (!hazards.includes(k) && --s[k] <= 0) delete s[k];
  }
  function eat(f, again = false) {
    if (!f.item?.endsWith("-berry") || f.time.embargo) return false;
    f.consumed = f.item;
    f.item = "";
    const strength = has(f, "Ripen") ? 2 : 1;
    if (has(f, "Cud Chew") && !again) f.time.chew = 2;
    if (f.consumed === "sitrus-berry") heal(f, (strength * f.maxHp) / 4);
    if (f.consumed === "oran-berry") heal(f, 10 * strength);
    const statBerry = {
      "liechi-berry": "atk",
      "ganlon-berry": "def",
      "petaya-berry": "spa",
      "apicot-berry": "spd",
      "salac-berry": "spe",
    };
    if (statBerry[f.consumed]) boost(f, { [statBerry[f.consumed]]: strength });
    if (f.consumed === "leppa-berry") f.mp = Math.min(f.maxMp, f.mp + 10 * strength);
    if (f.consumed === "lum-berry") f.status = null;
    if (has(f, "Cheek Pouch")) heal(f, f.maxHp / 3);
    return true;
  }
  function transform(f, x) {
    f.transformed = true;
    for (const k of ["str", "def", "int", "will", "spd", "trait", "types", "species", "form", "picture"]) f[k] = x[k];
    f.boosts = { ...x.boosts };
    f.abilities = { ...x.abilities };
  }
  function blocked(b, f, s) {
    if (!s) return "";
    if (f.time.encore && f.encore && f.abilities[f.encore] && s.name !== f.encore) return "Locked into " + f.encore;
    if (f.time.disabled && s.name === f.disabled) return "Disabled";
    if (f.time.taunt && !damaging(s)) return "Taunted";
    if (f.time.healBlock && (s.kind === "heal" || MOVES[s.name]?.flags?.heal)) return "Healing blocked";
    if (f.torment && s.name === f.last?.name) return "Tormented";
    if (enemies(b, f).some((x) => x.imprison && x.abilities[s.name])) return "Imprisoned";
    return "";
  }
  function cost(b, f, s) {
    const pressure = ["one", "all"].includes(s.target) ? enemies(b, f).filter((x) => has(x, "Pressure")).length : 0;
    return s.mp + pressure;
  }
  function before(b, f, c, say) {
    const action = c.act === "ability" ? f.abilities[c.ability] : null;
    if (has(f, "Stance Change") && f.species?.startsWith("Aegislash")) {
      if (action?.name === "King's Shield") form(f, "Aegislash-Shield");
      else if (c.act !== "defend" && damaging(action)) form(f, "Aegislash-Blade");
    }
    if (f.recharge) {
      f.recharge = false;
      say(f.name + " must recharge.");
      return false;
    }
    if ((f.attracted?.hp && b.rand() < 0.5) || (has(f, "Truant") && (b.turnNo - f.entered) % 2)) {
      say(f.name + " could not act!");
      return false;
    }
    if (f.time.encore && f.encore && f.abilities[f.encore]) {
      c.act = "ability";
      c.ability = f.encore;
    }
    const s = c.act === "ability" ? f.abilities[c.ability] : null;
    if (c.act === "ability" && (!s || blocked(b, f, s) || cost(b, f, s) > f.mp)) {
      say(f.name + " cannot use " + c.ability + "!");
      return false;
    }
    if (s?.selfdestruct && all(b).some((x) => has(x, "Damp"))) {
      say("Damp stopped " + s.name + "!");
      return false;
    }
    if (f.powder && s?.type === "Fire") {
      hurt(f, f.maxHp / 4);
      say("The powder exploded!");
      return false;
    }
    if (!s) f.last = null;
    return true;
  }
  const allyMoves = ["After You", "Ally Switch", "Helping Hand", "Hold Hands", "Instruct", "Spotlight", "Acupressure"];
  const selfMoves = [
    "Max Guard",
    "Chilly Reception",
    "Take Heart",
    "Tidy Up",
    "Shed Tail",
    "Dragon Cheer",
    "Shadow Hold",
    "Shadow Half",
    "Gear Up",
    "Flower Shield",
    "Magnetic Flux",
    "Venom Drench",
  ];
  function utility(base) {
    const target = allyMoves.includes(base.name) ? "ally" : selfMoves.includes(base.name) ? "self" : base.target;
    return { ...base, kind: "utility", target };
  }
  function use(b, f, s, c, say, h) {
    const n = s.name,
      party = team(b, f),
      side = b.sides[f.side],
      foes = enemies(b, f),
      other = b.sides[f.side === "ally" ? "foe" : "ally"];
    const ally = party[c.target] || friends(b, f)[0] || f;
    let x = s.target === "ally" ? ally : s.target === "one" ? h.pickFoe(c.target) : f;
    const fail = () => say(n + " failed!");
    if (!x || !x.hp) return fail();
    if (n === "Curse" && !f.types.includes("Ghost")) x = f;
    if (s.target === "one" && x !== f && !h.lands(x, s, h.opener)) return;
    if (s.target === "ally" && x === f && n !== "Acupressure") return fail();
    say(h.opener);
    const swap = (a, d, keys) => {
      for (const k of keys) [a[k], d[k]] = [d[k], a[k]];
    };
    const clearField = () => {
      for (const side of Object.values(b.sides)) clear(side, hazards);
    };
    const change = (t, stats) => {
      const msg = boost(t, stats, f);
      if (msg) say(msg);
    };
    const call = (user, move, target) => {
      if (!move || c.called || move.name === n) return fail();
      act(b, user, { act: "ability", ability: move.name, called: move, target }, say);
    };
    if (weather[n]) return setWeather(b, weather[n]);
    if (n === "Tailwind") for (const t of party) if (has(t, "Wind Rider")) boost(t, { atk: 1 });
    if (n.endsWith(" Terrain")) return setTerrain(b, n.replace(" ", ""));
    if (n.endsWith(" Room")) {
      if (b.field[n]) delete b.field[n];
      else b.field[n] = 5;
      return;
    }
    if (hazards.includes(n)) {
      other[n] = Math.min(n === "Spikes" ? 3 : n === "Toxic Spikes" ? 2 : 1, (other[n] || 0) + 1);
      return;
    }
    if (screens.includes(n) || ["Tailwind", "Lucky Chant"].includes(n)) {
      side[n] = n === "Tailwind" ? 4 : 5;
      return;
    }
    if (["Gravity", "Mud Sport", "Water Sport", "Fairy Lock", "Ion Deluge"].includes(n)) {
      b.field[n] = n === "Fairy Lock" ? 2 : n === "Ion Deluge" ? 1 : 5;
      return;
    }
    if (["Block", "Spider Web", "Mean Look", "Shadow Hold", "Octolock"].includes(n)) {
      for (const t of n === "Shadow Hold" ? foes : [x]) {
        t.trapped = f;
        if (n === "Octolock") t.octolock = f;
      }
      return;
    }
    switch (n) {
      case "Splash":
      case "Celebrate":
      case "Hold Hands":
        return say("Nothing happened.");
      case "Happy Hour":
        b.prizeMultiplier = 2;
        return;
      case "Aurora Veil":
        if (!cold(b)) return fail();
        side[n] = 5;
        return;
      case "Court Change":
        [b.sides.ally, b.sides.foe] = [b.sides.foe, b.sides.ally];
        return;
      case "Defog":
        clearField();
        clear(other, screens);
        b.terrain = "";
        return change(x, { evasion: -1 });
      case "Shadow Shed":
        clear(side, screens);
        clear(other, screens);
        return;
      case "Tidy Up":
        clearField();
        for (const t of all(b)) t.substitute = 0;
        return change(f, { atk: 1, spe: 1 });
      case "Shadow Half":
        for (const t of all(b)) t.hp = Math.ceil(t.hp / 2);
        f.recharge = true;
        return;
      case "Max Guard":
        f.protected = "protect";
        return;
      case "Mat Block":
        if (b.turnNo !== f.entered) return fail();
        b.guards[f.side].mat = true;
        return;
      case "Crafty Shield":
        b.guards[f.side].crafty = true;
        return;
      case "Magic Coat":
        f.coat = true;
        return;
      case "Snatch":
        f.snatch = true;
        return;
      case "Follow Me":
      case "Rage Powder":
      case "Spotlight":
        x.redirect = n;
        return;
      case "Helping Hand":
        x.helped = true;
        return;
      case "After You":
      case "Quash": {
        const i = b.queue.findIndex((a) => a.who === x);
        if (i < 0) return fail();
        const [entry] = b.queue.splice(i, 1);
        if (n === "Quash") b.queue.push(entry);
        else b.queue.unshift(entry);
        return;
      }
      case "Ally Switch": {
        const from = party.indexOf(f),
          to = party.indexOf(x);
        [party[from], party[to]] = [x, f];
        return;
      }
      case "Roar":
      case "Whirlwind":
        if (has(x, "Suction Cups", "Guard Dog") || !switchIn(b, x, n, say)) return fail();
        return;
      case "Chilly Reception":
        setWeather(b, "Snow");
        break;
      case "Parting Shot":
        change(x, { atk: -1, spa: -1 });
        break;
      case "Teleport":
      case "Baton Pass":
        break;
      case "Healing Wish":
      case "Lunar Dance":
        if (!(f.side === "ally" ? b.reserve : b.bench).some((t) => t.hp)) return fail();
        f.hp = 0;
        break;
      case "Shed Tail":
      case "Substitute": {
        const cost = n === "Shed Tail" ? Math.ceil(f.maxHp / 2) : Math.max(1, Math.floor(f.maxHp / 4));
        if (
          f.hp <= cost ||
          f.substitute ||
          (n === "Shed Tail" && !(f.side === "ally" ? b.reserve : b.bench).some((t) => t.hp))
        )
          return fail();
        f.hp -= cost;
        f.substitute = Math.max(1, Math.floor(f.maxHp / 4));
        if (n === "Substitute") return;
        break;
      }
      case "Wish":
        (b.wishes ||= []).push({ line: party, slot: party.indexOf(f), amount: f.maxHp / 2, turn: b.turnNo + 1 });
        return;
      case "Destiny Bond":
        f.bond = true;
        return;
      case "Grudge":
        f.grudge = true;
        return;
      case "Yawn":
        if (!canHave(x, "sleep") || x.time.drowsy) return fail();
        x.time.drowsy = 2;
        return;
      case "Perish Song":
        for (const t of all(b)) if (!has(t, "Soundproof")) t.time.perish ||= 4;
        return;
      case "Nightmare":
        if (x.status !== "sleep") return fail();
        x.nightmare = true;
        return;
      case "Curse":
        if (!f.types.includes("Ghost")) return change(f, { atk: 1, def: 1, spe: -1 });
        f.hp = Math.max(0, f.hp - Math.floor(f.maxHp / 2));
        x.cursed = true;
        return;
      case "Attract":
        if (!f.gender || !x.gender || f.gender === x.gender || [f.gender, x.gender].includes("N") || has(x, "Oblivious"))
          return fail();
        x.attracted = f;
        return;
      case "Psycho Shift":
        if (!f.status || !status(b, x, f.status)) return fail();
        f.status = null;
        return;
      case "Purify":
        if (!x.status) return fail();
        x.status = null;
        heal(f, f.maxHp / 2);
        return;
      case "Strength Sap":
        heal(f, stat(x, "str"));
        return change(x, { atk: -1 });
      case "Focus Energy":
        f.focus = 2;
        return;
      case "Dragon Cheer":
        for (const t of friends(b, f)) t.focus = t.types.includes("Dragon") ? 2 : 1;
        return;
      case "Laser Focus":
        f.time.laser = 2;
        return;
      case "Magnet Rise":
        if (b.field.Gravity) return fail();
        f.time.float = 5;
        return;
      case "Telekinesis":
        if (b.field.Gravity) return fail();
        x.time.telekinesis = x.time.float = 3;
        return;
      case "Electrify":
        x.electrified = true;
        return;
      case "Powder":
        x.powder = true;
        return;
      case "Lock-On":
      case "Mind Reader":
        f.lock = x;
        f.time.lock = 2;
        return;
      case "Foresight":
      case "Odor Sleuth":
        x.identified = true;
        return;
      case "Miracle Eye":
        x.miracle = true;
        return;
      case "Disable":
      case "Encore":
        if (!x.last) return fail();
        if (n === "Disable") {
          x.disabled = x.last.name;
          x.time.disabled = 4;
        } else {
          x.encore = x.last.name;
          x.time.encore = 3;
        }
        return;
      case "Spite":
        if (!x.last) return fail();
        x.mp = Math.max(0, x.mp - 4);
        return;
      case "Heal Block":
        for (const t of foes) t.time.healBlock = 5;
        return;
      case "Taunt":
        if (has(x, "Oblivious")) return fail();
        x.time.taunt = 3;
        return;
      case "Torment":
        x.torment = true;
        return;
      case "Imprison":
        f.imprison = true;
        return;
      case "Guard Split":
      case "Power Split":
        for (const k of n === "Guard Split" ? ["def", "will"] : ["str", "int"]) f[k] = x[k] = Math.floor((f[k] + x[k]) / 2);
        return;
      case "Guard Swap":
      case "Power Swap":
      case "Heart Swap":
        return swap(
          f.boosts,
          x.boosts,
          n === "Guard Swap" ? ["def", "will"] : n === "Power Swap" ? ["str", "int"] : Object.keys(f.boosts),
        );
      case "Power Trick":
        [f.str, f.def] = [f.def, f.str];
        return;
      case "Speed Swap":
        return swap(f, x, ["spd"]);
      case "Psych Up":
        f.boosts = { ...x.boosts };
        return;
      case "Topsy-Turvy":
        for (const key in x.boosts) x.boosts[key] *= -1;
        return;
      case "Take Heart":
        f.status = null;
        return change(f, { spa: 1, spd: 1 });
      case "Stockpile":
        if (f.stockpile === 3) return fail();
        f.stockpile = (f.stockpile || 0) + 1;
        return change(f, { def: 1, spd: 1 });
      case "Acupressure": {
        const key = pick(
          b,
          Object.keys(x.boosts).filter((k) => x.boosts[k] < 6),
        );
        if (!key) return fail();
        return change(x, { [key === "spd" ? "spe" : key]: 2 });
      }
      case "Gear Up":
      case "Magnetic Flux":
        for (const t of party)
          if (t.hp && has(t, "Plus", "Minus")) change(t, n === "Gear Up" ? { atk: 1, spa: 1 } : { def: 1, spd: 1 });
        return;
      case "Flower Shield":
      case "Rototiller":
        for (const t of all(b))
          if (t.types.includes("Grass") && (n === "Flower Shield" || grounded(b, t)))
            change(t, n === "Flower Shield" ? { def: 1 } : { atk: 1, spa: 1 });
        return;
      case "Venom Drench":
        for (const t of foes) if (["poison", "toxic"].includes(t.status)) change(t, { atk: -1, spa: -1, spe: -1 });
        return;
      case "Gastro Acid":
        if (ABILITIES[x.trait]?.flags?.cantsuppress) return fail();
        x.suppressed = true;
        return;
      case "Skill Swap":
        if ([f, x].some((t) => ABILITIES[t.trait]?.flags?.failskillswap)) return fail();
        return swap(f, x, ["trait"]);
      case "Simple Beam":
        x.trait = "Simple";
        return;
      case "Worry Seed":
        x.trait = "Insomnia";
        if (x.status === "sleep") x.status = null;
        return;
      case "Entrainment":
        if (!f.trait) return fail();
        x.trait = f.trait;
        return;
      case "Role Play":
      case "Doodle":
        if (!x.trait) return fail();
        for (const t of n === "Doodle" ? party : [f]) t.trait = x.trait;
        return;
      case "Magic Powder":
      case "Soak":
        x.types = [n === "Soak" ? "Water" : "Psychic"];
        return;
      case "Forest's Curse":
      case "Trick-or-Treat":
        x.types = [...new Set([...x.types, n === "Forest's Curse" ? "Grass" : "Ghost"])];
        return;
      case "Reflect Type":
        f.types = [...x.types];
        return;
      case "Camouflage":
        f.types = [terrainType(b)];
        return;
      case "Conversion":
        f.types = [Object.values(f.abilities)[0].type];
        return;
      case "Conversion 2": {
        const t = pick(
          b,
          Object.keys(TYPE_CHART).filter((t) => x.last && effectiveness(x.last.type || x.last.element, [t]) < 1),
        );
        if (!t) return fail();
        f.types = [t];
        return;
      }
      case "Transform":
        return transform(f, x);
      case "Embargo":
        x.time.embargo = 5;
        return;
      case "Switcheroo":
      case "Trick":
        if ((!f.item && !x.item) || has(x, "Sticky Hold")) return fail();
        return swap(f, x, ["item"]);
      case "Bestow":
        if (!f.item || x.item) return fail();
        return swap(f, x, ["item"]);
      case "Corrosive Gas":
        for (const t of all(b)) if (t !== f && !has(t, "Sticky Hold")) t.item = "";
        return;
      case "Recycle":
        if (f.item || !f.consumed) return fail();
        f.item = f.consumed;
        f.consumed = "";
        return;
      case "Stuff Cheeks":
        if (!eat(f)) return fail();
        return change(f, { def: 2 });
      case "Teatime":
        for (const t of all(b)) eat(t);
        return;
      case "Mimic":
      case "Sketch":
        if (!x.last) return fail();
        delete f.abilities[n];
        f.abilities[x.last.name] = x.last;
        return;
      case "Mirror Move":
        return call(f, x.last, x);
      case "Copycat":
        return call(f, b.previous, foes[0]);
      case "Instruct":
        return call(x, x.last, foes[0]);
      case "Me First": {
        const a = b.queue.find((a) => a.who === x)?.c;
        const move = x.abilities[a?.ability];
        return call(f, move && damaging(move) ? move : null, x);
      }
      case "Nature Power":
        return call(
          f,
          pokemonAbility(
            {
              ElectricTerrain: "Thunderbolt",
              PsychicTerrain: "Psychic",
              GrassyTerrain: "Energy Ball",
              MistyTerrain: "Moonblast",
            }[b.terrain] || "Tri Attack",
            f.maxHp,
          ),
          foes[0],
        );
      case "Assist":
      case "Sleep Talk":
      case "Metronome": {
        if (n === "Sleep Talk" && f.status !== "sleep") return fail();
        const pool = n === "Assist" ? [...friends(b, f), ...(f.side === "ally" ? b.reserve : b.bench)] : [f];
        const moves =
          n === "Metronome"
            ? Object.keys(MOVES).filter((k) => MOVES[k].flags?.metronome)
            : pool.flatMap((t) => Object.keys(t.abilities));
        const key = pick(
          b,
          moves.filter((k) => k !== n && MOVES[k] && !MOVES[k].callsMove),
        );
        return call(f, key && pokemonAbility(key, f.maxHp), foes[0]);
      }
      default:
        throw new Error("Missing Ultimax effect: " + n);
    }
    if (!switchIn(b, f, n, say) && !["Parting Shot", "Chilly Reception"].includes(n)) fail();
  }
  return {
    refresh,
    release,
    all,
    team,
    friends,
    enemies,
    has,
    entry,
    switchIn,
    trapped,
    speed,
    priority,
    intercept,
    accuracy,
    damage,
    hit,
    end,
    blocked,
    cost,
    before,
    utility,
    use,
    grounded,
    activeWeather,
    heal,
  };
};
