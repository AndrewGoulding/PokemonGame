"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const B=CeladonBusinesses,P=PokemonPacks;
const p=Player.create("RED");
p.money=500000;
assert(!P.buy(p,"base1",1));
p.flags.celadonStore={tier:6,profits:0,steps:0,pending:0};
assert(!P.buy(p,"base1",1));
const previous=B.rate(p,B.store);
assert(B.invest(p,B.store,6));
assert(!B.invest(p,B.store,6));
assert.equal(B.rate(p,B.store)-previous,3000);
assert.equal(p.money,350000);
for(const set of PokemonTCG){
  for(const kind of ["Rare Holo","Rare"]){
    const r=P.buy(p,set.id,1,()=>kind==="Rare"?0.95:0.1);
    assert.equal(r.cards.length,11);
    assert.equal(r.cards.filter(c=>c.rarity===kind).length,1);
    assert.equal(r.cards.filter(c=>c.rarity==="Uncommon").length,3);
    assert.equal(r.cards.filter(c=>c.rarity==="Common").length,set.id==="base1"?5:7);
    assert.equal(r.cards.filter(c=>!c.rarity).length,set.id==="base1"?2:0);
    assert(r.cards.every(c=>set.cards.includes(c)));
  }
}
p.flags.barterXp=Barter.LEVELS[29];
const before=Barter.xp(p),money=p.money;
const r=P.buy(p,"base3",99,()=>0.95);
assert.equal(r.fresh,0);
assert(r.cards.every(c=>p.flags.pokemonCards[c.id]===100));
assert.equal(money-p.money,940*99);
assert.equal(Barter.xp(p)-before,3*99);
p.money=0;
assert(!P.buy(p,"base1",1));
p.money=500000;
const snapshot=JSON.stringify(p.flags);
for(const n of [0,-1,NaN,1.25,100])assert(!P.buy(p,"base2",n));
assert(!P.buy(p,"missing",1));
assert.equal(p.money,500000);
assert.equal(JSON.stringify(p.flags),snapshot);
const restored=Player.load(JSON.parse(Player.serialize(p))).player;
assert(P.unlocked(restored));
assert.deepEqual(restored.flags.pokemonCards,p.flags.pokemonCards);
console.log("Pack gating, collation, duplicates, discounts, XP and saves passed.");
