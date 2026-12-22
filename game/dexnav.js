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
    if (session(p).map !== map) reset(p);
  }
  const level = (p, name) => p.flags.dexNav?.[name] || 0;
  function record(p, name) {
    if (window.DEX[name]) (p.flags.dexNav ||= {})[name] = Math.min(999, level(p,name)+1);
  }
  function scan(p, surf) {
    const map = World.map(p.location.map);
    const table = surf ? map.water : World.landTable(map);
    const found = new Map();
    table?.slots.forEach((slot, i) => {
      if (table.weights?.[i] === 0) return;
      for (const species of World.slotSpecies(map, table, i, surf)) {
        if (!window.DEX[species]) continue;
        if (!found.has(species)) found.set(species, { species, slots: [],
          seen: p.pokedex.seen.includes(species), caught: Player.hasCaught(p, species) });
        found.get(species).slots.push({ ...World.slotLevels(slot, species), index:i });
      }
    });
    return [...found.values()];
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
    const {x,y} = pick(tiles), slot = pick(entry.slots), s = session(p);
    if (s.species !== entry.species || s.map !== p.location.map) s.chain = 0;
    s.species = entry.species;
    s.map = p.location.map;
    s.target = {x,y,surf,slot,steps:30, mon:generate(p,entry.species,slot,rng)};
    return null;
  }
  function step(p, avatar, running) {
    const s = session(p), t = s.target;
    if (!t) return null;
    const {map,x,y} = p.location;
    const distance = Math.abs(x-t.x)+Math.abs(y-t.y);
    if (map !== s.map || avatar !== (t.surf ? "surf" : "walk") ||
        (running && distance <= 2) || distance > 10 || --t.steps < 0) {
      reset(p);
      return {type:"dexnav-lost"};
    }
    if (distance) return null;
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
    if (!tracked || !["won","caught"].includes(outcome) || !s.species) reset(p);
    else s.chain++;
  }
  window.DexNav = {scan, session, level, record, search, step, onMap, reset, finish};
})();
