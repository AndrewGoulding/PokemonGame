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

// Later OCG printings of video game monsters.
(() => {
  "use strict";
  const D = DuelMonsters, C = D.card, H = D.H;
  const once = (key, effect) => ({
    ...effect,
    can:(d,ctx) => d.players[ctx.p].flags[key] !== d.turn && (!effect.can || effect.can(d,ctx)),
    cost:(d,{p}) => { d.players[p].flags[key] = d.turn; }
  });
  const enemy = (d,l) => H.target(d,l,"Target which opposing monster?",(_,q)=>q!==l.p,{area:"monster"});
  const summon = (d,p,c) => d.specialSummon(p,c,{position:"choose"});
  const destroy = (d,l) => {
    const t = H.t(d,l);
    if (t) return d.destroy(t,"effect");
  };

  D.define("Soul Scissors", {
    waitForDestruction:true,
    graveQuick:once("scissorsRevive",{
      speed:2, when:["destroyed","battle-destroyed"],
      can:(d,{p,card,event})=>event.graveTriggers?.includes(card) && H.canSummonHere(d,p) && !d.liveWith("noSpecials"),
      resolve:(d,{p,card})=>{
        if (d.players[p].grave.includes(card))
          return d.specialSummon(p,card,{position:"choose",banishOnLeave:true});
      }
    }),
    quick:once("scissorsDestroy",{
      when:"special-summoned",
      can:(d,{zone,event})=>event.zone===zone && zone.data.fromPile==="grave" && !event.suppressSummonEffects,
      target:enemy, resolve:destroy
    })
  });

  D.define("Soulicer Crystal", {
    cannotBeDestroyed:(d,z,p,why)=>why==="effect",
    handActivate:once("soulicerSummon",{
      can:(d,{p})=>d.monsters(1-p).length>=d.monsters(p).length+2 && H.canSummonHere(d,p) && !d.liveWith("noSpecials"),
      resolve:(d,{p,card})=>{ if(d.players[p].hand.includes(card)) return summon(d,p,card); }
    }),
    ignition:once("soulicerNegate",{
      target:(d,l)=>H.target(d,l,"Negate which Effect Monster?",(z,q)=>{
        if(q===l.p || !z.faceUp || z.negated || z.card.token) return false;
        const kind=C.kind(z.card.no);
        return kind==="effect" || (["fusion","ritual"].includes(kind) && !!D.effectOf(z.card.no));
      },{area:"monster"}),
      resolve:(d,l)=>{
        const t=H.t(d,l);
        if(t?.faceUp) t.negated=true;
      }
    })
  });

  D.define("Talons of Shurilane", {
    protectBothInBattle:true,
    handQuick:once("talonsSummon",{
      keep:true, when:"any", speed:2,
      can:(d,{p})=>d.turnPlayer!==p && !d.liveWith("noSpecials") && !d.players[p].flags.noSpecialSummon,
      target:(d,l)=>H.target(d,l,"Return which Fiend or Illusion?",(z,q)=>q===l.p && z.faceUp &&
        z.card.no!==l.card.no && (H.isType(d,z,"Fiend") || H.isType(d,z,"Illusion")),{area:"monster"}),
      async resolve(d,l){
        const t=H.t(d,l);
        if(!t || !d.players[l.p].hand.includes(l.card)) return;
        await d.toHand(t.card,"effect");
        if(d.players[t.card.owner].hand.includes(t.card)) await summon(d,l.p,l.card);
      }
    }),
    quick:once("talonsDestroy",{
      when:"chain", speed:2,
      can:(d,{p,last})=>!d.inDamageStep && last.p!==p && last.targets?.some(t=>d.locate(t)?.p===p),
      target:enemy,
      async resolve(d,l){
        if(!d.locate(l.zone)) return;
        await d.toHand(l.card,"effect");
        if(d.players[l.card.owner].hand.includes(l.card)) await destroy(d,l);
      }
    })
  });

  function opponent(ev,z) {
    return ev.attacker===z ? ev.target : ev.target===z ? ev.attacker : null;
  }
  D.define("Light Law Medium", {
    battleStart:true,
    quick:{
      when:["battle-start","attack"],
      can(d,{zone,p,event}){
        if(event.type==="battle-start") return event.p!==p && zone.data.orderTurn!==d.turn;
        const other=opponent(event,zone);
        return d.attack && !d.attack.negated && zone.data.negateTurn!==d.turn &&
          other?.faceUp && !other.defense && d.locate(other)?.p===1-p;
      },
      cost(d,{zone,event}){
        zone.data[event.type==="battle-start"?"orderTurn":"negateTurn"]=d.turn;
      },
      target(d,l){
        if(l.event.type==="attack") return true;
        return H.target(d,l,"Which monsters must attack Light Law Medium?",(m,q)=>q!==l.p && m.faceUp && !m.defense,
          {area:"monster",multiple:true,count:5,min:1});
      },
      async resolve(d,l){
        if(l.event.type==="battle-start"){
          if(l.zone.faceUp && d.locate(l.zone)?.p===l.p)
            for(const m of l.targets) if(d.locate(m)) m.data.attackOrder={turn:d.turn,target:l.zone};
          return;
        }
        const other=opponent(l.event,l.zone);
        if(!d.attack || d.attack.negated || !d.locate(d.attack.attacker)) return;
        H.negateAttack(d);
        const atk=other.card.token?.atk ?? C.atk(other.card.no);
        await d.damage(1-l.p,Math.floor(atk/2),"effect");
      }
    }
  });
})();
