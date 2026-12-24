// Universal turn-based combat. Adapted from the pre-828f0f65 Ultimax resolver.
// All changes during combat belong to the encounter, never to native party records.
window.Ultimax = (() => {
  "use strict";
  function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function fighter(f) {
    // Form changes, Soak and Transform can all replace types during a turn.
    return { status: null, boosts: { str: 0, def: 0, int: 0, will: 0, spd: 0, acc: 0, eva: 0 },
      confused: 0, protectChain: 0, ...f,
      get elements() { return pokemonElements(this.types); }
    };
  }

  // ---------- Status conditions ----------
  const STATUS_OF = { slp: "sleep", psn: "poison", tox: "toxic", par: "paralysis", brn: "burn", frz: "freeze" };
  const STATUS_TAG = { sleep: "SLP", poison: "PSN", toxic: "PSN", paralysis: "PAR", burn: "BRN", freeze: "FRZ" };
  const STATUS_IMMUNE = { paralysis: ["Electric"], burn: ["Fire"], freeze: ["Ice"], poison: ["Poison", "Steel"], toxic: ["Poison", "Steel"] };
  const STATUS_TEXT = { sleep: " fell asleep!", poison: " was poisoned!", toxic: " was badly poisoned!", paralysis: " is paralyzed! It may be unable to move!",
    burn: " was burned!", freeze: " was frozen solid!", confusion: " became confused!" };
  // (Whether `f` can be given it: no status already (confusion apart), and not of an element that's immune.)
  const encounters=new WeakMap();
  function canHave(f,key,source){
    const b=encounters.get(f);
    if(b){
      if(E.has(f,"Shields Down")&&f.species==="Minior")return false;
      if(f.types.includes("Grass")&&E.team(b,f).some(t=>t.hp&&E.has(t,"Flower Veil")))return false;
      if(b.sides[f.side].Safeguard||b.terrain==="MistyTerrain"&&E.grounded(b,f))return false;
      if(key==="sleep"&&(b.terrain==="ElectricTerrain"&&E.grounded(b,f)||E.friends(b,f).some(t=>E.has(t,"Sweet Veil"))))return false;
      if(E.has(f,"Leaf Guard")&&E.activeWeather(b)==="SunnyDay")return false;
    }
    const immune={sleep:["Insomnia","Vital Spirit","Sweet Veil"],paralysis:["Limber"],burn:["Water Veil","Water Bubble","Thermal Exchange"],
      freeze:["Magma Armor"],poison:["Immunity","Pastel Veil"],toxic:["Immunity","Pastel Veil"],confusion:["Own Tempo"]};
    if(E.has(f,...(immune[key]||[]),"Purifying Salt","Comatose"))return false;
    return key==="confusion"?!f.confused:!f.status&&((source&&E.has(source,"Corrosion")&&["poison","toxic"].includes(key))||!(STATUS_IMMUNE[key]||[]).some(t=>f.types.includes(t)));
  }
  function inflict(b, f, status, source) {
    if (status === "confusion") { f.confused = 2 + Math.floor(b.rand() * 4); return; }
    f.status = status;
    if (status === "sleep") f.sleepTurns = E.has(f,"Early Bird")?1:1+Math.floor(b.rand()*3);
    if (status === "toxic") f.toxic = 0;
    if(source&&E.has(f,"Synchronize")&&["burn","poison","toxic","paralysis"].includes(status)&&canHave(source,status))
      inflict(b,source,status);
    if(source&&E.has(source,"Poison Puppeteer")&&["poison","toxic"].includes(status))f.confused=3;
  }

  // ---------- Stat stages ----------
  const STAT_OF = { atk: "str", def: "def", spa: "int", spd: "will", spe: "spd", accuracy: "acc", evasion: "eva" };
  const STAT_NAME = { str: "Strength", def: "Defense", int: "Intelligence", will: "Willpower", spd: "Speed", acc: "accuracy", eva: "evasiveness" };
  const stageMult = (n) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
  const accMult = (n) => { n = Math.max(-6, Math.min(6, n)); return n >= 0 ? (3 + n) / 3 : 3 / (3 - n); };
  // (A stat as it is now: its stage, and paralysis halving speed.)
  const stat = (f, k) => f[k] * stageMult((f.boosts && f.boosts[k]) || 0) * (k === "spd" && f.status === "paralysis" ? 0.5 : 1);
  // Stages up or down (Pokémon's names for them: { atk: 2 }); the text of what happened.
  function boost(f, boosts, source) {
    const out = [];
    for (const k in boosts) {
      const s=STAT_OF[k]||k;
      let n=E.has(f,"Contrary")?-boosts[k]:boosts[k];
      if(n<0&&source&&source.side!==f.side){
        const battle=encounters.get(f);
        if(battle&&f.types.includes("Grass")&&E.team(battle,f).some(x=>x.hp&&E.has(x,"Flower Veil")))continue;
        if(battle?.sides[f.side].Mist||E.has(f,"Clear Body","White Smoke","Full Metal Body")||
          s==="str"&&E.has(f,"Hyper Cutter")||s==="def"&&E.has(f,"Big Pecks")||s==="acc"&&E.has(f,"Keen Eye"))continue;
        if(E.has(f,"Defiant"))boost(f,{atk:2});
        if(E.has(f,"Competitive"))boost(f,{spa:2});
      }
      if(!(s in f.boosts))continue;
      if(n>0&&source!==f){
        const b=encounters.get(f);
        if(b)for(const other of E.enemies(b,f))if(E.has(other,"Opportunist"))boost(other,{[k]:n},other);
      }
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
  const TYPE_ELEMENT = {
    Normal: "Neutral", Fighting: "Neutral", Fire: "Fire", Water: "Water", Grass: "Grass", Bug: "Grass",
    Electric: "Electric", Ice: "Ice", Poison: "Venom", Ground: "Earth", Rock: "Earth", Flying: "Air",
    Dragon: "Air", Psychic: "Psychic", Steel: "Steel", Fairy: "Light", Ghost: "Dark", Dark: "Dark"
  };
  // Native equivalents keep Pokémon-specific traits and status rules working.
  const nativeType = element => ({ Neutral: "Normal", Venom: "Poison", Earth: "Ground", Air: "Flying", Light: "Fairy" })[element] || element;
  // Each win implies a resistance in the opposite direction.
  const strengths = {
    Neutral: [], Fire: ["Grass", "Steel"], Water: ["Fire", "Earth"], Grass: ["Water", "Earth"],
    Electric: ["Water", "Air"], Ice: ["Grass", "Air"], Venom: ["Light", "Psychic"],
    Earth: ["Electric", "Steel"], Air: ["Venom", "Fire"], Psychic: ["Electric", "Ice"],
    Steel: ["Light", "Dark"], Light: ["Dark", "Ice"], Dark: ["Psychic", "Venom"]
  };
  const elements = Object.keys(strengths);
  const elementOf = type => TYPE_ELEMENT[type] || (elements.includes(type) ? type : "Neutral");
  function pokemonElements(types) {
    const out = [...new Set(types.map(elementOf))].filter(e => e !== "Neutral");
    return out.length ? out : ["Neutral"];
  }
  function effectiveness(type, defenders) {
    const attack = elementOf(type);
    return pokemonElements(defenders).reduce((factor, defense) => {
      if (attack === "Neutral" || defense === "Neutral") return factor;
      if (attack === defense || strengths[defense].includes(attack)) return factor / 1.5;
      return strengths[attack].includes(defense) ? factor * 1.5 : factor;
    }, 1);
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
  // Preserve the move type for the shared calculator and its Trait hooks.
  function pokemonAbility(name, maxHp) {
    const m = window.MOVES[name];
    if(!m)throw new Error("Unknown move: "+name);
    const element = elementOf(m.type);
    const target = m.target === "self" || m.target === "allySide" || m.target === "allies" || m.target === "adjacentAllyOrSelf" ? "self"
      : /^all/.test(m.target) || m.target === "foeSide" ? "all" : "one";
    const base = { name, type:m.type, mp: moveMp(m), element, target, acc: m.acc == null || m.acc === true ? null : m.acc / 100, priority: m.priority || 0,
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
    if (m.slotCondition || !m.flags?.heal || m.target!=="self") return E.utility(base);
    return Object.assign(base, { kind: "heal", power: [Math.round(maxHp * 0.45), Math.round(maxHp * 0.55)], target: "self", acc: null });
  }

  // Keep the species spread and EVs, on the same health scale as the races.
  function pokemonStats(species,level,evs){
    // Omitting IVs would give every stat 31. Pass zeroes and a neutral multiplier.
    const ivs={hp:0,atk:0,def:0,spa:0,spd:0,spe:0};
    const stats=Stats.calcAllStats(species,{level,evs,ivs});
    if(stats.hp>1)stats.hp=2*stats.hp+10;
    return stats;
  }
  const abilityLimit=20;
  function pokemon(record,names=record.moves.map(m=>m.name)) {
    const {species,level,evs}=record;
    const stats=pokemonStats(species,level,evs);
    const abilities={};
    for(const name of [...new Set(names)].slice(0,abilityLimit)){
      abilities[name]=pokemonAbility(name,stats.hp);
    }
    const maxMp=monMp(species,level);
    return fighter({name:Party.displayName(record),lv:level,trait:record.ability,
      types:Party.types(record),evs:{...evs},gender:record.gender,item:record.item||"",happiness:record.happiness,
      species,form:Party.form(record),shiny:record.shiny,
      resource:"Power Points",maxMp,mp:maxMp,abilities,
      hp:stats.hp,maxHp:stats.hp,str:stats.atk,def:stats.def,int:stats.spa,will:stats.spd,spd:stats.spe});
  }

  function hero(player,lv){
    const race=REALM_RACES[player.race] || REALM_RACES.human;
    const stat=k=>Math.floor(race.base[k]+(lv-1)*race.growth[k]);
    const abilities={};
    for(const skill of race.abilities.filter(s=>s.level<=lv).slice(0,abilityLimit))abilities[skill.name]={...skill};
    const types=race.elements.map(nativeType);
    return fighter({name:player.name,lv,race:race.name,types,abilities,
      resource:race.home==="Dragon World"?"Ki":"MP",mp:stat("mp"),maxMp:stat("mp"),
      hp:stat("hp"),maxHp:stat("hp"),str:stat("str"),def:stat("def"),int:stat("int"),will:stat("wis"),spd:stat("spd")});
  }

  const yakuzaElements = {kiryu:"Fire", majima:"Dark", nishiki:"Neutral"};
  function yakuza(name,lv,picture){
    const element=yakuzaElements[picture || name.toLowerCase()] || "Neutral";
    const hp=15+3*lv;
    return fighter({name,lv,picture,resource:"Heat",mp:0,maxMp:100,attackGain:25,
      hp,maxHp:hp,str:6+2*lv,def:5+Math.floor(1.6*lv),int:5+lv,will:5+lv,spd:5+lv,
      types:element==="Neutral" ? [] : [element],abilities:{
        "Heavy Strike":{name:"Heavy Strike",kind:"phys",power:105,target:"one",element:"Neutral",mp:25},
        "Roundhouse":{name:"Roundhouse",kind:"phys",power:90,target:"all",element:"Neutral",mp:50}
      }});
  }

  // The first four slots fight. Reserves enter in formation order after a knockout.
  function create(members,enemies,opts={}){
    if(!members.length || members.length>8 || !enemies.length || enemies.length>4)
      throw new RangeError("Expected 1–8 party members and 1–4 enemies");
    function fresh(f,side){
      const unit=fighter({...f,side,base:f,entered:1,time:{},abilities:{...f.abilities},boosts:{...f.boosts}});
      if(unit.resource==="Heat")unit.mp=0;
      return unit;
    }
    const party=members.map(f=>fresh(f,"ally"));
    const foes=enemies.map(f=>fresh(f,"foe"));
    const b={allies:party.slice(0,4),reserve:party.slice(4),foes,turnNo:0,over:null,
      field:{},weather:"",terrain:"",sides:{ally:{},foe:{}},opening:[],bench:(opts.bench||[]).map(f=>fresh(f,"foe")),
      rand:rng(opts.seed ?? Math.floor(Math.random()*4294967296)),practice:!!opts.practice};
    // Scheduled reinforcements only join while their summoner is standing.
    if(opts.summons)b.summons=opts.summons.map(({turn,units})=>({turn,units:units.map(f=>fresh(f,"foe"))}));
    for(const f of [...party,...foes,...b.bench])encounters.set(f,b);
    E.refresh(b);
    for(const f of E.all(b).sort((x,y)=>y.spd-x.spd))E.entry(b,f,text=>b.opening.push(text));
    E.refresh(b);
    return b;
  }
  const abilityOf=(f,id)=>Object.hasOwn(f.abilities,id)?f.abilities[id]:null;
  const up = (list) => list.filter((f) => f.hp > 0);
  const tag = (f) => (f.hp > 0 && STATUS_TAG[f.status]) || "";

  const snapshot=f=>({hp:f.hp,mp:f.mp,maxHp:f.maxHp,maxMp:f.maxMp,resource:f.resource,name:f.name,
    species:f.species,shiny:f.shiny,form:f.form,picture:f.picture,status:f.status});
  const snap=b=>({weather:b.weather,terrain:b.terrain,allies:b.allies.map(snapshot),foes:b.foes.map(snapshot),reserve:up(b.reserve).length});
  function foeChoice(b,f){
    const targets=up(b.allies);
    const target=targets[Math.floor(b.rand()*targets.length)];
    const ready=Object.values(f.abilities).filter(s=>E.cost(b,f,s)<=f.mp && !E.blocked(b,f,s) && ["phys","magic"].includes(s.kind));
    if(ready.length && b.rand()<0.5)return {act:"ability",ability:ready[0].name,target};
    return {act:"attack",target};
  }
  const E=UltimaxEffects({fighter,nativeType,elementOf,effectiveness,encounters,boost,inflict,canHave,stat,act,pokemonAbility,pokemonStats});
  function vacancy(b){
    if(b.over||!b.manualReserves||!up(b.reserve).length)return -1;
    return b.allies.findIndex(f=>!f.hp);
  }
  function replace(b,choice){
    const slot=vacancy(b);
    if(slot<0||!Number.isInteger(choice)||!b.reserve[choice]?.hp)throw new Error("Invalid reserve");
    const steps=[];
    const say=(text,fx)=>steps.push({text,fx,snap:snap(b)});
    E.switchIn(b,b.allies[slot],"",say,choice);
    checkOver(b);
    if(b.over==="lost")say("Everyone has fallen...");
    return steps;
  }
  function turn(b, choices) {
    if(vacancy(b)>=0)throw new Error("Choose a reserve first");

    if(b.over)throw new Error("Fight already finished");
    if(!Array.isArray(choices))throw new Error("Choose an action for each active fighter");
    if(choices.some((c,i)=>c?.act==="run" && b.allies[i]?.hp>0))choices="run";
    else b.allies.forEach((f,i)=>{
      if(!f.hp)return;
      const c=choices[i];
      if(c?.act==="item"&&b.useItem) return;
      if(!["attack","ability","defend"].includes(c?.act))throw new Error("Missing or invalid action");
      if(c.act==="ability"){
        const s=abilityOf(f,c.ability);
        if(!s || E.cost(b,f,s)>f.mp)throw new Error("Ability unavailable");
      }
    });
    const steps = [], r = b.rand;
    const say = (text, fx) => steps.push({ text, fx: fx || null, snap: snap(b) });
    const ix = (f) => (f.side === "ally" ? b.allies : b.foes).indexOf(f);
    const down = (f) => say(f.side === "ally" ? f.name + " collapsed!" : f.name + " is beaten!", { kind: "down", side: f.side, i: ix(f) });
    for(const text of b.opening.splice(0))say(text);
    b.turnNo++;
    const wave=b.summons?.find(w=>w.turn===b.turnNo);
    if(wave&&b.foes[0].hp){
      for(const unit of wave.units){
        const free=b.foes.findIndex(f=>!f.hp);
        if(free<0&&b.foes.length===4)break;
        unit.entered=b.turnNo;
        encounters.set(unit,b);
        if(free<0)b.foes.push(unit);
        else b.foes[free]=unit;
        E.refresh(b);
        say(b.foes[0].name+" called a "+unit.name+"!");
        E.entry(b,unit,say);
      }
    }
    b.guards = { ally: {}, foe: {} };
    for (const f of b.allies.concat(b.foes)) { f.defending = false; f.protected = null; f.enduring = false; f.flinched = false; f.moved = false; f.taken=0; }
    let order;
    if (choices === "run") {
      const mine = up(b.allies).reduce((s, f) => s + stat(f, "spd"), 0) / Math.max(1, up(b.allies).length);
      const theirs = up(b.foes).reduce((s, f) => s + stat(f, "spd"), 0) / Math.max(1, up(b.foes).length);
      if (b.practice || up(b.allies).some(f=>E.has(f,"Run Away")) || (!up(b.allies).some(f=>E.trapped(b,f)) && r() < Math.max(0.25, Math.min(0.9, 0.5 + (mine - theirs) / 60)))) { say("You got away!", { kind: "run" }); b.over = "ran"; return steps; }
      else say("But you couldn't get away!");
      order = up(b.foes).map((f) => ({ who: f, c: foeChoice(b, f) }));
    } else {
      const acts = [];
      b.allies.forEach((f, i) => { if (f.hp > 0 && choices[i]) acts.push({ who: f, c: {...choices[i]} }); });
      for (const f of up(b.foes)) acts.push({ who: f, c: foeChoice(b, f) });
      for (const a of acts) if (a.c.act === "defend") a.who.defending = true;
      const prio = (a) => { const s = a.c.act === "ability" && abilityOf(a.who, a.c.ability); return E.priority(a.who,s); };
      order = acts.map((a) => Object.assign(a, { speed: a.c.act === "defend" ? 1e9 : prio(a) * 1e6 + E.speed(b,a.who) + (E.has(a.who,"Quick Draw")&&a.c.act!=="defend"&&r()<.3?1e5:0) }))
        .sort((x, y) => y.speed - x.speed);
    }
    b.queue=order;
    while(b.queue.length){
      const {who,c}=b.queue.shift();
      if (b.over) break;
      if(who.hp<=0||!E.team(b,who).includes(who))continue;
      E.refresh(b);
      who.moved = true;
      who.bond=who.grudge=false;
      if(!E.before(b,who,c,say)){checkOver(b);continue;}
      if(who.status==="sleep"&&c.ability==="Sleep Talk"){
        if(--who.sleepTurns<0)who.status=null;
      }else if(!statusLets(b,who,say))continue;
      if (who.flinched) { if(E.has(who,"Steadfast"))boost(who,{spe:1}); say(who.name + " flinched and couldn't move!"); who.protectChain = 0; continue; }
      if (who.confused) {
        who.confused--;
        if (!who.confused) say(who.name + " snapped out of its confusion!");
        else {
          say(who.name + " is confused!");
          if (r() < 1 / 3) {
            const res={dmg:Math.max(1,Math.round((2*who.lv/5+2)*.8*stat(who,"str")/stat(who,"def")+2))};
            who.hp=Math.max(0,who.hp-res.dmg);
            say("It hurt itself in its confusion! (" + res.dmg + ")", { kind: "hit", side: who.side, i: ix(who) });
            if (who.hp === 0) down(who);
            who.protectChain = 0;
            checkOver(b);
            continue;
          }
        }
      }
      if(c.act==="item"){
        who.protectChain=0;
        say(b.useItem(who,c.item)?who.name+" used "+c.item+"!":"That item could not be used.");
        continue;
      }
      act(b,who,c,say);
      if(who.last)b.previous=who.last;
      if(who.last&&MOVES[who.last.name]?.flags?.dance){
        for(const dancer of E.all(b))if(dancer!==who&&E.has(dancer,"Dancer"))
          act(b,dancer,{act:"ability",called:who.last},say);
      }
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
      if(E.has(f,"Poison Heal")&&["poison","toxic"].includes(f.status))E.heal(f,f.maxHp/8);
      else if(E.has(f,"Magic Guard")){ /* No residual damage. */ }
      else if (f.status === "poison") hurt(f.maxHp / 8, " is hurt by the poison!");
      else if (f.status === "toxic") { f.toxic = Math.min(15, (f.toxic || 0) + 1); hurt(f.maxHp * f.toxic / 16, " is hurt by the poison!"); }
      else if (f.status === "burn") hurt(f.maxHp / 16, " is hurt by its burn!");
      if (f.hp > 0 && f.seededBy&&!E.has(f,"Magic Guard")) {
        const by = f.seededBy;
        const d = hurt(Math.min(f.hp, f.maxHp / 8), "'s health is sapped by Leech Seed!");
        if (by.hp > 0) by.hp = Math.min(by.maxHp, by.hp + d);
      }
      if (f.hp > 0 && f.aquaRing && !f.time.healBlock && f.hp < f.maxHp) {
        const before = f.hp;
        f.hp = Math.min(f.maxHp, f.hp + Math.max(1, Math.floor(f.maxHp / 16)));
        say(f.name + " restored a little health. (" + (f.hp - before) + ")", { kind: "heal", side: f.side, i: ix(f) });
      }
    }
    if(!b.over)E.end(b,say);
    E.refresh(b);
    if(!b.over){
      for(const [line,reserve] of [[b.allies,b.reserve],[b.foes,b.bench]]){
        if(line===b.allies&&b.manualReserves)continue;
        for(let i=0;i<line.length;i++){
          while(!line[i].hp&&up(reserve).length){
            E.switchIn(b,line[i],"",say);
            encounters.set(line[i],b);
          }
        }
      }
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
    if (!up(b.foes).length&&!up(b.bench).length) b.over = "won";
    else if (!up(b.allies).length && !up(b.reserve || []).length) b.over = "lost";
  }
  function act(b, who, c, say) {
    const r = b.rand, mine = who.side === "ally" ? b.allies : b.foes, theirs = who.side === "ally" ? b.foes : b.allies;
    const ix = (f) => (f.side === "ally" ? b.allies : b.foes).indexOf(f);
    // (A target who's fallen since, or been swapped out: the next one standing.)
    const pickFoe = (t) => {
      const move=c.called||who.abilities[c.ability];
      if(move?.target==="all")return up(theirs)[0];
      if(!E.has(who,"Stalwart","Propeller Tail")){
        const lure=up(theirs).find(x=>x.redirect&&(x.redirect!=="Rage Powder"||!who.types.includes("Grass")&&!E.has(who,"Overcoat")));
        if(lure)return lure;
        const rod=up(theirs).find(x=>move?.type==="Electric"&&E.has(x,"Lightning Rod")||move?.type==="Water"&&E.has(x,"Storm Drain"));
        if(rod)return rod;
      }
 const f = typeof t === "number" ? theirs[t] : t; return f && f.hp > 0 && theirs.includes(f) ? f : up(theirs)[0]; };
    const hitText = (f,res) => f.name + " takes " + (res.dmg || "no") + " damage!" +
      (res.multiplier === 1 ? "" : " (" + Number(res.multiplier.toFixed(2)) + "×)");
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
      const stop=E.intercept(b,who,f,s);
      if(stop){say(opener+stop+" blocked it!");return false;}
      const g = b.guards[f.side];
      const guarded = f.protected || (s && s.target === "all" && g.wide) || (s && s.priority > 0 && g.quick);
      if (guarded && !(s && s.breaksProtect) && !((!s||s.contact)&&E.has(who,"Unseen Fist","Piercing Drill"))) {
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
      const n=who.boosts.acc-(f.identified||f.miracle||E.has(who,"Keen Eye")?0:f.boosts.eva);
      if (acc == null) { if (n >= 0) return true; acc = 1; }
      if (r() >= E.accuracy(b,who,f,s,acc*accMult(n))) {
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
      const res=E.damage(b,who,f,null,say);if(!res)return;
      struck(f, res, opener + (res.crit ? "A critical hit! " : ""));
      E.hit(b,who,f,null,res,say);
      return;
    }
    const s=c.called||abilityOf(who,c.ability);
    if(!c.called)who.mp-=E.cost(b,who,s);
    who.last=s;
    const flags=MOVES[s.name]?.flags||{};
    const thief=flags.snatch&&up(theirs).find(x=>x.snatch);
    const mirror=flags.reflectable&&s.target==="one"&&pickFoe(c.target);
    if(!c.called&&(thief||mirror&&(mirror.coat||E.has(mirror,"Magic Bounce")))){
      const user=thief||mirror;user.snatch=false;
      say(user.name+" turned "+s.name+" around!");
      return act(b,user,{act:"ability",called:s,target:who},say);
    }
    const opener = who.name + " uses " + s.name + "! ";
    if(s.kind==="utility")return E.use(b,who,s,c,say,{lands,pickFoe,opener});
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
    if(s.name==="Swallow"){
      if(!who.stockpile)return say(opener+"But it failed!");
      E.heal(who,who.maxHp*[0,.25,.5,1][who.stockpile]);
      E.release(who);return say(opener+who.name+" restored health!");
    }
    if(s.name==="Spit Up"&&!who.stockpile)return say(opener+"But it failed!");
    if (s.kind === "heal" && s.target === "party") {
      const amount = () => Math.round((s.power[0] + r() * (s.power[1] - s.power[0])));
      const got = up(mine).map((f) => { const before = f.hp; E.heal(f,amount()); return f.name + " " + (f.hp - before); });
      say(opener + "health back: " + got.join(", ") + ".", { kind: "heal", side: who.side, i: ix(who) });
      return;
    }
    if (s.kind === "heal") {
      const f = s.target === "self" ? who : mine[c.target] || who;
      if (f.hp <= 0) { say(opener + "But " + f.name + " is down!"); return; }
      const before = f.hp;

      const amount = s.power[0] + r() * (s.power[1] - s.power[0]);
      E.heal(f,Math.round(amount));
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
        if (s.kind === "boost") { say(head + boost(f,s.boosts,who), { kind: "status", side: f.side, i: ix(f) }); continue; }
        // (Swagger and Flatter: the stat up, then the confusion.)
        if (s.boosts) say(head + boost(f,s.boosts,who), { kind: "status", side: f.side, i: ix(f) });
        const lead = s.boosts ? "" : head;
        if (!canHave(f,s.status,who)) { say(lead + "It doesn't work on " + f.name + "."); continue; }
        inflict(b, f, s.status,who);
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
      const res=E.damage(b,who,f,s,say);
      if(!res)continue;
      struck(f, res, head);
      E.hit(b,who,f,s,res,say);
      dealt += res.dmg;
      if(E.has(f,"Shield Dust")||E.has(who,"Sheer Force"))continue;
      // (What else it does: a realm skill's status; a Pokémon move's extras.)
      if (!s.extras && s.status && f.hp > 0 && canHave(f,s.status,who) && r() < s.chance) { inflict(b, f, s.status,who); say(f.name + STATUS_TEXT[s.status], { kind: "status", side: f.side, i: ix(f) }); }
      for (const x of s.extras || []) {
        if (r() >= x.chance*(E.has(who,"Serene Grace")?2:1)) continue;
        if (x.selfBoosts && who.hp > 0) stage(who, boost(who, x.selfBoosts));
        if (f.hp <= 0) continue;
        if (x.status && canHave(f,x.status,who)) { inflict(b, f, x.status,who); say(f.name + STATUS_TEXT[x.status], { kind: "status", side: f.side, i: ix(f) }); }
        if (x.confusion && canHave(f, "confusion")) { inflict(b, f, "confusion"); say(f.name + STATUS_TEXT.confusion, { kind: "status", side: f.side, i: ix(f) }); }
        if (x.flinch && !f.moved&&!E.has(f,"Inner Focus")) f.flinched = true;
        if (x.boosts) stage(f, boost(f,x.boosts,who));
      }
    }
    if(s.name==="Spit Up")E.release(who);
    if (who.hp > 0 && dealt > 0 && s.drain && targets.some(t=>E.has(t,"Liquid Ooze"))) who.hp=Math.max(0,who.hp-Math.ceil(dealt*s.drain));
    else if (who.hp > 0 && dealt > 0 && s.drain&&!who.time.healBlock) {
      const before = who.hp;
      who.hp = Math.min(who.maxHp, who.hp + Math.max(1, Math.round(dealt * s.drain)));
      if (who.hp > before) say(who.name + " drained some energy! (" + (who.hp - before) + ")", { kind: "heal", side: who.side, i: ix(who) });
    }
    if (who.hp > 0 && dealt > 0 && s.recoil&&!E.has(who,"Rock Head","RockHead","Magic Guard")) {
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
        if (who.hp >= who.maxHp || who.status === "sleep" || E.has(who,"Insomnia","Vital Spirit")) { say(opener + "But it failed!"); return; }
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
        if (f.seededBy || f.types.includes("Grass")) { say(opener + "It doesn't work on " + f.name + "."); return; }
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

  return {fighter,elements,elementOf,effectiveness,abilityLimit,create,turn,vacancy,replace,pokemon,hero,yakuza,tag,snap,up,cost:E.cost,blocked:E.blocked};
})();
