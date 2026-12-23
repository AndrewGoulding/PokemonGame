// Save knowledge, never an encounter in progress.
(function () {
  "use strict";
  const sessions = new WeakMap();
  function session(p) {
    if (!sessions.has(p)) sessions.set(p, { chain: 0 });
    return sessions.get(p);
  }
  function reset(p) { sessions.delete(p); }
  function onMap(p, map) {
    const s = session(p);
    if (s.map !== map) s.chain = 0;
  }
  function active(p) {
    const s = session(p);
    return s.map === p.location.map && !!s.target;
  }
  const level = (p, name) => p.flags.dexNav?.[name] || 0;
  function record(p, name) {
    if (window.DEX[name]) (p.flags.dexNav ||= {})[name] = Math.min(999, level(p,name)+1);
  }
  function scan(p, surf, hidden = false) {
    const map = World.map(p.location.map);
    if (hidden && (map.region !== "sinnoh" || !map.wild || !Player.itemCount(p,"poke-radar"))) return [];
    const table = hidden ? SinnohRadar.table(map.name,true,p) : surf ? map.water : World.landTable(map);
    const ordinary = hidden ? new Set(scan(p,false).map(e=>e.species)) : null;
    const found = new Map();
    table?.slots.forEach((slot, i) => {
      if (table.weights?.[i] === 0) return;
      // Only the four radar substitutions can introduce hidden encounters.
      if (hidden && ![4,5,10,11].includes(i)) return;
      for (const species of hidden ? [slot.species] : World.slotSpecies(map, table, i, surf)) {
        if (ordinary?.has(species)) continue;
        if (!window.DEX[species]) continue;
        if (!found.has(species)) found.set(species, { species, slots: [],
          seen: p.pokedex.seen.includes(species), caught: Player.hasCaught(p, species) });
        found.get(species).slots.push({ ...World.slotLevels(slot, species), index:i });
      }
    });
    return [...found.values()];
  }

  // Fishing is a distinct registration even when a species also appears
  // while surfing. Only currently unlocked slots can supply a bite.
  const FISHING = 3;
  function fishing(p) {
    const name = p.location.map, table = World.map(name).fishing;
    if (!table) return [];
    const lv = Fishing.level(p.flags.fishingXp), stage = Fishing.progression(name);
    const found = new Map();
    function add(slot, required) {
      const species = slot.species;
      if (!DEX[species]) return;
      if (!found.has(species)) found.set(species, {
        species, group:FISHING, required:required > lv ? required : null, slots:[],
        seen:p.pokedex.seen.includes(species), caught:Player.hasCaught(p,species)
      });
      if (required <= lv) found.get(species).slots.push(slot);
    }
    for (const slot of Fishing.pool(name,lv)) add(slot,1);
    for (const slot of table.extra || []) add({...slot,chance:slot.percent},1);
    // A known Feebas can be tracked anywhere on Route 119. Ordinary casts
    // still use the trainer's six special tiles.
    if (name === "Route119") add({species:"Feebas",min:20,max:25,chance:1},1);
    for (const unlock of [stage.good,stage.super]) {
      if (unlock > lv) for (const slot of Fishing.pool(name,unlock)) add(slot,unlock);
    }
    return [...found.values()];
  }
  function cast(p, entry, rng = Math.random) {
    if (!entry.seen || !entry.slots.length) return null;
    const slots = entry.slots;
    let roll = rng() * slots.reduce((sum,s)=>sum+s.chance,0);
    const slot = slots.find(s=>(roll-=s.chance)<0) || slots[slots.length-1];
    const rod = slot.rod || Fishing.pickRod(Fishing.level(p.flags.fishingXp),rng,p.location.map);
    return {species:entry.species, min:slot.min, max:slot.max, rod, slot:slot.slot ?? 0, xp:Fishing.XP[rod]};
  }
  function begin(p, species) {
    const s = session(p);
    if (s.species !== species || s.map !== p.location.map) s.chain = 0;
    s.species = species;
    s.map = p.location.map;
    return s;
  }
  function land(p, bite, rng = Math.random) {
    begin(p,bite.species);
    const mon = generate(p,bite.species,bite,rng);
    record(p,bite.species);
    return mon;
  }

  // Search along walkable paths, excluding ledges, exits, people and warps.
  function patches(at, surf, occupied) {
    const reachable = World.walkable(at, occupied, 6, {surf});
    return [...reachable.values()].filter(({x,y,dist}) => {
      if (dist < 2) return false;
      const tile = World.blockAt(at.map,x,y);
      return surf ? World.isSurfable(tile.behavior) : World.isGrass(tile);
    });
  }
  function search(p, entry, surf, occupied, rng = Math.random) {
    if (!entry.seen) return "See this Pokémon in battle first.";
    const tiles = patches(p.location, surf, occupied);
    if (!tiles.length) return surf ? "Move closer to open water." : "Move closer to grass or a cave habitat.";
    const pick = a => a[Math.floor(rng()*a.length)];
    const {x,y} = pick(tiles), slot = pick(entry.slots), s = begin(p,entry.species);
    s.target = {x,y,surf,slot, mon:generate(p,entry.species,slot,rng)};
    return null;
  }
  function step(p) {
    if (!active(p)) return null;
    const s = session(p), t = s.target;
    if (p.location.x !== t.x || p.location.y !== t.y) return null;
    delete s.target;
    record(p,s.species);
    return {type:"wild", dexNav:true, species:s.species, slot:t.slot.index, mon:t.mon};
  }
  function generate(p, species, range, rng) {
    const s = session(p), rank = level(p,species);
    const bonus = Math.min(10, Math.floor(s.chain/5));
    const lv = range.min + Math.floor(rng()*(range.max-range.min+1));
    const mon = Party.create(species, Math.min(100, lv+bonus), {rng});
    const quality = Math.min(0.5, 0.05 + rank/500 + s.chain/200);
    const hidden = DEX[species].hiddenAbility;
    if (hidden && window.ABILITIES[hidden] && rng() < quality) mon.ability = hidden;
    const eggs = (window.LEARNSETS_GEN6[species]?.egg || []).filter(m => MOVES[m] && !mon.moves.some(slot => slot.name === m));
    if (eggs.length && rng() < quality) {
      const name = eggs[Math.floor(rng()*eggs.length)];
      mon.moves.unshift({name, pp:Party.maxPp(name)});
      mon.moves.length = Math.min(mon.moves.length,4);
    }
    const stats = Object.keys(mon.ivs);
    for (let i=0; i<3 && rng()<quality; i++) mon.ivs[stats.splice(Math.floor(rng()*stats.length),1)[0]] = 31;
    mon.hp = Party.maxHp(mon);
    const rolls = Math.min(12, Math.floor(rank/50)+Math.floor(s.chain/10));
    for (let i=0;i<rolls;i++) if (rng()<1/Party.SHINY_ODDS) mon.shiny = true;
    return mon;
  }
  function finish(p, outcome, tracked) {
    const s = session(p);
    if (s.target) s.chain = 0;
    else if (!tracked || !["won","caught"].includes(outcome) || !s.species) reset(p);
    else s.chain++;
  }
  window.DexNav = {FISHING, fishing, cast, land, scan, active, session, level, record, search, step, onMap, reset, finish};
})();
