// Fishing levels (this game's own, in place of FireRed's Old, Good and Super
// Rods): there's one Fishing Rod, and your fishing level decides what bites.
//
// Local story progression sets the rod unlocks. Balance the resulting species
// probabilities after combining repeated slots and version alternatives.
// The source slot still determines the level range, reeling difficulty and XP.
//
//   const mon = Fishing.encounter("Route12", Fishing.level(xp));   // -> { species, level, slot, rod, xp } or null
//   Fishing.level(xp), Fishing.toNext(xp), Fishing.progress(xp)
(function () {
  const RODS = ["old-rod", "good-rod", "super-rod"];
  const XP = { "old-rod": 10, "good-rod": 15, "super-rod": 20 };
  // [from level, percent for the Old, Good and Super Rods' slots]
  const TIERS = [[1, [100, 0, 0]], [10, [60, 40, 0]], [25, [30, 40, 30]], [50, [15, 35, 50]], [75, [5, 25, 70]]];
  // The Super Rod's five slots (FireRed's 40, 40, 15, 4, 1), by level.
  const SUPER_WEIGHTS = [[1, [40, 40, 15, 4, 1]], [50, [35, 35, 20, 7, 3]], [75, [30, 30, 25, 10, 5]]];
  const at = (table, lv) => table.filter(([from]) => (lv || 1) >= from).pop()[1];

  // Areas follow the order of travel within each campaign, not route numbers
  // across games. Unlisted areas use the middle of the campaign (10 / 25).
  const stages = [
    { good: 4, super: 10, floor: .05, maps: `
      PalletTown ViridianCity Route22 Route4 CeruleanCity Route24 Route25
      NewBarkTown CherrygroveCity Route30 Route31 VioletCity Route32 RuinsOfAlph DarkCave_Route31Side
      PetalburgCity Route102 Route103 Route104 Route106 DewfordTown
      TwinleafTown LakeVerity Route203 Route204 Route218 Route219 RavagedPath ValleyWindworks Route205FloaromaSide
      BW1Route1 BW1Route3 BW1StriatonCity BW1WellspringCave
      UnovaAspertiaCity UnovaRoute19 UnovaRoute20 UnovaFloccesyRanch UnovaRanchBack UnovaVirbankCity UnovaVirbankComplex
      KalosAmbretteTown KalosRoute8Coast KalosCyllageCity` },
    { good: 7, super: 17, floor: .04, maps: `
      Route6 VermilionCity SSAnne_Exterior Route11 Route10
      UnionCave_1F SlowpokeWell_B1F IlexForest Route34 Route35 EcruteakCity
      SlateportCity Route107 Route108 Route109 Route110 Route111 Route114 Route115 Route117 MeteorFalls_1F_1R
      Route205EternaSide EternaCity Route208 Route209 PlatinumGateB1F
      BW1PinwheelInner BW1Route4 BW1LostlornForest UnovaCasteliaSewers UnovaCasteliaSewers2
      UnovaCasteliaSewers3 UnovaCasteliaSewers4 UnovaCasteliaSewers5 UnovaRoute4 UnovaRoute4Ruins UnovaLostlornForest
      KalosRoute12 KalosAzureBay` },
    { good: 10, super: 25, floor: .03, maps: '' },
    { good: 15, super: 35, floor: .02, maps: `
      Route19 Route20 Route21_North Route21_South SeafoamIslands_B3F SeafoamIslands_B4F CinnabarIsland
      Route23 OneIsland OneIsland_KindleRoad OneIsland_TreasureBeach TwoIsland_CapeBrink ThreeIsland_BondBridge ThreeIsland_BerryForest
      Route44 Route45 Route26 Route27 TohjoFalls BlackthornCity DarkCave_Route45Side DragonsDen WhirlIslands_B2F MtMortar_2F
      Route124 Route125 Route126 Route127 Route128 Route129 Route130 Route131 Route132 Route133 Route134
      MossdeepCity PacifidlogTown SootopolisCity EverGrandeCity HoennVictoryRoad_B2F MeteorFalls_1F_2R MeteorFalls_B1F_1R
      MeteorFalls_B1F_2R SeafloorCavern_Entrance SeafloorCavern_Room6 SeafloorCavern_Room7 ShoalCave_LowTideEntranceRoom ShoalCave_LowTideInnerRoom
      LakeAcuity LakeValor Route222 Route223 SunyshoreCity PokemonLeague VictoryRoad_3 PlatinumVictoryRoad_B1F MtCoronet_4 PlatinumCoronet_NorthPass
      BW1IcirrusCity BW1MoorOfIcirrus UnovaHumilauCity UnovaRoute22 UnovaRoute21 UnovaRoute23 UnovaSeasideCave
      UnovaGiantChasmCrater UnovaGiantChasmOuterCave UnovaVictoryRoadDepths UnovaVictoryRoadCliffs UnovaVictoryRoad21 UnovaVictoryRoad24 UnovaVictoryRoad25
      KalosRoute18 KalosRoute19 KalosPokemonVillage KalosRoute21 KalosVictoryCave1 KalosVictoryFalls KalosVictoryCave3 KalosRoute22Lower` },
    { good: 20, super: 45, floor: .01, maps: `
      FourIsland FourIsland_IcefallCave_Entrance FourIsland_IcefallCave_Back FiveIsland FiveIsland_Meadow FiveIsland_MemorialPillar
      FiveIsland_WaterLabyrinth FiveIsland_ResortGorgeous SixIsland_WaterPath SixIsland_RuinValley SixIsland_GreenPath SixIsland_OutcastIsland
      SevenIsland_TrainerTower SevenIsland_TanobyRuins CeruleanCave_1F CeruleanCave_B1F Route28 MtSilver MtSilverCave_1F
      MtSilverCave_UpperMountainside MtSilverCave_MoltresChamber MtSilverCave_2F MtSilverCave_3F
      ResortArea Route224 Route224_2 Route225 Route225More Route226 Route227 Route228 Route228_2 Route229 Route230
      SendoffSpring VictoryRoadADDFOG PlatinumExpMarley BW1VillageBridge BW1AbundantShrine
      UnovaAbundantShrine UnovaPinwheelForest UnovaRoute3 UnovaWellspringCave UnovaWellspringDepths UnovaStriatonCity
      UnovaRoute1 UnovaRoute17 UnovaRoute18 UnovaP2Island UnovaClayTunnelDepths UnovaIcirrusCity UnovaMoorOfIcirrus
      UnovaRoute8 UnovaDragonspiral2 UnovaNaturePreserve UnovaClayTunnelDeepest` }
  ];
  const areas = new Map();
  for (const stage of stages) for (const name of stage.maps.trim().split(/\s+/)) if (name) areas.set(name, stage);
  const progression = name => areas.get(name) || stages[2];
  function tiers(lv, name) {
    const stage = progression(name);
    return lv < stage.good ? TIERS[0][1] : lv < stage.super ? TIERS[1][1] : at(TIERS, Math.max(25, lv));
  }
  function pickRod(lv, rng = Math.random, name) {
    const w = tiers(lv, name), roll = rng() * 100;
    return RODS[roll < w[0] ? 0 : roll < w[0] + w[1] ? 1 : 2];
  }

  // A distribution over original slots. Rebuild on each cast since versions,
  // seasons and the player's position can change a map's tables.
  function pool(name, lv) {
    const t = window.WORLD_MAPS[name]?.fishing;
    if (!t) return [];
    const stage = progression(name), weights = tiers(lv, name);
    const rows = [], totals = new Map();
    function add(rod, slots, share) {
      const sum = slots.reduce((n, s) => n + s.weight, 0);
      for (const {slot, entry, weight} of slots) {
        const kinds = entry.alt ? [entry.species, entry.alt] : [entry.species];
        const chance = share * weight / sum / kinds.length;
        for (const species of kinds) {
          rows.push({species, rod, slot, chance, ...World.slotLevels(entry, species)});
          totals.set(species, (totals.get(species) || 0) + chance);
        }
      }
    }
    const superTable = t.rods?.["super-rod"];
    const standard = !t.rods || (superTable?.slots.length === 5 && !superTable.weights && !superTable.slots[0].chance);
    const rods = RODS.map(rod => World.fishingSlots(t, rod,
      rod === "super-rod" && standard ? at(SUPER_WEIGHTS, lv) : null));
    // Unova has a single rod. Ordinary water always works, and the local
    // Super Rod threshold adds the rippling-water species in the area Dex.
    if (!rods[0].length && !rods[1].length) {
      const ripple = lv >= stage.super && t.rippling?.slots.length ? weights[2] : 0;
      add(RODS[2], rods[2], 100 - ripple);
      if (ripple) add(RODS[2], World.fishingSlots({rods:{[RODS[2]]:t.rippling}}, RODS[2]), ripple);
    } else {
      for (let i = 0; i < weights.length; i++) {
        let k = i;
        while (k > 0 && !rods[k].length) k--;
        if (weights[i]) add(RODS[k], rods[k], weights[i]);
      }
    }
    // Blend toward equal species odds, preserving each species' relative
    // slot weights. Reserve a share for extras such as Route 24's Squirtle.
    const remaining = 100 - (t.extra || []).reduce((n, e) => n + e.percent, 0);
    const growth = Math.min(1, Math.max(0, (lv - stage.super) * 2 / stage.super));
    const floor = stage.floor * (1 + 1.4 * growth);
    const mix = Math.min(.9, floor * totals.size * 100 / remaining);
    const sum = [...totals.values()].reduce((a, b) => a + b, 0);
    for (const row of rows) {
      row.chance *= remaining * ((1 - mix) / sum + mix / totals.size / totals.get(row.species));
    }
    return rows;
  }

  function encounter(name, lv, rng = Math.random) {
    const t = window.WORLD_MAPS[name]?.fishing;
    if (!t) return null;
    let roll = rng() * 100;
    function bite(s, rod, slot) {
      return { species: s.species, level: s.min + Math.floor(rng() * (s.max - s.min + 1)), slot, rod, xp: XP[rod] };
    }
    for (const e of t.extra || []) {
      if (roll < e.percent) return bite(e, pickRod(lv, rng, name), 0);
      roll -= e.percent;
    }
    const rows = pool(name, lv);
    for (const row of rows) {
      roll -= row.chance;
      if (roll < 0 || row === rows[rows.length - 1]) return bite(row, row.rod, row.slot);
    }
    return null;
  }

  // Fishing level, 1 to 100, from fishing XP: going from level L to L + 1
  // takes 20 x (1 + floor(L / 20)) XP (20 each up to level 20, then 40, 60,
  // 80 and 100; 5,980 in all for level 100). LEVELS[L - 1] is level L's XP.
  const MAX_LEVEL = 100;
  const LEVELS = [0];
  for (let L = 1; L < MAX_LEVEL; L++) LEVELS.push(LEVELS[L - 1] + 20 * (1 + Math.floor(L / 20)));
  const level = (xp) => LEVELS.filter((n) => (xp | 0) >= n).length;
  const toNext = (xp) => (level(xp) >= MAX_LEVEL ? null : LEVELS[level(xp)] - (xp | 0));
  function progress(xp) {
    const lv = level(xp);
    if (lv >= MAX_LEVEL) return { level: lv, into: 0, need: 0 };
    return { level: lv, into: (xp | 0) - LEVELS[lv - 1], need: LEVELS[lv] - LEVELS[lv - 1] };
  }
  window.Fishing = { RODS, XP, TIERS, SUPER_WEIGHTS, pickRod, encounter, MAX_LEVEL, LEVELS, level, toNext, progress,
    pool, progression, tiers, superWeights: (lv) => at(SUPER_WEIGHTS, lv) };
})();
