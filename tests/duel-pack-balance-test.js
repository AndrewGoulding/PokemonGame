"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/duel-cards");
require("../data/duel-anime");
require("../data/duel-manga");
require("../data/duel-video-games");
require("../data/duel-toei");
require("../data/duel-game-prints");
require("../game/duel-engine");
require("../game/duel-anime");
require("../game/duel-manga");
require("../game/duel-video-games");
require("../game/duel");
require("../game/barter");
require("../game/kame-game");

const DM=DuelMonsters, cards=YUGIOH_CARDS.cards;
const tiers=["common","rare","super","ultra","secret"];
const seen=new Set();
const unlocks={redeyes:1,darkhole:2,spellbinding:3,darkmagician:5,greed:8,mirrorforce:10,blueeyes:15,chaos:20,slifer:25};
const sizes=[287,289,289,288,288,289,288,288,284];
const commonSizes=[163,162,162,162,162,162,160,162,159];
const prices=[150,200,250,300,400,550,700,850,1000];
assert.deepEqual(KameGame.PACK_SETS,Object.keys(unlocks));
assert.deepEqual(Object.values(YUGIOH_SETS).map(s=>s.name),
  ["Kuriboh","Time Wizard","Harpie Lady Sisters","Dark Magician","Silent Swordsman LV7","Valkyrion the Magna Warrior","Blue-Eyes White Dragon","Dragon Master Knight","Exodia the Forbidden One"]);
