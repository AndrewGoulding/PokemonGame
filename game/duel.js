// Normal Monster identifiers and stats from this project's former catalog (828f0f65^).
window.QuickDuel = (() => {
  "use strict";
  const cards = {
    3: {name:"Baby Dragon",type:"Dragon",level:3,atk:1200,def:700},
    5: {name:"Feral Imp",type:"Fiend",level:4,atk:1300,def:1400},
    8: {name:"Blackland Fire Dragon",type:"Dragon",level:4,atk:1500,def:800},
    10: {name:"Tyhone",type:"Winged Beast",level:4,atk:1200,def:1400},
    22: {name:"Two-Headed King Rex",type:"Dinosaur",level:4,atk:1600,def:1200},
    34: {name:"Silver Fang",type:"Beast",level:3,atk:1200,def:800},
    43: {name:"Mystic Horseman",type:"Beast",level:4,atk:1300,def:1550},
    46: {name:"Dragon Zombie",type:"Zombie",level:3,atk:1600,def:0},
    55: {name:"Faith Bird",type:"Winged Beast",level:4,atk:1500,def:1100},
    61: {name:"Lord of the Lamp",type:"Fiend",level:4,atk:1400,def:1200},
    78: {name:"Frenzied Panda",type:"Beast",level:4,atk:1200,def:1000},
    84: {name:"Doriado",type:"Spellcaster",level:4,atk:1200,def:1400},
    20: {name:"Battle Ox",type:"Beast-Warrior",level:4,atk:1700,def:1000},
    37: {name:"Giant Soldier of Stone",type:"Rock",level:3,atk:1300,def:2000},
    38: {name:"Axe Raider",type:"Warrior",level:4,atk:1700,def:1150},
    82: {name:"Aqua Madoor",type:"Spellcaster",level:4,atk:1200,def:2000},
  };
  const prizes=[20,37,38,82];
  const all=Object.keys(cards).map(Number);
  function buy(r,id) {
    if (r.area!=="duel" || !prizes.includes(id) || r.trunk[id] || r.dp<100) return false;
    r.dp-=100;
    r.trunk[id]=1;
    return true;
  }
  function shuffle(ids) {
    for (let i=ids.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [ids[i],ids[j]]=[ids[j],ids[i]];
    }
    return ids;
  }
  // One face-up opposing attacker per round. Fight with ATK or counter with DEF.
  function start(r) {
    const deck=shuffle(all.filter(id=>r.trunk[id]));
    if (r.area!=="duel" || deck.length<9) return null;
    return {hand:deck.splice(0,3),deck,foes:shuffle(all.slice()).slice(0,7),lp:1000,rival:1000};
  }
  function play(r,d,index,guard) {
    if (r.area!=="duel" || d.result || !Number.isInteger(index) || !d.hand[index]) return;
    const foe=cards[d.foes.pop()],mine=cards[d.hand[index]];
    const diff=(guard?mine.def:mine.atk)-foe.atk;
    const damage=guard?Math.max(0,diff):diff;
    if (damage>0) d.rival=Math.max(0,d.rival-damage);
    else d.lp=Math.max(0,d.lp+damage);
    d.last=mine.name+(damage>0?" dealt "+damage:damage<0?" took "+(-damage):" • No damage");
    if (!d.lp || !d.rival || !d.foes.length) {
      d.result=d.lp===d.rival?"Draw":d.lp>d.rival?"Victory":"Defeat";
      d.reward=d.result==="Victory"?Math.min(50,Player.MAX_REALM_BALANCE-r.dp):0;
      r.dp+=d.reward;
    } else d.hand[index]=d.deck.pop();
  }
  return {cards,prizes,buy,start,play};
})();

// Bridge the recovered 850f1773 catalog and engine to the hub save.
window.DuelClub = (() => {
  "use strict";
  const C=YUGIOH_CARDS.cards, DM=DuelMonsters;
  const rivals=Object.values(YUGIOH_DUELISTS).filter(f=>Array.isArray(f.deck));
  const packs=Object.keys(YUGIOH_SETS);
  const valid=id=>Number.isInteger(id)&&!!C[id]&&YUGIOH_RARITY[id]!=="-";
  const mainCount=ids=>ids.filter(id=>C[id][2]!=="fusion").length;
  function restore(r,raw) {
    for(const id of YUGIOH_CARDS.retiredAnime||[])if(r.trunk)delete r.trunk[id];
    DuelSkills.restore(r,raw);
    if(!Array.isArray(raw?.decks))return;
    r.decks=Array.from({length:20},(_,i)=>{
      const d=raw.decks[i],used={};
      const clean=(ids,max)=>Array.isArray(ids)?ids.filter(id=>{
        if(!valid(id)||(used[id]||0)>=Math.min(3,r.trunk[id]||0))return false;
        used[id]=(used[id]||0)+1;
        return true;
      }).slice(0,max):[];
      return {name:typeof d?.name==="string"?d.name.slice(0,20):"Deck "+(i+1),
        main:clean(d?.main,80),side:clean(d?.side,15),skill:DuelSkills.regular.find(s=>s.id===d?.skill && DuelSkills.won(r,s))?.id};
    });
    r.deckSlot=Math.max(0,Math.min(19,raw.deckSlot|0));
  }
  function prepare(r) {
    if(!r.decks)restore(r,{decks:[]});
  }
  function gain(r,cards) {
    for(const id of cards)r.trunk[id]=(r.trunk[id]||0)+1;
  }
  const PACK_CARDS=9;
  function pullPack(set, rng) {
    const pick = (a) => a[Math.floor(rng() * a.length)];
    const out = [];
    for (let j = 0; j < PACK_CARDS - 1; j++) out.push(pick(set.common));
    const r = rng();
    out.push(pick(r < 1 / 72 && set.secret.length ? set.secret : r < 1 / 12 && set.ultra.length ? set.ultra : r < 1 / 4 && set.super.length ? set.super : set.rare));
    return out;
  }
  function duelDeck(names) {
    const DM = window.DuelMonsters, C = window.YUGIOH_CARDS.cards;
    const deck=[], counts=new Map();
    let main=0;
    function add(no){
      if(!no || (counts.get(no)||0)>=3)return;
      counts.set(no,(counts.get(no)||0)+1);
      deck.push(no);
      if(C[no][2]!=="fusion")main++;
    }
    for(const name of names){
      const no=DM.numberOf(name);
      if(no && DM.playable(no))add(no);
    }
    // Only top up a short list with legal copies of its own main-deck cards.
    for(let pass=0;pass<2 && main<40;pass++){
      for(const no of counts.keys()){
        if(main>=40)break;
        if(C[no][2]!=="fusion")add(no);
      }
    }
    return deck;
  }
  return {prepare,restore,pullPack,gain,mainCount,rivals,packs,duelDeck};
})();
