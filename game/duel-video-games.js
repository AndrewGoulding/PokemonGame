// Contract of Mask uses the engine's named Ritual Spell handler.
(() => {
  "use strict";
  const D = DuelMonsters;
  for (const [name, types] of [
    ["Winged Trumpeter", ["Fairy"]],
    ["Fiend Castle", ["Fiend"]],
    ["Hightide", ["Fish", "Sea Serpent"]]
  ]) {
    const allowed = types.map(t => D.typeNo(t));
    D.define(name, D.equip((d, z) => allowed.includes(d.stats(z).type), {atk:500, def:500}));
  }

  for (const [name, limit] of [["Bear Trap", 1500], ["Invisible Wire", 2000]]) {
    D.define(name, {activate:{
      when: "attack",
      can: (d, ctx) => ctx.event?.p === 1 - ctx.p && !!d.attack?.attacker && d.atkOf(d.attack.attacker) <= limit,
      resolve: async d => {
        const attacker = d.attack?.attacker;
        if (attacker && d.locate(attacker)) await d.destroy(attacker, "effect");
      }
    }});
  }

  // Determine the strongest opposing monster at resolution, including current modifiers.
  D.define("Beckon to Darkness", {activate:{
    can: (d, ctx) => d.monsters(1 - ctx.p).some(z => z.faceUp),
    resolve: async (d, {p}) => {
      const foes = d.monsters(1 - p).filter(z => z.faceUp);
      if (!foes.length) return;
      const max = Math.max(...foes.map(z => d.atkOf(z)));
      const tied = foes.filter(z => d.atkOf(z) === max);
      const target = tied.length === 1 ? tied[0] : await d.pickZone(p, "Destroy which monster?", z => tied.includes(z),
        {area:"monster", sides:[1 - p]});
      if (target) await d.destroy(target, "effect");
    }
  }});
})();

// Terrain effects from the Toei series and The Duelists of the Roses.
(() => {
  "use strict";
  const D = DuelMonsters;
  const wasteland = {types:["Dinosaur","Zombie","Rock"].map(t => D.typeNo(t)), bonus:{atk:200, def:200}};
  D.define("Chimera", {afterDamageCalc:{
    anyBattle:true,
    resolve(d, link, other) {
      const pos = d.locate(other);
      if (!pos || pos.i >= 5) return;
      const terrain = d.players[pos.p].terrain ||= [];
      terrain[pos.i] = wasteland;
    }
  }});

  // The opponent's columns appear in reverse order. Slide from the center
  // outward so each card moves at most once and keeps its existing links.
  function pullRow(d, p, start, column) {
    const zones = d.players[p].zones;
    for (const step of [-1, 1]) {
      for (let i = column + step; i >= 0 && i < 5; i += step) {
        const from = start + i, to = from - step;
        if (!zones[from] || zones[to] || d.closed(p, to)) continue;
        zones[to] = zones[from];
        zones[from] = null;
      }
    }
  }
  D.define("Carat Idol", {
    standby(d, z, p) {
      if (p !== d.turnPlayer || !z.defense) return;
      const column = d.locate(z)?.i;
      if (column == null || column >= 5) return;
      for (const side of [p, 1-p]) {
        for (const start of [0, 5]) pullRow(d, side, start, side === p ? column : 4-column);
      }
    },
    async onDestroyed(d, z, p, why, by, column) {
      if (why !== "battle" || column >= 5) return;
      // Resolve Crush once against the monsters surrounding the vacated space.
      const victims = [];
      for (const side of [p, 1-p]) {
        const center = side === p ? column : 4-column;
        for (let i = Math.max(0, center-1); i <= Math.min(4, center+1); i++) {
          if (side === p && i === column) continue;
          const m = d.players[side].zones[i];
          if (m?.faceUp && d.atkOf(m) >= 1500) victims.push(m);
        }
      }
      await D.H.destroyAll(d, victims);
    }
  });
})();