assert.equal(KameGame.PRICE,150);
assert.equal(KameGame.PACK_CARDS,9);
const levels=[...new Set(Object.values(unlocks))].sort((a,b)=>a-b);
for(const key of KameGame.PACK_SETS){
  const set=YUGIOH_SETS[key];
  const lv=unlocks[key], exp=(lv-1)*(50+5*(lv-2));
  const price=prices[levels.indexOf(lv)];
  assert.equal(KameGame.packPrice(key),price);
  assert.equal(KameGame.packPrice(key,true),1);
  const r={area:"duel", exp, dp:price, packTokens:1, trunk:{}, packs:{[key]:1}};
  if (lv>1) {
    r.exp=exp-1;
    assert(!KameGame.packsSold(r).includes(key),key);
    assert(!KameGame.buy(r,[{key,n:1}]),key);
    assert(!KameGame.buy(r,[{key,n:1}],true),key);
    assert.equal(KameGame.open({...r,packs:{[key]:1}},key,1).length,9,key);
    assert.equal(r.packs[key],1);
    assert(KameGame.award(r,{winner:1}).opened.includes(key),key);
    r.exp=exp;
  }
  assert(KameGame.packsSold(r).includes(key),key);
  assert(KameGame.buy(r,[{key,n:1}]),key);
  assert(KameGame.buy(r,[{key,n:1}],true),key);
  assert.equal(r.dp,0);
  assert.equal(r.packTokens,0);
  const saved={area:r.area,trunk:{}};
  KameGame.restore(saved,JSON.parse(JSON.stringify(r)));
  assert.equal(saved.packs[key],3);
  assert.equal(KameGame.open(saved,key,3,()=>0.5).length,27);
  assert.equal(set.colors.length,2);
  assert(set.label && set.text);
  const index=KameGame.PACK_SETS.indexOf(key),total=sizes[index];
  assert.equal(set.common.length, commonSizes[index], key);
  assert(tiers.every(t=>set[t].length>=4));
  const ids=tiers.flatMap(t=>set[t].map(DM.numberOf));
  const trunk={[ids[0]]:8,[ids[1]]:2,[ids[2]]:1};
  assert.deepEqual(KameGame.completion({trunk},key),{total,unique:3,copies:6});
  assert.deepEqual(KameGame.completion({trunk:Object.fromEntries(ids.map(i=>[i,4]))},key),
    {total,unique:total,copies:total*3});
  assert.equal(ids.length,total);
  for(const kind of ["spell","trap"]){
    const count=ids.filter(id=>cards[id][2]===kind).length;
    assert(Math.abs(count-(kind==="spell"?71:43))<=2,key);
  }
  assert.equal(set.name,set.cover);
  assert(DM.card.isMonster(DM.numberOf(set.cover)));
  assert.equal(set.full,set.cover);
  assert(set.secret.includes(set.cover),set.cover);
  for(const [i,tier] of tiers.entries()){
    for(const name of set[tier]){
      const id=DM.numberOf(name);
      assert(id && DM.playable(id) && !seen.has(id),name);
      seen.add(id);
      assert.equal(KameGame.packOf(id),key,name);
      assert.equal(KameGame.rarityOf(id),"crsux"[i],name);
    }
  }
  // The ninth slot has one Secret, five Ultra, twelve Super and 54 Rare
  // outcomes per 72 equal intervals. The first eight are always Common.
  for(let i=0;i<72;i++){
    const pack=DuelClub.pullPack(set,()=>(i+0.5)/72);
    assert.equal(pack.length,9);
    assert(pack.slice(0,8).every(n=>set.common.includes(n)));
    const tier=i<1?"secret":i<6?"ultra":i<18?"super":"rare";
    assert(set[tier].includes(pack[8]),key+" "+tier);
  }
  // Only compare plain bodies. Effects, Fusion materials and ritual costs
  // require individual review. A defensive specialist can have low ATK.
  const normals=names=>names.map(DM.numberOf).filter(id=>cards[id][2]==="normal");
  const commons=normals(set.common);
  for(const id of normals([...set.ultra,...set.secret])){
    const [name,,,,,,atk,def]=cards[id];
    for(const other of commons){
      const [common,,,,,,a,d]=cards[other];
      if(DM.tributesFor(other)>DM.tributesFor(id))continue;
      assert(!(a>=atk && d>=def && (a>atk || d>def)),key+" Common "+common+" outclasses "+name);
    }
  }
}
assert.equal(seen.size,2590);
const reserved=new Set([996,999,1000,1001,1956,1957,1958,2165,2181,2213,2624,2625]);
for(const id of reserved){
  assert(DM.playable(id));
  assert.equal(KameGame.packOf(id),undefined);
  assert.deepEqual(KameGame.sources(id).packs,[]);
}
assert.deepEqual([996,999,1000,1001].map(KameGame.rarityOf),["r","c","r","s"]);
assert.deepEqual(KameGame.sources(2213).duelists,[]);
assert.equal(KameGame.rarityOf(2213),"u");
const levelTen=9*(50+5*8);
assert.deepEqual(KameGame.award({exp:levelTen-1},{winner:1}).opened,["mirrorforce"]);
const oldSave={area:"duel",trunk:{}};
KameGame.restore(oldSave,{exp:levelTen,packs:{blueeyes:1}});
assert.equal(oldSave.packs.blueeyes,1);
assert(!KameGame.packsSold(oldSave).includes("blueeyes"));
oldSave.exp=14*(50+5*13);
assert.equal(KameGame.open(oldSave,"blueeyes",1).length,9);
// Compare against the complete pre-redistribution DM pool, including later
// printings of anime cards and Ballista's earlier Japanese printing.
const exceptions=new Set([1084,1092,2109,2117,2140,2144,2131,2132,2141]);
for(const [id,card] of cards.entries()){
  if(!card) continue;
  const late=id===597 || (id>=1072 && id<=1200) || (id>=2106 && id<=2165);
  assert.equal(seen.has(id),DM.playable(id) && !reserved.has(id) && (!late || exceptions.has(id) || YUGIOH_CARDS.manga.includes(id)),card[0]);
}
for(const name of ["Exodia the Forbidden One","Jinzo",
  "Chaos Emperor Dragon - Envoy of the End","Black Luster Soldier - Envoy of the Beginning"])
  assert.equal(KameGame.packOf(DM.numberOf(name)),"slifer",name);
for(const name of ["Graceful Charity","Raigeki","Sixth Sense","Imperial Order"])
  assert.equal(KameGame.packOf(DM.numberOf(name)),"slifer",name);
