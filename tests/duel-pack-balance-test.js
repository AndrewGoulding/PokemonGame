"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/duel-cards");
require("../game/duel-engine");
require("../game/duel");
require("../game/kame-game");

const DM=DuelMonsters, cards=YUGIOH_CARDS.cards;
const tiers=["common","rare","super","ultra","secret"];
const counts=[45,20,10,5,2];
assert.equal(KameGame.PACK_SETS.length,25);
const seen=new Set();
const unlocks={
  darkhole:1, spellbinding:1, redeyes:1, darkmagician:5, insect:6, harpie:8,
  trihorned:10, ocean:11, fusion:13, raigeki:15, traphole:15, gate:16,
  sanctuary:18, blueeyes:20, toon:22, vampire:24, necrofear:25, warrior:27,
  skull:30, valley:32, jinzo:35, exodia:38, chaos:41, slifer:45, memories:15
};
assert.deepEqual(KameGame.PACK_SETS,Object.keys(unlocks));
assert.equal(KameGame.PRICE,150);
assert.equal(KameGame.PACK_CARDS,9);
const levels=[...new Set(Object.values(unlocks))].sort((a,b)=>a-b);
for(const key of KameGame.PACK_SETS){
  const set=YUGIOH_SETS[key];
  const lv=unlocks[key], exp=(lv-1)*(50+5*(lv-2));
  const price=150+50*levels.indexOf(lv);
  assert.equal(KameGame.packPrice(key),price);
  assert.equal(KameGame.packPrice(key,true),1);
  const r={area:"duel", exp, dp:price, packTokens:1, trunk:{}, packs:{[key]:1}};
  if (lv>1) {
    r.exp=exp-1;
    assert(!KameGame.packsSold(r).includes(key),key);
    assert(!KameGame.buy(r,[{key,n:1}]),key);
    assert(!KameGame.buy(r,[{key,n:1}],true),key);
    assert.deepEqual(KameGame.open(r,key,1),[],key);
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
  if(key==="memories") assert(tiers.every(t=>set[t].length));
  else assert.deepEqual(tiers.map(t=>set[t].length),counts,key);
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
assert.equal(seen.size,1968+tiers.flatMap(t=>YUGIOH_SETS.memories[t]).length);
// Compare against the complete pre-redistribution DM pool, including later
// printings of anime cards and Ballista's earlier Japanese printing.
const exceptions=new Set([1084,1092,2109,2117,2140,2144,2131,2132,2141]);
for(const [id,card] of cards.entries()){
  if(!card) continue;
  const late=id===597 || (id>=1072 && id<=1200) || (id>=2106 && id<=2165);
  assert.equal(seen.has(id),DM.playable(id) && (!late || exceptions.has(id)),card[0]);
}
for(const id of seen){
  const name=cards[id][0];
  if(KameGame.packOf(id)==="memories") continue;
  if (/Toon|Manga Ryu-Ran/.test(name)) assert.equal(KameGame.packOf(id),"toon",name);
  if (/Exodia|of the Forbidden One/.test(name)) assert.equal(KameGame.packOf(id),"exodia",name);
}
for(const [key, names] of Object.entries({
  gate:["Sanga of the Thunder","Suijin","Kazejin"],
  valley:["Royal Tribute","Rite of Spirit","Gravekeeper's Spy"],
  slifer:["The Winged Dragon of Ra","Slifer the Sky Dragon","Obelisk the Tormentor"],
  chaos:["Chaos Sorcerer","Black Luster Soldier - Envoy of the Beginning"],
  vampire:["Pyramid Turtle","Book of Life"], ocean:["Umi","The Legendary Fisherman"],
  harpie:["Harpies' Hunting Ground","Harpie Lady Sisters"],
  insect:["Petit Moth","Cocoon of Evolution"], warrior:["Command Knight","Marauding Captain"],
  fusion:["Fusion Sage","Fusion Gate"], sanctuary:["Archlord Zerato","Mystical Shine Ball"]
})) for(const name of names) assert.equal(KameGame.packOf(DM.numberOf(name)),key,name);
// Pack membership also controls which cards the token shop can offer.
for (const [id,card] of cards.entries()) {
  if (!card || !/^(Elemental HERO |Ancient Gear |Winged Kuriboh|Hero Signal$|Cyber Dragon$)/i.test(card[0])) continue;
  assert(!seen.has(id),card[0]);
  assert.equal(KameGame.packOf(id),undefined,card[0]);
}
for (const name of ["Lightning Vortex","Megarock Dragon","Granmarg the Rock Monarch","Rescue Cat","The Wicked Dreadroot"]) {
  assert.equal(KameGame.packOf(DM.numberOf(name)),undefined,name);
}
for (const name of ["The Creator","Mokey Mokey King","Ballista of Rampart Smashing","Armed Dragon LV3",
  "Meteor of Destruction","Brain Control","Mind Control","Chiron the Mage","Gearfried the Swordmaster",
  "Release Restraint","Slifer the Sky Dragon","Obelisk the Tormentor","The Winged Dragon of Ra"]) {
  assert(seen.has(DM.numberOf(name)),name);
}
for (const foe of DuelClub.rivals) {
  for (const id of DuelClub.duelDeck(foe.deck)) assert(seen.has(id),foe.name+" reward "+cards[id][0]);
}
for (let i=0; i<12; i++) {
  const deck=KameGame.classmate("DominoHigh_Person"+i).nos;
  assert.equal(deck.length,40);
  assert(deck.every(id=>seen.has(id)));
}
for(const name of ["Delinquent Duo","Painful Choice","Sixth Sense","Yata-Garasu",
  "Fiber Jar","Cyber Jar","Thousand-Eyes Restrict","Breaker the Magical Warrior"]){
  const id=DM.numberOf(name);
  assert(DM.effectOf(id) && ["u","x"].includes(KameGame.rarityOf(id)),name);
}
console.log("All pack sizes, rarity lookups, pull bands and premium Normal Monster checks passed.");

// Compare the original seven monster boosters in unlock order. Weight all eight Commons and the ninth
// slot, then check practical attackers separately from high-cost bosses.
// This uses printed stats; it doesn't attempt to score combos or effects.
const originalMonsters=["redeyes","darkmagician","trihorned","blueeyes","necrofear","skull","jinzo"];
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
for(const key of originalMonsters){
  const stats=profile(key);
  if(previous)for(const metric of Object.keys(stats)){
    assert(stats[metric]>previous[metric],key+" regressed on "+metric);
  }
  previous=stats;
  console.log(key,Object.entries(stats).map(([k,v])=>k+"="+v.toFixed(2)).join(" "));
}
// Preserve starter answers while reserving draw denial and hand control
// for later levels. Spell and Trap cards have no ATK/DEF to compare.
for(const [name,key] of [
  ["Kuriboh","redeyes"],["Satellite Cannon","necrofear"],["Yata-Garasu","necrofear"],
  ["Terraforming","darkhole"],["The Forceful Sentry","raigeki"],
  ["Jar of Greed","spellbinding"],["Drop Off","traphole"]
])assert.equal(KameGame.packOf(DM.numberOf(name)),key,name);
