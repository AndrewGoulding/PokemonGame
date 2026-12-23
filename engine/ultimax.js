// Universal turn-based combat. Adapted from the pre-828f0f65 Ultimax resolver.
// All changes during combat belong to the encounter, never to native party records.
window.Ultimax = (() => {
  "use strict";
  const ATTACK_POWER = 40;
  function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const fighter = (f) => Object.assign({ status: null, boosts: { str: 0, def: 0, int: 0, will: 0, spd: 0, acc: 0, eva: 0 }, confused: 0, protectChain: 0 }, f);

  // ---------- Status conditions ----------
  const STATUS_OF = { slp: "sleep", psn: "poison", tox: "toxic", par: "paralysis", brn: "burn", frz: "freeze" };
  const STATUS_TAG = { sleep: "SLP", poison: "PSN", toxic: "PSN", paralysis: "PAR", burn: "BRN", freeze: "FRZ" };
  const STATUS_IMMUNE = { paralysis: ["Electric"], burn: ["Fire"], freeze: ["Ice"], poison: ["Poison", "Steel"], toxic: ["Poison", "Steel"] };
  const STATUS_TEXT = { sleep: " fell asleep!", poison: " was poisoned!", toxic: " was badly poisoned!", paralysis: " is paralyzed! It may be unable to move!",
    burn: " was burned!", freeze: " was frozen solid!", confusion: " became confused!" };
  // (Whether `f` can be given it: no status already (confusion apart), and not of an element that's immune.)
  const canHave = (f, status) => (status === "confusion" ? !f.confused : !f.status && !(STATUS_IMMUNE[status] || []).some((e) => f.elements.includes(e)));
  function inflict(b, f, status) {
    if (status === "confusion") { f.confused = 2 + Math.floor(b.rand() * 4); return; }
    f.status = status;
    if (status === "sleep") f.sleepTurns = 1 + Math.floor(b.rand() * 3);
    if (status === "toxic") f.toxic = 0;
  }

  // ---------- Stat stages ----------
  const STAT_OF = { atk: "str", def: "def", spa: "int", spd: "will", spe: "spd", accuracy: "acc", evasion: "eva" };
  const STAT_NAME = { str: "Strength", def: "Defense", int: "Intelligence", will: "Willpower", spd: "Speed", acc: "accuracy", eva: "evasiveness" };
  const stageMult = (n) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
  const accMult = (n) => { n = Math.max(-6, Math.min(6, n)); return n >= 0 ? (3 + n) / 3 : 3 / (3 - n); };
  // (A stat as it is now: its stage, and paralysis halving speed.)
  const stat = (f, k) => f[k] * stageMult((f.boosts && f.boosts[k]) || 0) * (k === "spd" && f.status === "paralysis" ? 0.5 : 1);
  // Stages up or down (Pokémon's names for them: { atk: 2 }); the text of what happened.
  function boost(f, boosts) {
    const out = [];
    for (const k in boosts) {
      const s = STAT_OF[k], n = boosts[k];
      if (!s || !n) continue;
      const was = f.boosts[s];
      f.boosts[s] = Math.max(-6, Math.min(6, was + n));
      const moved = f.boosts[s] - was;
      out.push(f.name + "'s " + STAT_NAME[s] + (!moved ? (n > 0 ? " won't go any higher!" : " won't go any lower!")
        : moved > 0 ? (moved >= 3 ? " rose drastically!" : moved === 2 ? " sharply rose!" : " rose!") : (moved <= -3 ? " severely fell!" : moved === -2 ? " harshly fell!" : " fell!")));
    }
    return out.join(" ");
  }

  // ---------- A Pokémon out of its realm ----------
  const TYPE_ELEMENT = { Dragon: "Air", Flying: "Air", Normal: "Neutral", Electric: "Electric", Water: "Water", Grass: "Grass",
    Psychic: "Psychic", Fire: "Fire", Rock: "Ground", Ground: "Ground", Steel: "Steel", Ghost: "Dark", Fairy: "Light", Poison: "Poison",
    Bug: "Grass", Fighting: "Neutral", Ice: "Ice", Dark: "Dark" };
  function pokemonElements(types) {
    const out = [];
    for (const t of types) { const e = TYPE_ELEMENT[t] || "Neutral"; if (!out.includes(e)) out.push(e); }
    return out.length > 1 ? out.filter((e) => e !== "Neutral") : out;
  }
  // (The protection moves: what each does besides, to whoever touches the user.)
  const PROTECT = { Protect: "protect", Detect: "protect", "King's Shield": "kingsshield", "Spiky Shield": "spikyshield", "Baneful Bunker": "banefulbunker",
    Obstruct: "obstruct", "Silk Trap": "silktrap", "Burning Bulwark": "burningbulwark", Endure: "endure", "Wide Guard": "wideguard", "Quick Guard": "quickguard" };
  // (The heals for someone else: one of the party, or all of it.)
  const HEAL_OTHER = { "Heal Pulse": "ally", "Floral Healing": "ally", "Life Dew": "party", "Jungle Healing": "party", "Lunar Blessing": "party" };
  // (Status moves that do something of their own.)
  const SPECIAL = { Rest: "rest", Haze: "haze", "Belly Drum": "bellydrum", "Leech Seed": "leechseed", "Aqua Ring": "aquaring", Ingrain: "aquaring",
    Refresh: "refresh", "Heal Bell": "healbell", Aromatherapy: "healbell", "Pain Split": "painsplit" };
  // (A move's extra effects, as Pokémon Showdown lists them: { chance, status, confusion, flinch, boosts, selfBoosts }.)
  function extras(m) {
    return [m.secondary].concat(m.secondaries || []).filter(Boolean).map((s) => ({ chance: (s.chance || 100) / 100, status: STATUS_OF[s.status] || null,
      confusion: s.volatileStatus === "confusion", flinch: s.volatileStatus === "flinch", boosts: s.boosts || null, selfBoosts: (s.self && s.self.boosts) || null }))
      .filter((x) => x.status || x.confusion || x.flinch || x.boosts || x.selfBoosts);
  }
  // A move's Power Points: a damaging one a twentieth of its power (its hits in it), a status one by its PP (the fewer, the dearer).
  function moveMp(m) {
    if (m.cat !== "Status") return Math.max(1, Math.round((m.power || 60) * (Array.isArray(m.multihit) ? 3 : m.multihit || 1) / 20));
    const pp = m.pp || 10;
    return pp >= 30 ? 2 : pp >= 20 ? 3 : pp >= 10 ? 4 : 6;
  }
  // Use the archived species formula for the whole Pokédex.
  function monMp(species, level) {
    const d = DEX[species];
    const base = Math.round(.45*d.spa + .30*d.spd + .25*d.hp);
    return Math.floor(2 * base * level / 100) + 10 + Math.floor(level / 2);
  }
  // Use the fallback stance for moves without an equivalent encounter effect.
  function pokemonAbility(name, maxHp) {
    const m = window.MOVES[name];
    if (!m || (m.slotCondition && m.selfdestruct)) return null;
    const element = TYPE_ELEMENT[m.type] || "Neutral";
    const target = m.target === "self" || m.target === "allySide" || m.target === "allies" || m.target === "adjacentAllyOrSelf" ? "self"
      : /^all/.test(m.target) || m.target === "foeSide" ? "all" : "one";
    const base = { name, mp: moveMp(m), element, target, acc: m.acc == null || m.acc === true ? null : m.acc / 100, priority: m.priority || 0,
      contact: !!(m.flags && m.flags.contact), extras: extras(m), selfBoosts: (m.self && m.self.boosts) || null, selfdestruct: !!m.selfdestruct };
    if (m.cat !== "Status") {
      const bp = m.power || 60, hits = Array.isArray(m.multihit) ? 3 : m.multihit || 1;
      Object.assign(base, { drain: m.drain ? m.drain[0] / m.drain[1] : 0, recoil: m.recoil ? m.recoil[0] / m.recoil[1] : 0,
        breaksProtect: !!m.breaksProtect, fakeOut: name === "Fake Out" });
      // (Its first status effect, for the screen to say what it can do: "status" and "chance", as before.)
      const st = base.extras.find((x) => x.status);
      if (st) Object.assign(base, { status: st.status, chance: st.chance });
      // (Physical, Attack against Defense, as Strength against Defence; Special, Special Attack against Special
      // Defense, as Intelligence against Willpower: Magical. Its own base power either way, a multi-hit move's hits in it.)
      return Object.assign(base, { kind: m.cat === "Physical" ? "phys" : "magic", power: bp * hits });
    }
    if (PROTECT[name]) return Object.assign(base, { kind: "protect", protect: PROTECT[name], target: "self", acc: null });
    if (HEAL_OTHER[name]) return Object.assign(base, { kind: "heal", power: [Math.round(maxHp * (HEAL_OTHER[name] === "party" ? 0.22 : 0.45)), Math.round(maxHp * (HEAL_OTHER[name] === "party" ? 0.28 : 0.55))],
      target: HEAL_OTHER[name], acc: null });
    if (SPECIAL[name]) return Object.assign(base, { kind: "special", special: SPECIAL[name], target: name === "Leech Seed" || name === "Pain Split" ? "one" : name === "Haze" ? "all" : "self" });
    if (STATUS_OF[m.status] || m.volatileStatus === "confusion")
      return Object.assign(base, { kind: "status", status: STATUS_OF[m.status] || "confusion", chance: base.acc == null ? 1 : base.acc, boosts: m.boosts || null });
    if (m.boosts || (m.self && m.self.boosts)) return Object.assign(base, { kind: "boost", boosts: m.boosts || null });
    if (!m.flags?.heal || m.target!=="self") return null;
    return Object.assign(base, { kind: "heal", power: [Math.round(maxHp * 0.45), Math.round(maxHp * 0.55)], target: "self", acc: null });
  }

  function pokemon(record) {
    const {species,level,evs}=record;
    // Omitting IVs would give every stat 31. Pass zeroes and a neutral multiplier.
    const ivs={hp:0,atk:0,def:0,spa:0,spd:0,spe:0};
    const stats=Stats.calcAllStats(species,{level,evs,ivs});
    const abilities={};
    for(const {name} of record.moves){
      const ability=pokemonAbility(name,stats.hp);
      // Field and switching moves have no native target in Ultimax.
      abilities[name]=ability || {name,kind:"boost",target:"self",boosts:{def:1,spd:1},mp:3,adapted:true};
    }
    const maxMp=monMp(species,level);
    return fighter({name:Party.displayName(record),lv:level,trait:record.ability,
      species,form:Party.form(record),shiny:record.shiny,elements:pokemonElements(DEX[species].types),
      resource:"Power Points",maxMp,mp:maxMp,abilities,
      hp:stats.hp,maxHp:stats.hp,str:stats.atk,def:stats.def,int:stats.spa,will:stats.spd,spd:stats.spe});
  }

  function yakuza(name,lv,picture){
    const hp=15+3*lv;
    return fighter({name,lv,picture,resource:"Heat",mp:0,maxMp:100,attackGain:25,
      hp,maxHp:hp,str:6+2*lv,def:5+Math.floor(1.6*lv),int:5+lv,will:5+lv,spd:5+lv,
      elements:["Neutral"],abilities:{
        "Heavy Strike":{name:"Heavy Strike",kind:"phys",power:105,target:"one",element:"Neutral",mp:25},
        "Roundhouse":{name:"Roundhouse",kind:"phys",power:90,target:"all",element:"Neutral",mp:50}
      }});
  }

  // The first four slots fight. Reserves enter in formation order after a knockout.
  function create(members,enemies,opts={}){
    if(!members.length || members.length>8 || !enemies.length || enemies.length>4)
      throw new RangeError("Expected 1–8 party members and 1–4 enemies");
    function fresh(f,side){
      const unit=fighter({...f,side,boosts:{...f.boosts}});
      if(unit.resource==="Heat")unit.mp=0;
      return unit;
    }
    const party=members.map(f=>fresh(f,"ally"));
    const foes=enemies.map(f=>fresh(f,"foe"));
    return {allies:party.slice(0,4),reserve:party.slice(4),foes,turnNo:0,over:null,
      rand:rng(opts.seed ?? Date.now()),practice:!!opts.practice};
  }
  const abilityOf=(f,id)=>Object.hasOwn(f.abilities,id)?f.abilities[id]:null;
  const up = (list) => list.filter((f) => f.hp > 0);
  const tag = (f) => (f.hp > 0 && STATUS_TAG[f.status]) || "";

  const snapshot=f=>({...f,boosts:{...f.boosts}});
  const snap=b=>({allies:b.allies.map(snapshot),foes:b.foes.map(snapshot),reserve:up(b.reserve).length});
  function foeChoice(b,f){
    const targets=up(b.allies);
    const target=targets[Math.floor(b.rand()*targets.length)];
    const ready=Object.values(f.abilities).filter(s=>s.mp<=f.mp && ["phys","magic"].includes(s.kind));
    if(ready.length && b.rand()<0.5)return {act:"ability",ability:ready[0].name,target};
    return {act:"attack",target};
  }
  // Damage, as the Pokémon games work it out: the skill's base power (an attack's ATTACK_POWER), times the user's
  // Strength over the target's Defence for a Physical one, their Intelligence over its Willpower for a Magical one
  // (`magical`), and the user's level: ((2 × level / 5 + 2) × power × A / D) / 50 + 2, then 85-100% of that. An
  // attack's a critical hit one time in 16, half as much again.
  function physical(b, user, target, power, element, magical, attack) {
    const r = b.rand, [atk, def] = magical ? ["int", "will"] : ["str", "def"];
    const A = Math.max(1, stat(user, atk)), D = Math.max(1, stat(target, def));
    let dmg = ((2 * (user.lv || 1) / 5 + 2) * power * A / D) / 50 + 2;
    dmg *= 0.85 + r() * 0.15;
    const crit = !!attack && r() < 1 / 16;
    if (crit) dmg *= 1.5;
    // (Burned: half, a Physical one's.)
    if (user.status === "burn" && !magical) dmg /= 2;
    return finish(b, user, target, dmg, element, crit);
  }
  function finish(b, user, target, dmg, element, crit) {
    if(element !== "Neutral" && user.elements.includes(element)) dmg *= 1.25;
    if (target.defending) dmg /= 2;
    dmg = Math.max(0, Math.round(dmg));
    if (dmg === 0 && crit) dmg = 1;
    // (Enduring: left with 1 health at worst.)
    let endured = false;
    if (target.enduring && target !== user && dmg >= target.hp && target.hp > 0) { dmg = target.hp - 1; endured = true; }
    target.hp = Math.max(0, target.hp - dmg);
    // (Fire thaws the frozen.)
    let thawed = false;
    if (element === "Fire" && target.status === "freeze" && target.hp > 0 && dmg > 0) { target.status = null; thawed = true; }
    return { dmg, crit, endured, thawed };
  }
  function turn(b, choices) {

    if(b.over)throw new Error("Fight already finished");
    if(!Array.isArray(choices))throw new Error("Choose an action for each active fighter");
    if(choices.some((c,i)=>c?.act==="run" && b.allies[i]?.hp>0))choices="run";
    else b.allies.forEach((f,i)=>{
      if(!f.hp)return;
      const c=choices[i];
      if(!["attack","ability","defend"].includes(c?.act))throw new Error("Missing or invalid action");
      if(c.act==="ability"){
        const s=abilityOf(f,c.ability);
        if(!s || s.mp>f.mp)throw new Error("Ability unavailable");
      }
    });
    const steps = [], r = b.rand;
    const say = (text, fx) => steps.push({ text, fx: fx || null, snap: snap(b) });
    const ix = (f) => (f.side === "ally" ? b.allies : b.foes).indexOf(f);
    const down = (f) => say(f.side === "ally" ? f.name + " collapsed!" : f.name + " is beaten!", { kind: "down", side: f.side, i: ix(f) });
    b.turnNo++;
    b.guards = { ally: {}, foe: {} };
    for (const f of b.allies.concat(b.foes)) { f.defending = false; f.protected = null; f.enduring = false; f.flinched = false; f.moved = false; }
    let order;
    if (choices === "run") {
      const mine = up(b.allies).reduce((s, f) => s + stat(f, "spd"), 0) / Math.max(1, up(b.allies).length);
      const theirs = up(b.foes).reduce((s, f) => s + stat(f, "spd"), 0) / Math.max(1, up(b.foes).length);
      if (b.practice || r() < Math.max(0.25, Math.min(0.9, 0.5 + (mine - theirs) / 60))) { say("You got away!", { kind: "run" }); b.over = "ran"; return steps; }
      else say("But you couldn't get away!");
      order = up(b.foes).map((f) => ({ who: f, c: foeChoice(b, f) }));
    } else {
      const acts = [];
      b.allies.forEach((f, i) => { if (f.hp > 0 && choices[i]) acts.push({ who: f, c: choices[i] }); });
      for (const f of up(b.foes)) acts.push({ who: f, c: foeChoice(b, f) });
      for (const a of acts) if (a.c.act === "defend") a.who.defending = true;
      const prio = (a) => { const s = a.c.act === "ability" && abilityOf(a.who, a.c.ability); return (s && s.priority) || 0; };
      order = acts.map((a) => Object.assign(a, { speed: a.c.act === "defend" ? 1e9 : prio(a) * 1e6 + stat(a.who, "spd") }))
        .sort((x, y) => y.speed - x.speed);
    }
    for (const { who, c } of order) {
      if (b.over) break;
      if (who.hp <= 0) continue;
      who.moved = true;
      if (!statusLets(b, who, say)) continue;
      if (who.flinched) { say(who.name + " flinched and couldn't move!"); who.protectChain = 0; continue; }
      if (who.confused) {
        who.confused--;
        if (!who.confused) say(who.name + " snapped out of its confusion!");
        else {
          say(who.name + " is confused!");
          if (r() < 1 / 3) {
            const res = physical(b, who, who, ATTACK_POWER, "Neutral");
            say("It hurt itself in its confusion! (" + res.dmg + ")", { kind: "hit", side: who.side, i: ix(who) });
            if (who.hp === 0) down(who);
            who.protectChain = 0;
            checkOver(b);
            continue;
          }
        }
      }
      act(b, who, c, say);
      checkOver(b);
    }
    // At the end of the turn: poison, bad poison and burns; Leech Seed; Aqua Ring and Ingrain.
    if (!b.over) for (const f of b.allies.concat(b.foes)) {
      if (f.hp <= 0) continue;
      const hurt = (d, text) => {
        d = Math.max(1, Math.floor(d));
        f.hp = Math.max(0, f.hp - d);
        say(f.name + text + " (" + d + ")", { kind: "hit", side: f.side, i: ix(f) });
        if (f.hp === 0) down(f);
        return d;
      };
      if (f.status === "poison") hurt(f.maxHp / 8, " is hurt by the poison!");
      else if (f.status === "toxic") { f.toxic = Math.min(15, (f.toxic || 0) + 1); hurt(f.maxHp * f.toxic / 16, " is hurt by the poison!"); }
      else if (f.status === "burn") hurt(f.maxHp / 16, " is hurt by its burn!");
      if (f.hp > 0 && f.seededBy) {
        const by = f.seededBy;
        const d = hurt(Math.min(f.hp, f.maxHp / 8), "'s health is sapped by Leech Seed!");
        if (by.hp > 0) by.hp = Math.min(by.maxHp, by.hp + d);
      }
      if (f.hp > 0 && f.aquaRing && f.hp < f.maxHp) {
        const before = f.hp;
        f.hp = Math.min(f.maxHp, f.hp + Math.max(1, Math.floor(f.maxHp / 16)));
        say(f.name + " restored a little health. (" + (f.hp - before) + ")", { kind: "heal", side: f.side, i: ix(f) });
      }
    }
    checkOver(b);
    // (The fallen replaced from the reserve.)
    if (!b.over || b.over === "lost") {
      b.allies.forEach((f, i) => {
        if (f.hp > 0) return;
        const j = b.reserve.findIndex((x) => x.hp > 0);
        if (j < 0) return;
        const inn = b.reserve[j]; b.reserve[j] = f; b.allies[i] = inn; inn.defending = false; inn.entered = b.turnNo + 1;
        say(inn.name + " steps in for " + f.name + "!", { kind: "swap", side: "ally", i });
      });
      if (b.over === "lost" && up(b.allies).length) b.over = null;
    }
    checkOver(b);
    if (b.over === "won") say("You won the fight!", { kind: "won" });
    if (b.over === "lost") say("Everyone has fallen...", { kind: "lost" });
    return steps;
  }
  // (Whether `who` can act this turn, for its status: asleep, paralysed or frozen it may not.)
  function statusLets(b, who, say) {
    const r = b.rand;
    if (who.status === "sleep") {
      if (--who.sleepTurns < 0) { who.status = null; say(who.name + " woke up!"); return true; }
      say(who.name + " is fast asleep.", { kind: "status", side: who.side, i: (who.side === "ally" ? b.allies : b.foes).indexOf(who) });
      who.protectChain = 0;
      return false;
    }
    if (who.status === "freeze") {
      if (r() < 0.2) { who.status = null; say(who.name + " thawed out!"); return true; }
      say(who.name + " is frozen solid!");
      who.protectChain = 0;
      return false;
    }
    if (who.status === "paralysis" && r() < 0.25) { say(who.name + " is paralyzed! It can't move!"); who.protectChain = 0; return false; }
    return true;
  }
  function checkOver(b) {
    if (b.over) return;
    if (!up(b.foes).length) b.over = "won";
    else if (!up(b.allies).length && !up(b.reserve || []).length) b.over = "lost";
  }
  function act(b, who, c, say) {
    const r = b.rand, mine = who.side === "ally" ? b.allies : b.foes, theirs = who.side === "ally" ? b.foes : b.allies;
    const ix = (f) => (f.side === "ally" ? b.allies : b.foes).indexOf(f);
    // (A target who's fallen since, or been swapped out: the next one standing.)
    const pickFoe = (t) => { const f = typeof t === "number" ? theirs[t] : t; return f && f.hp > 0 && theirs.includes(f) ? f : up(theirs)[0]; };
    const hitText = (f,res) => f.name + " takes " + (res.dmg || "no") + " damage!";
    const struck = (f, res, text) => {
      say(text + hitText(f, res), { kind: "hit", side: f.side, i: ix(f), crit: res.crit });
      if (res.endured) say(f.name + " endured the hit!");
      if (res.thawed) say(f.name + " thawed out!");
      if (f.hp === 0) say(f.side === "ally" ? f.name + " collapsed!" : f.name + " is beaten!", { kind: "down", side: f.side, i: ix(f) });
    };
    const stage = (f, text, fx) => { if (text) say(text, fx || { kind: f.side === who.side ? "buff" : "status", side: f.side, i: ix(f) }); };
    // (Whether a move at `f` lands: its protection (and what that does back), then the move's accuracy against the
    // stages; s null for an attack.)
    const lands = (f, s, opener) => {
      const g = b.guards[f.side];
      const guarded = f.protected || (s && s.target === "all" && g.wide) || (s && s.priority > 0 && g.quick);
      if (guarded && !(s && s.breaksProtect)) {
        say(opener + f.name + " protected itself!");
        const contact = !s || s.contact;
        if (contact && f.protected === "spikyshield" && who.hp > 0) {
          const d = Math.max(1, Math.floor(who.maxHp / 8)); who.hp = Math.max(0, who.hp - d);
          say(who.name + " was hurt by the spikes! (" + d + ")", { kind: "hit", side: who.side, i: ix(who) });
          if (who.hp === 0) say(who.side === "ally" ? who.name + " collapsed!" : who.name + " is beaten!", { kind: "down", side: who.side, i: ix(who) });
        }
        if (contact && f.protected === "kingsshield") stage(who, boost(who, { atk: -2 }));
        if (contact && f.protected === "obstruct") stage(who, boost(who, { def: -2 }));
        if (contact && f.protected === "silktrap") stage(who, boost(who, { spe: -1 }));
        const bites = { banefulbunker: "poison", burningbulwark: "burn" }[f.protected];
        if (contact && bites && canHave(who, bites)) { inflict(b, who, bites); say(who.name + STATUS_TEXT[bites], { kind: "status", side: who.side, i: ix(who) }); }
        return false;
      }
      // (An attack: 1 in 32 dodged. A move: its accuracy (null: it never misses, but for the stages). A realm
      // skill: never misses, but a status skill works only its chance of the time.)
      let acc = !s ? 31 / 32 : s.acc != null ? s.acc : s.kind === "status" && !(who.species) ? s.chance : null;
      const n = who.boosts.acc - f.boosts.eva;
      if (acc == null) { if (n >= 0) return true; acc = 1; }
      if (r() >= acc * accMult(n)) {
        say(opener + (!s ? f.name + " dodges out of the way!" : s.kind === "status" ? "It doesn't work on " + f.name + "." : who.name + "'s attack missed!"), { kind: "miss", side: f.side, i: ix(f) });
        return false;
      }
      return true;
    };
    // (Protecting again straight after: a third as likely each time.)
    const isProtect = c.act === "ability" && (abilityOf(who, c.ability) || {}).kind === "protect";
    if (!isProtect) who.protectChain = 0;
    if (c.act === "defend") { say(who.name + " is on guard."); return; }
    if (c.act === "attack") {
      const f = pickFoe(c.target);
      if (!f) return;

      if(who.attackGain)who.mp=Math.min(who.maxMp,who.mp+who.attackGain);
      const opener = who.name + " attacks! ";
      if (!lands(f, null, opener)) return;
      const res = physical(b, who, f, ATTACK_POWER, "Neutral", false, true);
      struck(f, res, opener + (res.crit ? "A critical hit! " : ""));
      return;
    }
    const s = abilityOf(who, c.ability);
    who.mp -= s.mp || 0;
    const opener = who.name + " uses " + s.name + "! ";
    if (s.kind === "protect") {
      // (Last to move this turn, there's nothing left to protect from.)
      const last = !b.allies.concat(b.foes).some((f) => f.hp > 0 && !f.moved && f.side !== who.side);
      if (last || r() >= 1 / Math.pow(3, who.protectChain)) { who.protectChain = 0; say(opener + "But it failed!"); return; }
      who.protectChain++;
      if (s.protect === "endure") { who.enduring = true; say(opener + who.name + " braced itself!", { kind: "buff", side: who.side, i: ix(who) }); return; }
      if (s.protect === "wideguard" || s.protect === "quickguard") {
        b.guards[who.side][s.protect === "wideguard" ? "wide" : "quick"] = true;
        say(opener + (s.protect === "wideguard" ? "Wide Guard" : "Quick Guard") + " protects the whole party!", { kind: "buff", side: who.side, i: ix(who) });
        return;
      }
      who.protected = s.protect;
      say(opener + who.name + " protected itself!", { kind: "buff", side: who.side, i: ix(who) });
      return;
    }
    if (s.kind === "heal" && s.target === "party") {
      const amount = () => Math.round((s.power[0] + r() * (s.power[1] - s.power[0])));
      const got = up(mine).map((f) => { const before = f.hp; f.hp = Math.min(f.maxHp, f.hp + amount()); return f.name + " " + (f.hp - before); });
      say(opener + "health back: " + got.join(", ") + ".", { kind: "heal", side: who.side, i: ix(who) });
      return;
    }
    if (s.kind === "heal") {
      const f = s.target === "self" ? who : mine[c.target] || who;
      if (f.hp <= 0) { say(opener + "But " + f.name + " is down!"); return; }
      const before = f.hp;

      const amount = s.power[0] + r() * (s.power[1] - s.power[0]);
      f.hp = Math.min(f.maxHp, f.hp + Math.round(amount));
      say(opener + f.name + " gets " + (f.hp - before) + " health back.", { kind: "heal", side: f.side, i: ix(f) });
      return;
    }
    if (s.kind === "special") { special(b, who, s, c, say, { opener, pickFoe, lands, stage, ix, mine, theirs }); return; }
    if (s.kind === "boost" && s.target === "self") {
      const text = boost(who, s.boosts || s.selfBoosts || {});
      say(opener + text, { kind: "buff", side: who.side, i: ix(who) });
      return;
    }
    const targets = s.target === "all" ? up(theirs) : [pickFoe(c.target)].filter(Boolean);
    if (s.kind === "status" || s.kind === "boost") {
      let first = true;
      for (const f of targets) {
        const head = first ? opener : "";
        first = false;
        if (!lands(f, s, head)) continue;
        if (s.kind === "boost") { say(head + boost(f, s.boosts), { kind: "status", side: f.side, i: ix(f) }); continue; }
        // (Swagger and Flatter: the stat up, then the confusion.)
        if (s.boosts) say(head + boost(f, s.boosts), { kind: "status", side: f.side, i: ix(f) });
        const lead = s.boosts ? "" : head;
        if (!canHave(f, s.status)) { say(lead + "It doesn't work on " + f.name + "."); continue; }
        inflict(b, f, s.status);
        say(lead + f.name + STATUS_TEXT[s.status], { kind: "status", side: f.side, i: ix(f) });
      }
      if (s.selfBoosts) stage(who, boost(who, s.selfBoosts));
      if (s.selfdestruct && who.hp > 0) { who.hp = 0; say(who.side === "ally" ? who.name + " collapsed!" : who.name + " is beaten!", { kind: "down", side: who.side, i: ix(who) }); }
      return;
    }
    // (Fake Out: only on its first turn out.)
    if (s.fakeOut && b.turnNo !== (who.entered || 1)) { say(opener + "But it failed!"); return; }
    let first = true, dealt = 0;
    for (const f of targets) {
      if (f.hp <= 0) continue;
      const head = first ? opener : "";
      first = false;
      if (!lands(f, s, head)) continue;
      const res = physical(b, who, f, s.power, s.element, s.kind === "magic");
      struck(f, res, head);
      dealt += res.dmg;
      // (What else it does: a realm skill's status; a Pokémon move's extras.)
      if (!s.extras && s.status && f.hp > 0 && canHave(f, s.status) && r() < s.chance) { inflict(b, f, s.status); say(f.name + STATUS_TEXT[s.status], { kind: "status", side: f.side, i: ix(f) }); }
      for (const x of s.extras || []) {
        if (r() >= x.chance) continue;
        if (x.selfBoosts && who.hp > 0) stage(who, boost(who, x.selfBoosts));
        if (f.hp <= 0) continue;
        if (x.status && canHave(f, x.status)) { inflict(b, f, x.status); say(f.name + STATUS_TEXT[x.status], { kind: "status", side: f.side, i: ix(f) }); }
        if (x.confusion && canHave(f, "confusion")) { inflict(b, f, "confusion"); say(f.name + STATUS_TEXT.confusion, { kind: "status", side: f.side, i: ix(f) }); }
        if (x.flinch && !f.moved) f.flinched = true;
        if (x.boosts) stage(f, boost(f, x.boosts));
      }
    }
    if (who.hp > 0 && dealt > 0 && s.drain) {
      const before = who.hp;
      who.hp = Math.min(who.maxHp, who.hp + Math.max(1, Math.round(dealt * s.drain)));
      if (who.hp > before) say(who.name + " drained some energy! (" + (who.hp - before) + ")", { kind: "heal", side: who.side, i: ix(who) });
    }
    if (who.hp > 0 && dealt > 0 && s.recoil) {
      const d = Math.max(1, Math.round(dealt * s.recoil));
      who.hp = Math.max(0, who.hp - d);
      say(who.name + " is damaged by the recoil! (" + d + ")", { kind: "hit", side: who.side, i: ix(who) });
      if (who.hp === 0) say(who.side === "ally" ? who.name + " collapsed!" : who.name + " is beaten!", { kind: "down", side: who.side, i: ix(who) });
    }
    if (who.hp > 0 && s.selfBoosts && !first) stage(who, boost(who, s.selfBoosts));
    if (s.selfdestruct && who.hp > 0) { who.hp = 0; say(who.side === "ally" ? who.name + " collapsed!" : who.name + " is beaten!", { kind: "down", side: who.side, i: ix(who) }); }
  }
  // The status moves with ways of their own (SPECIAL).
  function special(b, who, s, c, say, h) {
    const r = b.rand, { opener, ix } = h;
    switch (s.special) {
      case "rest":
        if (who.hp >= who.maxHp || who.status === "sleep") { say(opener + "But it failed!"); return; }
        who.hp = who.maxHp; who.status = "sleep"; who.sleepTurns = 2;
        say(opener + who.name + " slept and became healthy!", { kind: "heal", side: who.side, i: ix(who) });
        return;
      case "haze":
        for (const f of b.allies.concat(b.foes)) f.boosts = { str: 0, def: 0, int: 0, will: 0, spd: 0, acc: 0, eva: 0 };
        say(opener + "All stat changes were eliminated!");
        return;
      case "bellydrum":
        if (who.hp <= Math.floor(who.maxHp / 2) || who.boosts.str >= 6) { say(opener + "But it failed!"); return; }
        who.hp -= Math.floor(who.maxHp / 2); who.boosts.str = 6;
        say(opener + who.name + " cut its own health and maximized its Strength!", { kind: "buff", side: who.side, i: ix(who) });
        return;
      case "aquaring":
        if (who.aquaRing) { say(opener + "But it failed!"); return; }
        who.aquaRing = true;
        say(opener + who.name + " surrounded itself with a veil of water!", { kind: "buff", side: who.side, i: ix(who) });
        return;
      case "refresh":
        if (!who.status) { say(opener + "But it failed!"); return; }
        who.status = null;
        say(opener + who.name + "'s status returned to normal!", { kind: "heal", side: who.side, i: ix(who) });
        return;
      case "healbell":
        for (const f of h.mine) f.status = null;
        say(opener + "Everyone's status returned to normal!", { kind: "heal", side: who.side, i: ix(who) });
        return;
      case "leechseed": {
        const f = h.pickFoe(c.target);
        if (!f || !h.lands(f, s, opener)) return;
        if (f.seededBy || f.elements.includes("Grass")) { say(opener + "It doesn't work on " + f.name + "."); return; }
        f.seededBy = who;
        say(opener + f.name + " was seeded!", { kind: "status", side: f.side, i: ix(f) });
        return;
      }
      case "painsplit": {
        const f = h.pickFoe(c.target);
        if (!f || !h.lands(f, s, opener)) return;
        const avg = Math.floor((who.hp + f.hp) / 2);
        who.hp = Math.min(who.maxHp, avg); f.hp = Math.min(f.maxHp, avg);
        say(opener + "The battlers shared their pain!", { kind: "hit", side: f.side, i: ix(f) });
        return;
      }
    }
    say(opener + "But nothing happened!");
  }

  return {create,turn,pokemon,yakuza,tag,snap,up};
})();