// Pack membership also controls which cards the token shop can offer.
for (const [id,card] of cards.entries()) {
  if (!card || !/^(Elemental HERO |Ancient Gear |Winged Kuriboh|Hero Signal$|Cyber Dragon$)/i.test(card[0])) continue;
  assert(!seen.has(id),card[0]);
  assert.equal(KameGame.packOf(id),undefined,card[0]);
}
for (const name of ["Lightning Vortex","Megarock Dragon","Granmarg the Rock Monarch","Rescue Cat"]) {
  assert.equal(KameGame.packOf(DM.numberOf(name)),undefined,name);
}
for (const name of ["The Creator","Mokey Mokey King","Ballista of Rampart Smashing","Armed Dragon LV3",
  "Meteor of Destruction","Brain Control","Mind Control","Chiron the Mage","Gearfried the Swordmaster",
  "Release Restraint"]) {
  assert(seen.has(DM.numberOf(name)),name);
}
function checkDeck(ids,label) {
  assert.equal(DuelClub.mainCount(ids),40,label);
  const copies=new Map();
  for(const id of ids){
    copies.set(id,(copies.get(id)||0)+1);
    assert(copies.get(id)<=3,label+" — "+cards[id][0]);
  }
}
for (const foe of DuelClub.rivals) {
  const ids=KameGame.opponentDeck(foe);
  // A missing card must fail here, even if duelDeck could fill the gap with another copy.
  assert.deepEqual(ids,foe.deck.map(name=>DM.numberOf(name)),foe.name);
  checkDeck(ids,foe.name);
  checkDeck(DuelClub.duelDeck(foe.decksByArc.later),foe.name+" (later)");
  assert.equal(foe.deck,foe.decksByArc.duelistKingdom);
  for (const id of ids) {
    assert(seen.has(id),foe.name+" reward "+cards[id][0]);
    assert(KameGame.sources(id).duelists.includes(foe.name),foe.name);
  }
}
for (const [key,combo] of Object.entries({
  joey:["Roll of Fate","Take One Chance","Aura Armor","Landstar Forces","Landstar Shot",
    "Brigadier of Landstar","Grappler of Landstar","Knight of Landstar"],
  yugi:["The Eye of Timaeus","Dark Magician","Amulet Dragon"],
  kaiba:["The Fang of Critias","Tyrant Wing","Tyrant Burst Dragon"],
  rex:["Kaitoptera","Polymerization","Horned Saurus"],
  mai:["Harpie Lady","Harpie Lady Sparrow Formation","Aero Nail"],
  weevil:["Parasite Paracide","Reckless Parasite","Insect Barrier"],
  pegasus:["Relinquished","Black Illusion Ritual","Thousand-Eyes Idol","Thousand-Eyes Restrict"]
})) {
  const foe=YUGIOH_DUELISTS[key];
  for (const name of combo) assert(foe.decksByArc.later.includes(name),key+" "+name);
}
for (const [key, name] of Object.entries({
  kaiba:"The Fang of Critias", joey:"Roll of Fate", yugi:"The Eye of Timaeus",
  rex:"Kaitoptera", mai:"Harpie Lady Sparrow Formation", weevil:"Cell Division"
})) {
  const foe=YUGIOH_DUELISTS[key];
  assert(!foe.deck.includes(name),key);
  assert(!KameGame.sources(DM.numberOf(name)).duelists.includes(foe.name),key);
}
assert.equal(YUGIOH_DUELISTS.panik.deck.filter(n=>n==="Castle of Dark Illusions").length,3);
const aliasTest=["Red-Eyes B. Dragon","Red-Eyes Black Dragon"];
assert.equal(DuelClub.duelDeck([...aliasTest,...aliasTest]).length,3);
const tristan=YUGIOH_DUELISTS.tristan.deck;
assert(tristan.filter(n=>n==="Cyber Commander"||n==="Lava Battleguard").length===6);
assert.equal(tristan.filter(n=>n==="Command Angel").length,1); // Two protect each other from attacks.
for (let i=0; i<12; i++) {
  const deck=KameGame.classmate("DominoHigh_Person"+i).nos;
  checkDeck(deck,"Student "+i);
  assert(deck.every(id=>seen.has(id)));
}
for(const name of ["Delinquent Duo","Painful Choice","Sixth Sense","Yata-Garasu",
  "Fiber Jar","Cyber Jar","Thousand-Eyes Restrict","Breaker the Magical Warrior"]){
  const id=DM.numberOf(name);
  assert(DM.effectOf(id) && ["u","x"].includes(KameGame.rarityOf(id)),name);
}
console.log("All pack sizes, rarity lookups, pull bands and premium Normal Monster checks passed.");

