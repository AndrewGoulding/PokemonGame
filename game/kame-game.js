// Kame Game rules recovered from 850f1773. All balances belong to the duel save.
window.KameGame = (() => {
  "use strict";
  const PRICE = 300;
  const PACK_SETS = ["darkhole", "spellbinding", "redeyes", "darkmagician", "trihorned", "blueeyes", "raigeki", "traphole", "necrofear", "skull", "jinzo"],
    PACK_CARDS = 9, TOKENS_PER_CARD = 3, TOKEN_UP = { c: 20, r: 8, s: 5, u: 3 };
  // (the duelist level each pack's sold from: the weaker Spells', Traps' and monsters' from the start; the rest as you
  // rise, the stronger Spells and Traps with Blue-Eyes White Dragon's)
  const PACK_LEVEL = { darkhole: 1, spellbinding: 1, redeyes: 1, darkmagician: 5, trihorned: 10, raigeki: 15, traphole: 15, blueeyes: 20, necrofear: 25, skull: 30, jinzo: 35 };
  const expToNext = (lv) => 50 + 10 * (lv - 1);
  function duelistLevel(y) {
    let lv = 1, e = y.exp || 0;
    while (lv < 99 && e >= expToNext(lv)) { e -= expToNext(lv); lv++; }
    return { lv, into: e, next: expToNext(lv) };
  }
  const packsSold = (y) => PACK_SETS.filter((k) => duelistLevel(y).lv >= PACK_LEVEL[k]);
  const RARITY_NAME = { c: "Common", r: "Rare", s: "Super Rare", u: "Ultra Rare", x: "Secret Rare" };
  const TOKEN_PACK = { c: 20, r: 3, s: 1, u: 1, x: 1 };
  const rarities = Object.keys(RARITY_NAME);
  const nextRarity = r => Object.hasOwn(TOKEN_UP, r) ? rarities[rarities.indexOf(r) + 1] : undefined;
  const rarityRank = no => -rarities.indexOf(rarityOf(no));
  const rarityOf = (no) => window.YUGIOH_RARITY[no] || "c";
  // (each card's pack, by number: its Duelist Level unlocks trading for it too)
  let packIndex = null;
  function packOf(no) {
    if (!packIndex) {
      packIndex = {};
      for (const k of PACK_SETS) for (const [field, names] of Object.entries(window.YUGIOH_SETS[k]))
        if (Array.isArray(names)) for (const n of names) { const m = window.DuelMonsters.numberOf(n); if (m && !packIndex[m]) packIndex[m] = k; }
    }
    return packIndex[no];
  }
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
    return { name, ask: c.ask, win: name + ": " + c.win, lose: name + ": " + c.lose, nos: boosterDeck(script) };
  }
  const {pullPack} = DuelClub;
  const count = n => Number.isSafeInteger(n) && n>0 ? n : 0;
  const OLD_PACK_ITEMS = ["legend-of-blue-eyes-pack", "metal-raiders-pack", "spell-ruler-pack", "pharaohs-servant-pack", "labyrinth-of-nightmare-pack",
    "ultimate-great-moth-pack", "gate-guardian-pack", "des-gardius-pack", "dark-ruler-ha-des-pack", "gilford-pack", "berserk-dragon-pack",
    "dark-magician-of-chaos-pack", "horus-pack", "blue-eyes-shining-pack", "wicked-dreadroot-pack"];
  function restore(r, raw, oldBag) {
    if (!raw && !oldBag) return;
    raw ||= {};
    if (raw.gotPackTokens) r.gotPackTokens = true;
    if (count(raw.exp)) r.exp = raw.exp;
    if (raw.packTokens!=null) r.packTokens = raw.packTokens;
    if (raw.tokens && typeof raw.tokens==="object") r.tokens = Object.fromEntries(Object.keys(RARITY_NAME)
      .filter(k=>k in raw.tokens).map(k=>[k,count(raw.tokens[k])]));
    // An inventory, even empty, supersedes the legacy Bag after the first migration.
    if (!raw.packs && oldBag) for (const item of OLD_PACK_ITEMS) {
      if (count(oldBag[item])) r.packTokens=(r.packTokens||0)+oldBag[item];
    }
    if (raw.packs || oldBag) {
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
  // Decks share the Trunk and each uses at most three copies across main and side.
  function dismantleExtras(r, confirm=false) {
    const extras=[], earned={};
    let total=0;
    for (const [no, owned] of Object.entries(r.trunk)) {
      const rarity=YUGIOH_RARITY[no];
      if (!Object.hasOwn(RARITY_NAME,rarity) || !count(owned) || owned<=3) continue;
      extras.push(no);
      earned[rarity]=(earned[rarity]||0)+owned-3;
      total+=owned-3;
    }
    if (confirm && total) {
      r.tokens ||= {};
      for (const no of extras) r.trunk[no]=3;
      for (const [rarity,n] of Object.entries(earned)) r.tokens[rarity]=(r.tokens[rarity]||0)+n;
    }
    return {total,earned};
  }
  function exchangeTokens(r, from, n, pack=false) {
    const rates = pack ? TOKEN_PACK : TOKEN_UP;
    if (r.area !== "duel" || !Object.hasOwn(rates, from) || !count(n)) return false;
    const cost = rates[from] * n;
    if (count(r.tokens?.[from]) < cost) return false;
    const wallet = pack ? r : r.tokens, to = pack ? "packTokens" : nextRarity(from);
    const balance = (wallet[to] ?? 0) + n;
    if (!count(balance)) return false;
    r.tokens[from] -= cost;
    wallet[to] = balance;
    return true;
  }
  function buy(r,basket,tokens=false) {
    if (r.area!=="duel" || !basket.length) return false;
    const offered=packsSold(r), packs={...r.packs};
    let total=0;
    for (const {key,n} of basket) {
      if (!offered.includes(key) || !count(n) || (total+=n)>99) return false;
      packs[key]=(packs[key]||0)+n;
      if (!Number.isSafeInteger(packs[key])) return false;
    }
    const currency=tokens?"packTokens":"dp", cost=total*(tokens?1:PRICE);
    if (count(r[currency])<cost) return false;
    r[currency]-=cost;
    r.packs=packs;
    return true;
  }
  function open(r,key,n,rng=Math.random) {
    if (r.area!=="duel" || !PACK_SETS.includes(key) || !count(n) || n>99 || n>count(r.packs?.[key])) return [];
    const ids=[];
    for(let i=0;i<n;i++) for(const name of pullPack(YUGIOH_SETS[key],rng)) ids.push(DuelMonsters.numberOf(name));
    if(!ids.every(no=>no && DuelMonsters.playable(no))) return [];
    r.packs[key]-=n;
    if (!r.packs[key]) delete r.packs[key];
    return ids.map(no=>{
      const isNew=!r.trunk[no];
      r.trunk[no]=(r.trunk[no]||0)+1;
      return {no,isNew};
    });
  }
  function award(r,result,student=false) {
    const was=duelistLevel(r).lv;
    const exp=result.winner===0 ? (student?60:100) : 25;
    r.exp=(r.exp||0)+exp;
    const lv=duelistLevel(r).lv;
    return {exp,was,lv,opened:PACK_SETS.filter(k=>PACK_LEVEL[k]>was && PACK_LEVEL[k]<=lv)};
  }
  return {PRICE,PACK_SETS,PACK_CARDS,TOKENS_PER_CARD,TOKEN_UP,duelistLevel,packsSold,
    TOKEN_PACK,nextRarity,rarityRank,exchangeTokens, RARITY_NAME,rarityOf,packOf,dismantleExtras,classmate,DUEL_DROP,restore,welcome,buy,open,award};
})();
