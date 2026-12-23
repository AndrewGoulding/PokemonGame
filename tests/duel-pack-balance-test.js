"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/duel-cards");
require("../game/duel-engine");
require("../game/duel");
require("../game/kame-game");

const DM=DuelMonsters, cards=YUGIOH_CARDS.cards;
const tiers=["common","rare","super","ultra","secret"];
const sizes={
  darkhole:[134,43,21,13,3], spellbinding:[91,29,15,9,3], redeyes:[123,40,20,12,3],
  darkmagician:[123,39,20,12,3], trihorned:[123,40,20,12,3], blueeyes:[123,40,20,12,3],
  necrofear:[123,40,20,12,3], skull:[123,39,20,12,3], jinzo:[120,38,19,11,3],
  raigeki:[133,42,21,13,3], traphole:[90,29,15,9,3]
};
assert.deepEqual(Object.keys(sizes).sort(),[...KameGame.PACK_SETS].sort());
const seen=new Set();
for(const [key,counts] of Object.entries(sizes)){
  const set=YUGIOH_SETS[key];
  assert.deepEqual(tiers.map(t=>set[t].length),counts,key);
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
assert.equal(seen.size,2096);
for(const name of ["Delinquent Duo","Painful Choice","Sixth Sense","Yata-Garasu",
  "Fiber Jar","Cyber Jar","Thousand-Eyes Restrict","Breaker the Magical Warrior"]){
  const id=DM.numberOf(name);
  assert(DM.effectOf(id) && ["u","x"].includes(KameGame.rarityOf(id)),name);
}
console.log("All pack sizes, rarity lookups, pull bands and premium Normal Monster checks passed.");