// Compare all nine mixed sets. Weight all eight Commons and the ninth
// slot, then check practical attackers separately from high-cost bosses.
// This uses printed stats; it doesn't attempt to score combos or effects.
const progression=KameGame.PACK_SETS;
function profile(key){
  const set=YUGIOH_SETS[key];
  const duel=DM.create({decks:[[],[]],controllers:[{},{}]});
  duel.phase="main1";
  // Ask the engine for legal Normal Summons without tributes, a Field
  // Spell or any other board setup. Avoid bonuses for an otherwise empty hand.
  const filler=DM.newCard(DM.numberOf("Kuriboh"),0);
  let attack=0,defense=0,ready=0,readyAttack=0,attackers=0;
  for(const [i,tier] of tiers.entries()){
    const weight=[8,54/72,12/72,5/72,1/72][i]/set[tier].length;
    for(const name of set[tier]){
      const id=DM.numberOf(name),card=DM.newCard(id,0);
      const atk=Math.max(0,cards[id][6]);
      attack+=weight*atk;
      defense+=weight*Math.max(0,cards[id][7]);
      duel.players[0].hand=[card,filler];
      if(duel.mainActions(0).some(a=>a.act==="summon" && a.card===card)){
        ready+=weight;
        readyAttack+=weight*atk;
        if(atk>=1600)attackers+=weight;
      }
    }
  }
  return {attack:attack/9,defense:defense/9,readyAttack:readyAttack/ready,attackers};
}
let previous;
for(const key of progression){
  const stats=profile(key);
  console.log(key,Object.entries(stats).map(([k,v])=>k+"="+v.toFixed(2)).join(" "));
  if(previous){
    for(const metric of ["attack","readyAttack"])assert(stats[metric]>previous[metric],key+" regressed on "+metric);
    assert(stats.attackers>=previous.attackers);
    // Check the 5% target to one decimal place. Removing the Sphinxes
    // leaves Blue-Eyes and Exodia at 4.988% and 4.993% respectively.
    const gain=(stats.attack+stats.defense)/(previous.attack+previous.defense)-1;
    assert(Math.round(gain*1000)>=50,key+" needs a larger jump");
  }
  previous=stats;
}
// Force a particular premium slot, then exercise both branches of duplicate
// protection without needing a probabilistic assertion.
for (const key of KameGame.PACK_SETS) {
  const set=YUGIOH_SETS[key];
  for (const [rank,roll] of [["rare",.5],["super",.15],["ultra",.04],["secret",0]]) {
    const pool=set[rank].map(DM.numberOf);
    function open(copies,chance){
      const trunk=Object.fromEntries(pool.map((id,i)=>[id,copies[i]??3]));
      const r={area:"duel",exp:999999,packs:{[key]:1},trunk};
      const rolls=[...Array.from({length:8},(_,i)=>(i+.5)/set.common.length),roll,0,chance,0];
      return KameGame.open(r,key,1,()=>rolls.shift()).at(-1);
    }
    assert.deepEqual(open([3,2,0],.499),{no:pool[2],isNew:true});
    assert.deepEqual(open([3,2,0],.5),{no:pool[0],isNew:false});
    assert.equal(open([7,1],0).no,pool[1]);
    assert.equal(open([2,0],0).no,pool[0]);
    assert.equal(open([],0).no,pool[0]);
  }
  const r={area:"duel",exp:999999,packs:{[key]:99},trunk:{}};
  const pulls=KameGame.open(r,key,99,()=>0);
  assert.equal(pulls.length,891);
  assert.deepEqual(pulls.slice(0,3).map(c=>c.no),Array(3).fill(DM.numberOf(set.common[0])));
  assert.equal(pulls[3].isNew,true);
  assert.equal(new Set(pulls.map(c=>c.no)).size,set.common.length+set.secret.length);
  assert.equal(pulls.filter(c=>c.isNew).length,set.common.length+set.secret.length);
  assert.equal(Object.values(r.trunk).reduce((a,b)=>a+b,0),891);
  assert(pulls.every((c,i)=>KameGame.packOf(c.no)===key && KameGame.rarityOf(c.no)===(i%9===8?"x":"c")));
}
