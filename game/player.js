// The player's save data: party, PC boxes, bag, money, Pokédex, badges, flags
// Depends on: window.DEX, window.MOVES, window.ITEMS, window.Party
//
//   const player = Player.create("Red");
//   Player.receive(player, record);          // party if there's room, else the PC
//   const text = Player.serialize(player);   // JSON string for saving
//   const { player, warnings } = Player.load(JSON.parse(text));
//
// Everything in here is plain JSON so it saves as-is. Load() fills in fields
// added by later versions and drops anything it can't make sense of, so an old
// or hand-edited save still loads.

(function () {
  "use strict";

  // 2: TMs and HMs renumbered (Flash and Rock Smash became HMs; see game/bag.js).
  // 3: FireRed's PC: boxes of 30 fixed slots (null where empty), with names
  //    and wallpapers.
  const VERSION = 3;
  const PARTY_SIZE = 6;
  const BOX_COUNT = 30;
  const BOX_SIZE = 30;
  const STARTING_MONEY = 3000;
  // The Exp. Share (Gen 6, party-wide) is a key item you start with, switched on,
  // and so are the Explorer Kit (for digging in cave walls) and the Fishing Rod.
  // No Poké Balls: as in FireRed, the first ones come from Prof. Oak with the Pokédex.
  const STARTING_BAG = { "exp-share": 1, "explorer-kit": 1, "berry-pouch": 1, "fishing-rod": 1 };
  const MAX_MONEY = 999999999;
  const MAX_REALM_BALANCE = 9999999;
  const MAX_ITEM_COUNT = 999;
  // The item storage in your PC starts with a Potion, as in FireRed.
  const STARTING_PC_ITEMS = { "potion": 1 };
  // Where a new game starts (in Pallet Town, outside Red's house) and where old
  // saves from before the overworld appear (the same spot).
  const NEW_GAME_LOCATION = { map: "PalletTown", x: 6, y: 8, facing: "down" };
  const OLD_SAVE_LOCATION = { map: "PalletTown", x: 6, y: 8, facing: "down" };
  // Vermilion's Seagallop dock (game/sevii.js's VERMILION_CITY port).
  const VERMILION_DOCK = { map: "VermilionCity", x: 23, y: 32, facing: "down" };
  const HOME = { map: "PalletTown_PlayersHouse_1F", x: 8, y: 5, facing: "up" };
  // Where you come back after blacking out: in front of each Pokémon Center's counter.
  const CENTERS = {
    ViridianCity_PokemonCenter_1F: { map: "ViridianCity_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    PewterCity_PokemonCenter_1F: { map: "PewterCity_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    Route4_PokemonCenter_1F: { map: "Route4_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    CeruleanCity_PokemonCenter_1F: { map: "CeruleanCity_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    VermilionCity_PokemonCenter_1F: { map: "VermilionCity_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    Route10_PokemonCenter_1F: { map: "Route10_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    LavenderTown_PokemonCenter_1F: { map: "LavenderTown_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    CeladonCity_PokemonCenter_1F: { map: "CeladonCity_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    SaffronCity_PokemonCenter_1F: { map: "SaffronCity_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    FuchsiaCity_PokemonCenter_1F: { map: "FuchsiaCity_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    CinnabarIsland_PokemonCenter_1F: { map: "CinnabarIsland_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    // (The Indigo Plateau's is bigger: its nurse stands at 13,10.)
    IndigoPlateau_PokemonCenter_1F: { map: "IndigoPlateau_PokemonCenter_1F", x: 13, y: 12, facing: "up" },
    // The Sevii Islands' (One Island's Pokémon Net Center has its nurse at 5,2).
    OneIsland_PokemonCenter_1F: { map: "OneIsland_PokemonCenter_1F", x: 5, y: 4, facing: "up" },
    TwoIsland_PokemonCenter_1F: { map: "TwoIsland_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    ThreeIsland_PokemonCenter_1F: { map: "ThreeIsland_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    FourIsland_PokemonCenter_1F: { map: "FourIsland_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    FiveIsland_PokemonCenter_1F: { map: "FiveIsland_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    SixIsland_PokemonCenter_1F: { map: "SixIsland_PokemonCenter_1F", x: 7, y: 4, facing: "up" },
    SevenIsland_PokemonCenter_1F: { map: "SevenIsland_PokemonCenter_1F", x: 7, y: 4, facing: "up" }
  };

  // Prize money per trainer class: base x the level of the trainer's last Pokémon.
  const PRIZE_BASE = {
    "Youngster": 16, "Lass": 16, "Bug Catcher": 16, "Picnicker": 16, "Camper": 16, "Swimmer": 16,
    "Psychic": 32, "Sailor": 32, "Fisherman": 40, "Hiker": 40, "PokéManiac": 48, "Engineer": 48,
    "Super Nerd": 24, "Team Rocket": 32, "Channeler": 32, "Biker": 20, "Swimmer♂": 4, "Twins": 12, "Gamer": 72, "Ace Trainer": 60, "Gentleman": 72, "Leader": 100,
    "Beauty": 72, "Cooltrainer": 36, "Boss": 100, "Black Belt": 24, "Juggler": 40, "Scientist": 48,
    "Bird Keeper": 24, "Rocker": 24, "Tamer": 40, "Young Couple": 28, "Crush Kin": 24, "Cue Ball": 24,
    "Swimmer♀": 4, "Sis And Bro": 4, "Burglar": 88,
    "Cool Couple": 24, "Elite Four": 100, "Champion": 100,
    "Crush Girl": 24, "Tuber": 4, "Pokémon Ranger": 36, "Aroma Lady": 28,
    "Pokémon Breeder": 28, "Ruin Maniac": 48, "Lady": 200, "Painter": 16
  };
  // Money lost on blacking out: highest party level x this, by badge count (Gen 6).
  const BLACKOUT_BASE = [8, 16, 24, 36, 48, 64, 80, 100, 120];

  // The player character: the custom one (sprites recoloured to match
  // assets/sprites/trainers/back/player_character.png). Red and Leaf aren't
  // playable: they're rivals in this game. A look lists its battle back sprite
  // and trainer-card picture (assets/sprites/trainers/), Oak's-speech portrait
  // (assets/intro/), and overworld sprites (assets/world/sprites/player_<look>*.png);
  // `girl` would pick FireRed's lines for girls (Mom, the Magikarp salesman).
  const LOOKS = {
    custom: { label: "Custom", back: "player_character", front: "player_character", speech: "oak-speech-player-character" },
    // Wes, who you are in Orre (game/orre.js): not chosen at the start.
    wes: { label: "Wes", back: "wes", front: "wes", speech: "oak-speech-player-character" }
  };
  const PLAYER_LOOK = "custom";
  // Saves from when you could play as Red or Leaf become the custom character.
  const lookOf = (look) => (LOOKS[look] ? look : PLAYER_LOOK);
  // Your rival's name, no longer chosen in Oak's speech.
  const RIVAL_NAME = "Gary";

  const emptyBox = () => new Array(BOX_SIZE).fill(null);
  const boxCount = (box) => box.filter(Boolean).length;
  const firstEmpty = (box) => box.findIndex((r) => !r);
  // Every Pokémon in the PC.
  const boxed = (player) => [].concat(...player.boxes).filter(Boolean);

  function create(name, look) {
    return {
      version: VERSION,
      race: "human",
      name: String(name || "Red").slice(0, 12),
      look: lookOf(look),
      rival: RIVAL_NAME,
      location: Object.assign({}, NEW_GAME_LOCATION),
      money: STARTING_MONEY,
      realms: {area:"pokemon",rescue:window.Rescue?.load(),x:7,y:5,dp:0,yen:0,kingdomCoins:0,shinyObjects:0,trunk:{}},
      party: [],
      boxes: Array.from({ length: BOX_COUNT }, emptyBox),
      boxNames: Array.from({ length: BOX_COUNT }, (_, i) => "BOX" + (i + 1)),
      // (FireRed's: FOREST, CITY, DESERT, SAVANNA, round again.)
      boxWallpapers: Array.from({ length: BOX_COUNT }, (_, i) => i % 4),
      bag: Object.assign({}, STARTING_BAG),
      pcItems: Object.assign({}, STARTING_PC_ITEMS),
      pokedex: { seen: [], caught: [] },
      badges: [],
      flags: {},
      johtoMaps: "hns",   // (Johto's maps are Heart & Soul's: see load)
      repelSteps: 0,
      lureSteps: 0,
      playTimeMs: 0,
      clockSteps: CLOCK_START,
      createdAt: Date.now(),
      trainerId: Math.floor(Math.random() * 65536),   // the ID No. on your Pokémon's summaries
      savedAt: null
    };
  }

  // ---------- Pokémon ----------

  function markSeen(player, species) {
    if (window.DEX[species] && !player.pokedex.seen.includes(species)) player.pokedex.seen.push(species);
  }
  function markCaught(player, species) {
    markSeen(player, species);
    if (window.DEX[species] && !player.pokedex.caught.includes(species)) player.pokedex.caught.push(species);
    if (window.SinnohGadgets) SinnohGadgets.caught(player,species);
  }
  const hasCaught = (player, species) => player.pokedex.caught.includes(species);
  // The Pokédex is the National Pokédex from the moment Oak hands it over
  // (FireRed's IsNationalPokedexEnabled: here, FLAG_SYS_POKEDEX_GET).
  const nationalDex = (player) => !!(player && player.flags && player.flags.pokedex);
  // FireRed's GetKantoPokedexCount / GetNationalPokedexCount: kinds seen or
  // caught, Kanto's 151 (National Dex numbers 1-151) or all of them.
  const KANTO_DEX_COUNT = 151;
  // Form IDs are sprite/data keys. Use the same canonical name as the
  // party screen, including default forms such as Deoxys-Normal.
  let nationalNumbers;
  function dexNumber(species) {
    const id = window.DEX?.[species]?.id || 0;
    if (id < 10000) return id;
    nationalNumbers ||= new Map(Object.entries(DEX).filter(([, d]) => d.id < 10000)
      .map(([name, d]) => [Party.speciesName(name), d.id]));
    return nationalNumbers.get(Party.speciesName(species)) || id;
  }
  // Prof. Oak's rating (src/prof_pc.c, GetProfOaksRatingMessageByCount): by
  // Kanto kinds caught, in tens; 150 is complete without Mew. -> { text: the
  // PokedexRating_Text_ label, complete }.
  function dexRating(player) {
    const n = dexCount(player, "caught", true), mew = player.pokedex.caught.some((s) => dexNumber(s) === 151);
    if (n < 150) return { text: "LessThan" + (Math.floor(n / 10) + 1) * 10, complete: false };
    if (n === 150 && mew) return { text: "LessThan150", complete: false };
    return { text: "Complete", complete: true };
  }
  // FireRed's HasAllMons: the National Pokédex complete, its 386 but Mew,
  // Lugia, Ho-Oh, Celebi, Jirachi and Deoxys (the event Pokémon).
  const NATIONAL_DEX_COUNT = 386, NOT_NEEDED = [151, 249, 250, 251, 385, 386];
  function hasAllMons(player) {
    const caught = new Set(player.pokedex.caught.map(dexNumber));
    for (let n = 1; n <= NATIONAL_DEX_COUNT; n++) if (!NOT_NEEDED.includes(n) && !caught.has(n)) return false;
    return true;
  }
  // (Each number counts once: a form, like Deoxys-Attack, isn't one of its own.)
  function dexCount(player, which, kanto) {
    const ids = new Set(player.pokedex[which === "seen" ? "seen" : "caught"].map(dexNumber));
    return [...ids].filter((n) => n >= 1 && n <= (kanto ? KANTO_DEX_COUNT : 9999)).length;
  }

  // Adds a Pokémon to the party, or the first PC box with room.
  // Returns "party", "box N" (1-based) or null if everything is full.
  // (A new Pokémon is yours, met here at its level: its summary says so.)
  function receive(player, record) {
    markCaught(player, record.species);
    if (!record.ot) record.ot = { name: player.name, id: player.trainerId };
    if (!record.met) record.met = { level: record.level, map: player.location ? player.location.map : null };
    if (player.party.length < PARTY_SIZE) {
      player.party.push(record);
      window.UnovaServices?.caught(player,record);window.UnovaFunfest?.caught(player,record);
      return "party";
    }
    const i = player.boxes.findIndex((box) => firstEmpty(box) >= 0);
    if (i < 0) return null;
    player.boxes[i][firstEmpty(player.boxes[i])] = window.Party.heal(record);
    window.UnovaServices?.caught(player,record);window.UnovaFunfest?.caught(player,record);
    return "box " + (i + 1);
  }

  const healthy = (party) => party.filter((r) => r.hp > 0).length;

  // PC: party -> box (its first empty slot, or `slot`). Refuses to leave the
  // party without a healthy Pokémon.
  function deposit(player, partyIndex, boxIndex, slot) {
    const record = player.party[partyIndex];
    if (!record) return "There's no Pokémon there.";
    if (player.party.length <= 1) return "That's your last Pokémon!";
    if (record.hp > 0 && healthy(player.party) <= 1) return "You'd have no Pokémon left that can battle!";
    const box = player.boxes[boxIndex];
    const at = slot != null ? slot : firstEmpty(box);
    if (at < 0 || box[at]) return "That box is full.";
    player.party.splice(partyIndex, 1);
    box[at] = window.Party.heal(record);
    return null;
  }

  // PC: box -> party.
  function withdraw(player, boxIndex, slot) {
    const box = player.boxes[boxIndex];
    if (!box || !box[slot]) return "There's no Pokémon there.";
    if (player.party.length >= PARTY_SIZE) return "Your party is full.";
    player.party.push(box[slot]);
    box[slot] = null;
    return null;
  }

  // PC: a party Pokémon and a box Pokémon trade places. Refuses to leave the
  // party without a healthy Pokémon.
  function swapWithBox(player, partyIndex, boxIndex, slot) {
    const box = player.boxes[boxIndex];
    const out = player.party[partyIndex], into = box && box[slot];
    if (!out || !into) return "There's no Pokémon there.";
    const after = player.party.map((r, i) => (i === partyIndex ? into : r));
    if (!healthy(after)) return "You'd have no Pokémon left that can battle!";
    player.party[partyIndex] = into;
    box[slot] = window.Party.heal(out);
    return null;
  }

  // Pokémon in the PC are fully healed (as from Gen 4 on): each as it goes in.
  // (healBoxes catches any left hurt, e.g. from a save before this.)
  function healBoxes(player) {
    for (const box of player.boxes) for (const r of box) if (r) window.Party.heal(r);
  }

  function release(player, boxIndex, slot) {
    const box = player.boxes[boxIndex];
    if (!box || !box[slot] || box[slot].fusionPartner) return null;
    const r = box[slot];
    box[slot] = null;
    return r;
  }

  // ---------- Bag and money ----------

  const itemCount = (player, item) => player.bag[item] || 0;

  // Field scripts can award items deep inside regional helpers. Track only
  // successful additions during an interaction, never in the saved record.
  const pendingReceipts = new WeakMap();
  function beginReceipts(player) { pendingReceipts.set(player, new Map()); }
  function takeReceipts(player, finish = false) {
    const pending = pendingReceipts.get(player);
    if (!pending) return [];
    const result = [];
    for (const [id, { bag, before }] of pending) {
      const count = itemCount(player, id) - before;
      if (bag === player.bag && count > 0) result.push([id, count]);
    }
    pending.clear();
    if (finish) pendingReceipts.delete(player);
    return result;
  }
  const legacyRods = new Set(["old-rod", "good-rod", "super-rod"]);
  // Transfers and screens with their own receipt use storeItem directly.
  function storeItem(player, item, n = 1) {
    if (legacyRods.has(item)) item = "fishing-rod";
    const before = itemCount(player, item);
    player.bag[item] = Math.min(item === "fishing-rod" ? 1 : MAX_ITEM_COUNT, before + (n ?? 1));
    return player.bag[item] - before;
  }
  function addItem(player, item, n) {
    if (legacyRods.has(item)) item = "fishing-rod";
    const before = itemCount(player, item);
    const added = storeItem(player, item, n);
    const pending = pendingReceipts.get(player);
    if (pending && added > 0 && !pending.has(item))
      pending.set(item, { bag: player.bag, before });
  }

  // A scripted gift or pickup must fit in full before its source is consumed.
  function canReceiveItem(player, item, n = 1) {
    return Number.isInteger(n) && n > 0 && itemCount(player, item) + n <= MAX_ITEM_COUNT;
  }
  function receiveItem(player, item, n = 1) {
    if (!canReceiveItem(player, item, n)) return false;
    addItem(player, item, n);
    return true;
  }

  function removeItem(player, item, n) {
    n = n == null ? 1 : n;
    if (itemCount(player, item) < n) return false;
    player.bag[item] -= n;
    if (player.bag[item] <= 0) delete player.bag[item];
    return true;
  }

  // PC item storage: moves items between the bag and the PC.
  function depositItem(player, item, n) {
    if (!removeItem(player, item, n)) return false;
    player.pcItems[item] = Math.min(MAX_ITEM_COUNT, (player.pcItems[item] || 0) + n);
    return true;
  }

  function withdrawItem(player, item, n) {
    if ((player.pcItems[item] || 0) < n) return false;
    player.pcItems[item] -= n;
    if (player.pcItems[item] <= 0) delete player.pcItems[item];
    storeItem(player, item, n);
    return true;
  }

  function addMoney(player, amount) {
    player.money = Math.max(0, Math.min(MAX_MONEY, player.money + Math.floor(amount)));
  }

  // (`cls`: the trainer class, when the name has more than one word: "Eli & Anne".)
  function prizeMoney(trainerName, team, cls) {
    cls = cls || String(trainerName).split(" ").slice(0, -1).join(" ");
    const last = team[team.length - 1];
    return (PRIZE_BASE[cls] || 16) * (last ? last.level : 1);
  }

  function blackoutLoss(player) {
    const highest = Math.max(1, ...player.party.map((r) => r.level));
    const base = BLACKOUT_BASE[Math.min(player.badges.length, BLACKOUT_BASE.length - 1)];
    return Math.min(player.money, highest * base);
  }

  // ---------- Saving ----------

  function serialize(player) {
    return JSON.stringify(player);
  }

  // A party record from a save: fix what can be fixed, or null if unusable.
  function cleanRecord(raw, warnings) {
    if (!raw || !window.DEX[raw.species]) {
      warnings.push("Dropped an unknown Pokémon (" + (raw && raw.species) + ").");
      return null;
    }
    const fresh = window.Party.create(raw.species, Math.max(1, Math.min(100, raw.level | 0 || 1)));
    const r = Object.assign(fresh, raw);
    if (raw.shiny) r.shiny = true; else delete r.shiny;   // (not the fresh record's roll)
    r.level = Math.max(1, Math.min(100, r.level | 0 || 1));
    r.exp = Math.max(+r.exp || 0, window.Experience.expForLevel(window.Experience.growthRate(r.species), r.level));
    r.moves = (Array.isArray(raw.moves) ? raw.moves : [])
      .filter((m) => m && window.MOVES[m.name])
      .slice(0, 4)
      .map((m) => {
        const slot = { name: m.name, pp: 0 };
        const ups = Math.max(0, Math.min(3, m.ppUps | 0));
        if (ups) slot.ppUps = ups;
        slot.pp = Math.max(0, Math.min(window.Party.maxPp(slot), m.pp | 0));
        return slot;
      });
    if (!r.moves.length) r.moves = fresh.moves.length ? fresh.moves : [{ name: "Tackle", pp: 35 }];
    r.evs = Object.assign({}, raw.evs);
    r.ivs = Object.assign({}, fresh.ivs, raw.ivs);
    r.hp = Math.max(0, Math.min(window.Party.maxHp(r), r.hp | 0));
    if (r.item && !window.ITEMS[r.item]) r.item = "";
    window.Party.syncMask(r);
    // Saves from before mints replaced the nature kept it separately.
    if (r.mint) {
      if (window.NATURES[r.mint]) r.nature = r.mint;
      delete r.mint;
    }
    if (!window.NATURES[r.nature]) r.nature = fresh.nature;
    return r;
  }

  // Item ids that changed since a save's version: old id -> new id.
  function renamedItems(version) {
    // (The three rods are one Fishing Rod now: game/fishing.js.)
    const out = { "tm94-oras": "tm99", "old-rod": "fishing-rod", "good-rod": "fishing-rod", "super-rod": "fishing-rod" };
    if ((version || 1) < 2) {
      // Version 1 had X and Y's TM01-TM100, TM101 Secret Power, HM05 Waterfall and HM07 Dive.
      for (let n = 71; n <= 101; n++) if (n !== 94) out["tm" + n] = "tm" + String(n - (n > 94 ? 2 : 1)).padStart(2, "0");
      Object.assign(out, { tm70: "hm05", tm94: "hm08", hm05: "hm07", hm07: "hm09" });
    }
    return out;
  }

  // Turns parsed save data into a player, upgrading older versions.
  // Returns { player, warnings }; throws if it isn't a save at all.
  function load(data) {
    if (!data || typeof data !== "object" || !Array.isArray(data.party)) throw new Error("This isn't a Pokémon save.");
    if (data.version > VERSION) throw new Error("This save is from a newer version of the game.");
    const warnings = [];
    const player = create(data.name);
    if (typeof data.race==="string" && Object.hasOwn(window.REALM_RACES||{},data.race)) player.race=data.race;
    // Older saves keep their original trainer artwork until Change Look is used.
    if (player.race!=="human" || ["male","female"].includes(data.body) || data.appearance?.body)
      player.body=data.body==="female" || /_f$/.test(data.appearance?.body) ? "female" : "male";
    player.money = Math.max(0, Math.min(MAX_MONEY, data.money | 0));
    if (window.Realms) player.realms = Realms.load(data.realms || data.flags?.yugioh,
      data.flags?.bagRealm==="yugioh" ? data.bag : data.flags?.realmBags?.yugioh);
    player.party = data.party.map((r) => cleanRecord(r, warnings)).filter(Boolean).slice(0, PARTY_SIZE);
    // (Saves before version 3 had 8 boxes, packed from the start.)
    player.boxes = player.boxes.map((_, i) => {
      const box = emptyBox();
      ((data.boxes && data.boxes[i]) || []).slice(0, BOX_SIZE).forEach((r, j) => { if (r) box[j] = cleanRecord(r, warnings); });
      return box;
    });
    player.boxNames = player.boxNames.map((n, i) => (data.boxNames && data.boxNames[i] != null ? String(data.boxNames[i]).slice(0, 8) : n));
    player.boxWallpapers = player.boxWallpapers.map((w, i) => {
      const v = data.boxWallpapers && data.boxWallpapers[i];
      return Number.isInteger(v) && v >= 0 && v < 16 ? v : w;
    });
    player.bag = {};
    const RENAMED = renamedItems(data.version);
    for (const r of player.party.concat(boxed(player))) if (r.item) {
      r.item = RENAMED[r.item] || r.item;
      if (r.item === "fishing-rod") r.item = null;
    }
    // (A save made in one of the other realms the game once had: its bag was that realm's, your own put away in
    // flags.realmBags.pokemon; your own back.)
    const f0 = data.flags || {}, bag = f0.bagRealm && f0.realmBags ? f0.realmBags.pokemon || {} : data.bag;
    for (let [item, n] of Object.entries(bag || {})) {
      item = RENAMED[item] || item;
      if (window.ITEMS[item] && n > 0) player.bag[item] = Math.min(MAX_ITEM_COUNT, n | 0);
    }
    // Everyone has the Explorer Kit, the Berry Pouch and the Fishing Rod, saves from before
    // them too (not Wes, in Orre: game/orre.js has your own Bag put away).
    const asWes = !!(data.flags && data.flags.orreStash);
    if (!asWes) player.bag["explorer-kit"] = player.bag["berry-pouch"] = player.bag["fishing-rod"] = 1;
    // Saves from before PC item storage get its starting Potion.
    player.pcItems = {};
    for (let [item, n] of Object.entries(data.pcItems || STARTING_PC_ITEMS)) {
      item = RENAMED[item] || item;
      if (item !== "fishing-rod" && window.ITEMS[item] && n > 0) player.pcItems[item] = Math.min(MAX_ITEM_COUNT, n | 0);
    }
    const dex = data.pokedex || {};
    for (const s of dex.seen || []) markSeen(player, s);
    for (const s of dex.caught || []) markCaught(player, s);
    player.badges = Array.isArray(data.badges) ? data.badges.slice() : [];
    player.flags = Object.assign({}, data.flags);
    // Saved DexNav group 2 was the old Hidden row. Its species now use Land.
    if (player.flags.dexNavRegistered?.group === 2) {
      player.flags.dexNavRegistered = {...player.flags.dexNavRegistered, group:1};
    }
    // (Your hair, skin and eye colors from Oak's speech, game/character-style.js: only the known keys kept.)
    if (data.appearance && typeof data.appearance === "object") {
      const S = window.CharacterStyle, pick = (table, k) => (typeof k === "string" && (!S || Object.hasOwn(table,k)) ? k : "original");
      player.appearance = { hair: pick(S ? S.HAIR : {}, data.appearance.hair), skin: pick(S ? S.SKIN : {}, data.appearance.skin), eyes: pick(S ? S.EYES : {}, data.appearance.eyes) };
    }
    // (Nothing kept of the other realms the game once had: their bags, cards, stories and the Time Machine.)
    for (const k of Object.keys(player.flags)) if (/^(realm|bagRealm|yugioh|kamurocho|kmr|timeMachine|ultimax)/i.test(k)) delete player.flags[k];
    if (RENAMED[player.flags.registered]) player.flags.registered = RENAMED[player.flags.registered];
    // (Your own Bag, put away while you're Wes in Orre.)
    const stash = player.flags.orreStash;
    if (stash && stash.bag) {
      const bag = {};
      for (const [item, n] of Object.entries(stash.bag)) bag[RENAMED[item] || item] = Math.max(bag[RENAMED[item] || item] || 0, n);
      bag["fishing-rod"] = 1;
      delete player.bag["fishing-rod"];
      stash.bag = bag;
    }
    // (Saved mid-Cup at the Pokémon Stadium, your Pokémon scaled to the Cup's level: yours are back.)
    if (Array.isArray(player.flags.stadiumParty)) {
      const back = player.flags.stadiumParty.map((r) => cleanRecord(r, warnings)).filter(Boolean).slice(0, PARTY_SIZE);
      if (back.length) player.party = back;
      delete player.flags.stadiumParty;
    }
    // Saves from before key items: the Exp. Share, and Oak's Parcel if it's still to deliver.
    if (!player.bag["exp-share"] && !asWes) player.bag["exp-share"] = 1;
    if (player.flags.oaksParcel && !player.flags.parcelDelivered) player.bag["oaks-parcel"] = 1;
    // Saves from before the Pokédex scene: Oak gave it with the parcel.
    if (player.flags.parcelDelivered && player.flags.pokedex === undefined) player.flags.pokedex = true;
    // Navel Rock and Birth Island are gone (left out on purpose): Celio's
    // tickets for them go (the Mystic Ticket's no longer an item at all), and
    // with them their flags; a save made out there is back at Vermilion's dock.
    if (player.flags.gotEventTickets) delete player.bag["aurora-ticket"];
    // (HGSS's Berry Pots, from Route 36's Floria, are gone: the game had nothing for them to do.)
    delete player.bag["berry-pots"];
    // (The VS Seeker is gone: a Trainer you've beaten offers a rematch when you talk to them.)
    delete player.bag["vs-seeker"];
    if (player.flags.registered === "vs-seeker") delete player.flags.registered;
    delete player.flags.vsRematch; delete player.flags.vsSeekerSteps;
    if (player.pcItems) delete player.pcItems["berry-pots"];
    for (const k of ["gotEventTickets", "enableShipNavelRock", "enableShipBirthIsland", "shownMysticTicket", "shownAuroraTicket",
      "worldMapNavelRock", "worldMapBirthIsland", "foughtHoOh", "hoOhFlewAway", "foughtLugia", "lugiaFlewAway", "foughtDeoxys", "deoxysFlewAway"]) delete player.flags[k];
    player.look = lookOf(data.look);
    player.rival = String(data.rival || RIVAL_NAME).slice(0, 12);
    let loc = data.location;
    if (loc && /^(NavelRock|BirthIsland)_/.test(loc.map)) loc = VERMILION_DOCK;
    // Saves made in Johto when its maps were HGSS's (before they were Pokémon Heart & Soul's): the same place on
    // the map that has it now (ui/johto-coords.js). (johtoMaps "hns": a save made since.)
    const C = typeof window !== "undefined" && window.JohtoCoords, J = typeof window !== "undefined" && window.JOHTO_COORDS;
    if (loc && C && J && data.johtoMaps !== "hns" && J.where && loc.map in J.where && J.where[loc.map]) {
      const t = C.toMap(loc.map, loc.x | 0, loc.y | 0);
      loc = Object.assign({}, loc, { map: t.map, x: t.x, y: t.y });
    }
    player.johtoMaps = "hns";
    const known = (m) => !window.WORLD_MAPS || !!window.WORLD_MAPS[m];
    // Saves made upstairs in a Poké Mart (its 2F is gone: the Move Relearner and
    // Deleter are upstairs in the Pokémon Centers now): just inside its door.
    const mart1F = loc && /_Mart_2F$/.test(loc.map) && loc.map.replace(/_2F$/, "");
    if (mart1F && window.WORLD_MAPS && window.WORLD_MAPS[mart1F]) {
      const door = window.WORLD_MAPS[mart1F].warps[0];
      loc = { map: mart1F, x: door.x, y: door.y - 1, facing: "up" };
    }
    // The island lift is now the landing's broadcast screen.
    if(loc && (/^RD_4[12]$/.test(loc.map) || (loc.map==="RD_40" && (loc.x===0 || loc.x===14))))
      loc={map:"RD_40",x:7,y:8,facing:"up"};
    // Old Kaiba Corp saves may be on a retired route or a newly occupied tile.
    if(loc && (/^SC_(23|26|56)$/.test(loc.map) || (loc.map==="SC_41" && loc.x===7 && loc.y===4) ||
        (loc.map==="SC_KC" && loc.x===14) || (loc.map==="SC_40" && loc.x===6 && loc.y===4)))
      loc={map:"SC_41",x:7,y:8,facing:"up"};
    // The new lounge and registration desk cover part of the old lobby.
    if(loc?.map==="SC_Reception" && window.WORLD_MAPS?.SC_Reception){
      const lobby=WORLD_MAPS.SC_Reception;
      if(lobby.collision[loc.y*lobby.width+loc.x])loc={map:loc.map,x:9,y:10,facing:"up"};
    }
    // The smaller Celadon farm may put an old save outside the map or
    // on a fence, plot, caretaker or den. Return those players to the gate.
    if (loc && loc.map === "CeladonCity_BerryFarm" && window.WORLD_MAPS?.[loc.map]) {
      const farm = WORLD_MAPS[loc.map];
      if (loc.x < 0 || loc.x >= farm.width || loc.y < 0 || loc.y >= farm.height ||
          farm.collision[loc.y * farm.width + loc.x] || farm.people.some(a => a.x === loc.x && a.y === loc.y))
        loc = { map: loc.map, x: 10, y: 3, facing: "down" };
    }
    if (loc && known(loc.map)) {
      player.location = { map: loc.map, x: loc.x | 0, y: loc.y | 0, facing: loc.facing || "down" };
    } else {
      // A save from before the overworld: the story so far is done.
      player.location = Object.assign({}, OLD_SAVE_LOCATION);
      if (player.party.length && !player.flags.starter) {
        player.flags.starter = player.party[0].species;
        player.flags.rivalLabBattle = true;
      }
    }
    if(window.Realms && window.TIME_MACHINE) Realms.resume(player);
    player.repelSteps = Math.max(0, data.repelSteps | 0);
    player.lureSteps = Math.max(0, data.lureSteps | 0);
    player.playTimeMs = Math.max(0, +data.playTimeMs || 0);
    for(const key of ["celadonStore","celadonGameCorner","celadonHotel","pewterMuseum","ssAnneBusiness","silphBusiness"]){
      if(player.flags[key])player.flags[key]={...player.flags[key]};
    }
    if(player.flags.celadonRestaurant){
      player.flags.celadonRestaurant={...player.flags.celadonRestaurant};
      window.CeladonRestaurant?.migrate(player);
    }
    player.clockSteps = data.clockSteps != null ? Math.max(0, data.clockSteps | 0) : CLOCK_START;
    player.createdAt = data.createdAt || Date.now();
    // (Saves from before trainer IDs get one from when the game was started.)
    player.trainerId = data.trainerId != null ? data.trainerId & 0xffff : player.createdAt % 65536;
    player.savedAt = data.savedAt || null;
    // Rebase old Unix timestamps once, preserving the time remaining at save.
    const flags = player.flags, gadgets = flags.sinnoh?.gadgets, fest = flags.unova?.funfest;
    for (const [obj, key] of [[flags.bugContest, "start"], [flags.sinnoh?.park, "start"],
      [gadgets, "watchStart"], [gadgets?.timer, "end"], [fest?.active, "started"],
      [fest?.active, "deadline"], [fest?.power, "until"]]) {
      if (obj?.[key] > 1e12) obj[key] = player.playTimeMs + obj[key] - (player.savedAt || obj[key]);
    }
    return { player, warnings };
  }

  // The next Gym sets the regional limit for battle Exp., candies and Day Care.
  // Side areas follow Kanto unless they have their own story caps below.
  const REGION_BADGES = {
    kanto: ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"],
    johto: ["zephyr", "hive", "plain", "fog", "storm", "mineral", "glacier", "rising"],
    hoenn: ["stone", "knuckle", "dynamo", "heat", "balance", "feather", "mind", "rain"],
    sinnoh: ["coal", "forest", "relic", "cobble", "fen", "mine", "icicle", "beacon"],
    kalos: ["kalos-bug", "kalos-cliff", "kalos-rumble", "kalos-plant", "kalos-voltage", "kalos-fairy", "kalos-psychic", "kalos-iceberg"],
    unova: ["basic", "toxic", "insect", "bolt", "quake", "jet", "legend", "wave"]
  };
  // First battles in badge order, including Kanto's trainer level increases.
  // Keep the previous limit when a later ace is weaker (Pryce after Jasmine).
  const gymCap = ace => Math.min(100, ace + 2);
  const GYM_ACES = {
    kanto: [14, 22, 26, 32, 47, 47, 52, 55],   // Brock, Misty, Lt. Surge, Erika, Koga, Sabrina, Blaine, Giovanni (raised: game/kanto-trainer-levels.js)
    johto: [13, 17, 19, 25, 31, 35, 34, 41],   // Falkner, Bugsy, Whitney, Morty, Chuck, Jasmine, Pryce (34), Clair
    kalos: [12, 25, 32, 34, 37, 42, 48, 59],
    unova: [13, 18, 24, 30, 33, 39, 48, 51],
    sinnoh: [14, 22, 26, 32, 37, 41, 44, 50], // Platinum Gym order
    hoenn: [15, 19, 24, 29, 31, 33, 42, 46]    // Roxanne, Brawly, Wattson, Flannery, Norman, Winona, Tate & Liza, Juan
  };
  const LEVEL_CAPS = {};
  for (const [region, aces] of Object.entries(GYM_ACES)) {
    let cap = 0;
    LEVEL_CAPS[region] = aces.map(ace => {
      cap = Math.max(cap, gymCap(ace));
      return cap;
    });
  }
  const regionOf = (map) => ((window.WORLD_MAPS && window.WORLD_MAPS[map]) || {}).region || "kanto";
  // (Orre's, this game's own: one cap for the whole prologue, while you're with Team Snagem, 26;
  // player.flags.orreLevelCap raises it, for Colosseum's story proper.)
  const ORRE_LEVEL_CAP = 26;
  const XD_LEVEL_CAP = 15;   // (XD's opening: Krane's Eevee is Lv. 10, Naps's Teddiursa Lv. 11)
  function levelCap(player, map) {
    if(window.Paldea?.owns(map||player.location?.map))return Paldea.cap(player);
    if(window.Galar?.owns(map||player.location?.map))return Galar.cap(player);
    if(window.Alola?.owns(map||player.location?.map))return Alola.cap(player);
    if(window.UnovaBW?.owns(map||player.location?.map))return UnovaBW.cap(player);
    if (regionOf(map || (player.location && player.location.map)) === "orre") {
      // (Pokémon XD's campaign, from Oak's flight till it's over, has its own: player.flags.xdLevelCap.)
      const f = player.flags || {};
      if ((f.xdStory | 0) >= 2 && !f.xdClear) return f.xdLevelCap || XD_LEVEL_CAP;
      return f.orreLevelCap || ORRE_LEVEL_CAP;
    }
    const region = REGION_BADGES[regionOf(map || (player.location && player.location.map))] ? regionOf(map || (player.location && player.location.map)) : "kanto";
    const n = REGION_BADGES[region].filter((b) => (player.badges || []).includes(b)).length;
    if (region === "unova") { const base=n===8&&!(player.flags&&player.flags.unovaLeagueClear)?59:n<8?LEVEL_CAPS.unova[n]:100; return window.UnovaModes?UnovaModes.cap(player,base):base; }
    if (region === "kalos" && n === 8 && !player.flags.kalosLeagueClear) return 68;
    if (region === "sinnoh" && n === 8 && !(player.flags && player.flags.sinnohLeagueClear)) return 62;
    return n < LEVEL_CAPS[region].length ? LEVEL_CAPS[region][n] : 100;
  }

  // Keep saved step counts and 2,400-step refreshes for crops and repeatable rewards.
  const STEPS_PER_HOUR = 100, HOURS_PER_DAY = 24, STEPS_PER_DAY = STEPS_PER_HOUR * HOURS_PER_DAY;
  const CLOCK_START = 10 * STEPS_PER_HOUR;
  // Timed challenges count active play only, including time since the last tick.
  function playedMs(player) {
    return (player.playTimeMs || 0) + (player === window.Game?.player ? window.Game.pendingPlayMs || 0 : 0);
  }
  function gameTime(player) {
    player = player || (window.Game && window.Game.player);
    const steps = player && player.clockSteps != null ? player.clockSteps : CLOCK_START;
    const day = Math.floor(steps / STEPS_PER_DAY);
    return { steps, day, weekday: (day + 1) % 7, today: "day" + day };
  }
  // Measure from the initial save offset so the first high tide lasts a full 300 steps.
  function shoalHighTide(player) {
    return Math.floor((gameTime(player).steps - CLOCK_START) / 300) % 2 === 0;
  }
  function advanceClock(player, n) { player.clockSteps = (player.clockSteps != null ? player.clockSteps : CLOCK_START) + (n == null ? 1 : n); }

  // New Game + (this game's own): a new game, as `name` and `look`, that keeps from `old` the Bag (but the story's
  // key items and the HMs: KEPT_KEY_ITEMS are the tools that stay), the PC's items, the money, the skills' XP
  // (mining, fishing, farming), the Pokédex's seen and caught, the PC's boxes with the party put in them (healed, in the first empty slots; any
  // that don't fit stay in the party), and the Trainer ID your Pokémon know you by.
  const KEPT_KEY_ITEMS = new Set(["berry-pouch", "bicycle", "exp-share", "fishing-rod", "mega-ring",
    "town-map", "coin-case", "powder-jar", "vs-seeker", "explorer-kit", "itemfinder", "zygarde-cube", "z-ring", "dynamax-band", "tera-orb",
    "soot-sack", "vs-recorder", "apricorn-box", "wailmer-pail"]);
  const storyItem = (id) => /^hm\d/.test(id) || (window.ITEMS[id] && window.ITEMS[id].category === "key-items" && !KEPT_KEY_ITEMS.has(id));
  function newGamePlus(old, name, look) {
    if(window.SinnohFrontier&&old.flags?.sinnoh?.frontier?.backup)SinnohFrontier.recover(old);
    if(window.SinnohPoffins&&old.flags?.sinnoh?.cuisine?.pending)SinnohPoffins.recover(old);
    if(window.SinnohPark&&old.flags?.sinnoh?.park?.reserve?.length)SinnohPark.restore(old);
    const p = create(name, look);
    const parkRecovery=(old.flags?.sinnoh?.park?.reserve||[]).filter(r=>!r.returned);
    if(parkRecovery.length)p.flags.sinnoh={park:{reserve:parkRecovery.map(r=>({...r})),best:0,active:false}};
    p.bag = {};
    for (const [id, n] of Object.entries(old.bag || {})) if (!storyItem(id)) p.bag[id] = n;
    p.pcItems = Object.assign({}, old.pcItems || {});
    for (const id of Object.keys(p.pcItems)) if (storyItem(id)) delete p.pcItems[id];
    p.money = old.money | 0;
    if (window.Realms) p.realms = Realms.load({...old.realms,area:"pokemon"});
    for (const k of ["miningXp", "fishingXp", "farmingXp", "barterXp"]) if (old.flags && old.flags[k] != null) p.flags[k] = old.flags[k];
    // (Your Battle Points: Kanto's, and the Battle Frontier's in Hoenn.)
    if (old.flags && old.flags.bp) p.flags.bp = old.flags.bp;
    if (old.flags && old.flags.hoennFrontier && old.flags.hoennFrontier.bp) p.flags.hoennFrontier = { bp: old.flags.hoennFrontier.bp };
    p.boxes = old.boxes.map((box) => box.slice());
    p.boxNames = (old.boxNames || p.boxNames).slice();
    p.boxWallpapers = (old.boxWallpapers || p.boxWallpapers).slice();
    p.trainerId = old.trainerId;
    // (And the Pokédex's seen and caught: it fills in again once Oak gives you it.)
    p.pokedex = { seen: (old.pokedex && old.pokedex.seen || []).slice(), caught: (old.pokedex && old.pokedex.caught || []).slice() };
    for (const r of old.party || []) {
      const i = p.boxes.findIndex((box) => firstEmpty(box) >= 0);
      if (i < 0) { p.party.push(r); continue; }
      p.boxes[i][firstEmpty(p.boxes[i])] = window.Party.heal(r);
    }
    p.flags.newGamePlus = ((old.flags && old.flags.newGamePlus) | 0) + 1;
    return p;
  }

  window.Player = {
    newGamePlus, KEPT_KEY_ITEMS,
    STEPS_PER_HOUR, STEPS_PER_DAY, playedMs, gameTime, advanceClock, shoalHighTide,
    REGION_BADGES, LEVEL_CAPS, gymCap, levelCap,
    MAX_MONEY, MAX_REALM_BALANCE, VERSION, LOOKS, PLAYER_LOOK, RIVAL_NAME, PARTY_SIZE, BOX_COUNT, BOX_SIZE, STARTING_MONEY, STARTING_BAG, STARTING_PC_ITEMS, NEW_GAME_LOCATION, HOME, CENTERS,
    create, markSeen, markCaught, hasCaught, nationalDex, KANTO_DEX_COUNT, dexNumber, dexCount, dexRating, hasAllMons, receive, deposit, withdraw, swapWithBox, healBoxes, release, boxCount, firstEmpty, boxed,
    itemCount, addItem, canReceiveItem, receiveItem, storeItem, beginReceipts, takeReceipts, removeItem, depositItem, withdrawItem, addMoney, prizeMoney, blackoutLoss, serialize, load
  };
})();
