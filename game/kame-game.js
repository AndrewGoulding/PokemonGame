// Kame Game rules recovered from 850f1773. All balances belong to the duel save.
window.KameGame = (() => {
  "use strict";
  const PRICE = window.YUGIOH_SETS.darkhole.price;
  const PACK_SETS = Object.keys(window.YUGIOH_SETS);
  const PACK_CARDS = 9, PACK_DROP = 0.05;
  const packLevel = key => window.YUGIOH_SETS[key].level;
  const packPrice = (key,tokens=false,p) => tokens ? 1 : Barter.buy(p,window.YUGIOH_SETS[key].price);
  const packIds = {};
  for (const [id,key] of Object.entries(window.YUGIOH_CARDS.packById)) (packIds[key] ||= []).push(Number(id));
  function completion(y,key) {
    const ids=packIds[key];
    let unique=0, copies=0;
    for(const id of ids){
      const owned=y.trunk?.[id] || 0;
      if(owned>0){unique++; copies+=Math.min(3,owned);}
    }
    return {unique,copies,total:ids.length};
  }
  const expToNext = (lv) => 50 + 10 * (lv - 1);
  function duelistLevel(y) {
    let lv = 1, e = y.exp || 0;
    while (lv < 99 && e >= expToNext(lv)) { e -= expToNext(lv); lv++; }
    return { lv, into: e, next: expToNext(lv) };
  }
  function packsSold(y) {
    const {lv} = duelistLevel(y);
    return PACK_SETS.filter(k => lv >= packLevel(k)).sort((a,b)=>packLevel(a)-packLevel(b));
  }
  const RARITY_NAME = { c: "Common", r: "Rare", s: "Super Rare", u: "Ultra Rare", x: "Secret Rare" };
  const SELL_DP = { c: 5, r: 20, s: 50, u: 100, x: 150 };
  const rarities = Object.keys(RARITY_NAME);
  const rarityRank = no => -rarities.indexOf(rarityOf(no));
  const rarityOf = (no) => window.YUGIOH_RARITY[no] || "c";
  const packOf = no => window.YUGIOH_CARDS.packById[no];
  function boosterDeck(seedText) {
    let h = 2166136261;
    for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const rng = () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const DM = window.DuelMonsters, C = window.YUGIOH_CARDS.cards, S = window.YUGIOH_SETS;
    const pulled = [];
    for (const key of ["redeyes", "redeyes", "redeyes", "redeyes", "darkhole", "spellbinding"]) pulled.push(...pullPack(S[key], rng));
    // (more Commons, to fill the deck with if the packs come up short)
    for (let k = 0; k < 30; k++) { const s = S[k % 6 < 4 ? "redeyes" : k % 6 === 4 ? "darkhole" : "spellbinding"]; pulled.push(s.common[Math.floor(rng() * s.common.length)]); }
    const R = window.YUGIOH_RARITY;
    const nos = pulled.map((n) => DM.numberOf(n)).filter((no) => no && C[no] && DM.playable(no) && "cr".includes(R[no]) && C[no][2] !== "fusion");
    const count = {}, deck = [];
    const lv = (no) => C[no][5] || 0;
    const isMon = (no) => ["normal", "effect", "ritual"].includes(C[no][2]) && !(DM.effectOf(no) || {}).specialOnly;
    const take = (no) => { if ((count[no] || 0) >= 3 || deck.length >= 40) return false; count[no] = (count[no] || 0) + 1; deck.push(no); return true; };
    // (the monsters as they came, Commons that need no Tribute, 700 ATK and 900 DEF at most; then the Spells and Traps,
    // and more monsters to make 40)
    const weak = (no) => isMon(no) && lv(no) <= 4 && R[no] === "c" && C[no][6] <= 700 && C[no][7] <= 900;
    for (const no of nos.filter(weak)) { if (deck.length >= 24) break; take(no); }
    for (const no of nos.filter((no) => !isMon(no))) take(no);
    for (const no of nos.filter(weak)) take(no);
    return deck;
  }
  // (how likely each card of their deck is to be a prize, by its rarity)
  const DUEL_DROP = { c: 30, r: 10, s: 4, u: 2, x: 1 };
  function classmate(script) {
    const c = window.YUGIOH_DUELISTS.classmates, name = c.name;
    return { studentId:script, name, ask: c.ask, win: name + ": " + c.win, lose: name + ": " + c.lose, nos: boosterDeck(script) };
  }
  const isClassmate = script => /^DominoHigh_Person([0-9]|1[01])$/.test(script);
  const opponentDeck = opponent => opponent.nos || DuelClub.duelDeck(opponent.deck);
  let sourceIndex;
  function sources(no) {
    if (!sourceIndex) {
      const index = new Map();
      function entry(id) {
        if (!index.has(id)) index.set(id, {packs: [], duelists: []});
        return index.get(id);
      }
      for (const key of PACK_SETS) {
        const set = window.YUGIOH_SETS[key];
        const names = [...set.common, ...set.rare, ...set.super, ...set.ultra, ...set.secret];
        for (const name of new Set(names)) entry(DuelMonsters.numberOf(name)).packs.push(key);
      }
      function addOpponent(opponent, label) {
        for (const id of new Set(opponentDeck(opponent))) entry(id).duelists.push(label);
      }
      for (const rival of DuelClub.rivals) addOpponent(rival, rival.name);
      // Only students actually placed at Domino High can award cards.
      const locations = {DH_00:"entrance", DH_01:"hall", DH_02:"classroom"};
      for (const [map, location] of Object.entries(locations)) {
        for (const {script} of window.WORLD_MAPS?.[map]?.people || []) {
          if (isClassmate(script)) addOpponent(classmate(script), "Student (" + location + ")");
        }
      }
      sourceIndex = index;
    }
    return sourceIndex.get(Number(no)) || {packs: [], duelists: []};
  }
  const {pullPack} = DuelClub;
  const count = n => Number.isSafeInteger(n) && n>0 ? n : 0;
  const OLD_PACK_ITEMS = ["legend-of-blue-eyes-pack", "metal-raiders-pack", "spell-ruler-pack", "pharaohs-servant-pack", "labyrinth-of-nightmare-pack",
    "ultimate-great-moth-pack", "gate-guardian-pack", "des-gardius-pack", "dark-ruler-ha-des-pack", "gilford-pack", "berserk-dragon-pack",
    "dark-magician-of-chaos-pack", "horus-pack", "blue-eyes-shining-pack", "wicked-dreadroot-pack"];
  // One token replaces each unopened pack whose set was retired. The seven
  // surviving keys still open directly, once the new level is reached.
  const retired = {
    insect:"insect", harpie:"harpie", trihorned:"tri-horned-dragon", ocean:"ocean",
    fusion:"fusion", raigeki:"raigeki", traphole:"trap-hole", gate:"gate",
    sanctuary:"sanctuary", toon:"toon", vampire:"vampire", necrofear:"dark-necrofear",
    warrior:"warrior", skull:"summoned-skull", valley:"valley", jinzo:"jinzo",
    exodia:"exodia", memories:"duel-memories"
  };
  function restore(r, raw, oldBag) {
    if (!raw && !oldBag) return;
    raw ||= {};
    if (raw.gotPackTokens) r.gotPackTokens = true;
    if (count(raw.exp)) r.exp = raw.exp;
    if (raw.packTokens!=null) r.packTokens = count(raw.packTokens);
    // Preserve old tokens' pack purchasing power once. Never serialize the old wallet.
    if (raw.tokens && typeof raw.tokens === "object") {
      for (const [rarity, value] of Object.entries({c:15,r:100,s:300,u:300,x:300}))
        r.dp = Math.min(Player.MAX_MONEY, r.dp + count(raw.tokens[rarity])*value);
    }
    // An inventory, even empty, supersedes the legacy Bag after the first migration.
    if (!raw.packs && oldBag) for (const item of OLD_PACK_ITEMS) {
      if (count(oldBag[item])) r.packTokens=(r.packTokens||0)+oldBag[item];
    }
    if (raw.packs || oldBag) {
      for (const [key,item] of Object.entries(retired)) {
        const n=count(raw.packs ? raw.packs[key] : oldBag[item+"-pack"]);
        if (n) r.packTokens=Math.min(Number.MAX_SAFE_INTEGER,(r.packTokens||0)+n);
      }
      r.packs = {};
      for (const k of PACK_SETS) {
        const n = raw.packs ? count(raw.packs[k]) : count(oldBag[YUGIOH_SETS[k].item]);
        if (n) r.packs[k]=n;
      }
    }
  }
  function welcome(r) {
    if (r.gotPackTokens) return false;
    r.gotPackTokens=true;
    r.packTokens=(r.packTokens||0)+10;
    return true;
  }
  // A single copy can be shared by multiple saved decks.
  function available(r, no) {
    const used = Math.max(0, ...(r.decks || []).map(d =>
      d.main.filter(id => id === no).length + d.side.filter(id => id === no).length));
    return Math.max(0, count(r.trunk[no]) - used);
  }
  function sell(r, no, n,p) {
    if (r.area !== "duel" || !count(no) || !count(n) || n > available(r,no)) return 0;
    const dp = Barter.sell(p,SELL_DP[YUGIOH_RARITY[no]]) * n;
    if (!count(dp) || r.dp + dp > Player.MAX_MONEY) return 0;
    r.trunk[no] -= n;
    if (!r.trunk[no]) delete r.trunk[no];
    r.dp += dp;
    Barter.earn(p,n,dp);
    return dp;
  }
  function sellExtras(r,p) {
    if (r.area !== "duel") return null;
    let total = 0, dp = 0;
    const sales = [];
    for (const [id, owned] of Object.entries(r.trunk)) {
      const no = Number(id), price = Barter.sell(p,SELL_DP[YUGIOH_RARITY[no]]);
      if (!price || count(owned) <= 3) continue;
      const n = Math.min(owned - 3, available(r,no));
      sales.push([no,n,price]);
      total += n;
      dp += price*n;
    }
    // Keep every copy if the wallet cannot accept the full payment.
    if (r.dp + dp > Player.MAX_MONEY) return null;
    for (const [no,n] of sales) r.trunk[no] -= n;
    r.dp += dp;
    for(const [,n,price] of sales)Barter.earn(p,n,n*price);
    return {total,dp};
  }
  const packSellPrice = (key,p) => Barter.sell(p,Math.floor(packPrice(key)/2));
  function sellPacks(r,key,n,p) {
    if (r.area!=="duel" || !PACK_SETS.includes(key) || !count(n) || n>count(r.packs?.[key])) return 0;
    const dp=packSellPrice(key,p)*n;
    if (!count(dp) || r.dp+dp>Player.MAX_MONEY) return 0;
    r.packs[key]-=n;
    if (!r.packs[key]) delete r.packs[key];
    r.dp+=dp;
    Barter.earn(p,n,dp);
    return dp;
  }
  function buy(r,basket,tokens=false,p) {
    if (r.area!=="duel" || !basket.length) return false;
    const offered=packsSold(r), packs={...r.packs};
    let total=0, cost=0;
    for (const {key,n} of basket) {
      if (!offered.includes(key) || !count(n) || (total+=n)>99) return false;
      cost+=n*packPrice(key,tokens,p);
      packs[key]=(packs[key]||0)+n;
      if (!Number.isSafeInteger(packs[key])) return false;
    }
    const currency=tokens?"packTokens":"dp";
    if (count(r[currency])<cost) return false;
    r[currency]-=cost;
    r.packs=packs;
    if(!tokens)Barter.earn(p,total,cost);
    return true;
  }
  function rollPacks(trunk,key,n,rng=Math.random) {
    // Roll the usual nine slots first. Only replace fourth or later copies,
    // within their original rarity. Track pending pulls without mutating the
    // save until the whole batch has passed validation.
    const ids=[], owned={...trunk}, pools={};
    for(const id of packIds[key]){
      const rank=rarityOf(id);
      (pools[rank] ||= []).push(id);
    }
    for(let i=0;i<n;i++) for(const name of pullPack(YUGIOH_SETS[key],rng)){
      let id=DuelMonsters.numberOf(name);
      if(owned[id]>=3 && rng()<0.5){
        const pool=pools[rarityOf(id)];
        const missing=pool.filter(no=>!owned[no]);
        const choices=missing.length ? missing : pool.filter(no=>owned[no]<3);
        if(choices.length) id=choices[Math.floor(rng()*choices.length)];
      }
      ids.push(id);
      owned[id]=(owned[id]||0)+1;
    }
    return ids;
  }
  function open(r,key,n,rng=Math.random) {
    if (r.area!=="duel" || !packsSold(r).includes(key) || !count(n) || n>99 || n>count(r.packs?.[key])) return [];
    const ids=rollPacks(r.trunk,key,n,rng);
    if(!ids.every(no=>no && DuelMonsters.playable(no))) return [];
    r.packs[key]-=n;
    if (!r.packs[key]) delete r.packs[key];
    return ids.map(no=>{
      const isNew=!r.trunk[no];
      r.trunk[no]=(r.trunk[no]||0)+1;
      return {no,isNew};
    });
  }
  // Best-of-three pays prizes once, but each decided game earns EXP.
  function duelExp(result,win=100,loss=25){
    // Standalone draws earn the same participation XP as a loss.
    // Arena draws are replayed and do not enter the best-of-three score.
    if(!result.matchScore)return result.winner===0 ? win : loss;
    const [wins,losses]=result.matchScore;
    return wins*win+losses*loss;
  }
  function award(r,result,student=false,rng=Math.random) {
    const packToken = result.winner === 0 && rng() < PACK_DROP && count(r.packTokens) < Number.MAX_SAFE_INTEGER;
    if (packToken) r.packTokens = count(r.packTokens) + 1;
    return {...addExp(r,duelExp(result,student?60:100)),packToken};
  }
  function addExp(r,exp){
    const was=duelistLevel(r).lv;
    r.exp=(r.exp||0)+exp;
    const lv=duelistLevel(r).lv;
    return {exp,was,lv,opened:PACK_SETS.filter(k=>packLevel(k)>was && packLevel(k)<=lv)};
  }
  return {PRICE,completion,packPrice,PACK_SETS,PACK_CARDS,SELL_DP,PACK_DROP,duelistLevel,packsSold,
    rarityRank,available,sell,sellExtras,packSellPrice,sellPacks,RARITY_NAME,rarityOf,packOf,classmate,isClassmate,opponentDeck,sources,DUEL_DROP,restore,welcome,buy,rollPacks,open,award,addExp,duelExp};
})();
