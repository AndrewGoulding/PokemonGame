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
