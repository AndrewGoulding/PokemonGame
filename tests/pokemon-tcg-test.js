"use strict";
const assert = require("node:assert/strict");
global.window = global;
require("../data/pokemon-tcg");
const sets = window.PokemonTCG;
assert.deepEqual(sets.map(s => [s.name,s.cards.length]), [["Base Set",102],["Jungle",64],["Fossil",62]]);
const cards = sets.flatMap(s => s.cards);
assert.equal(new Set(cards.map(c => c.id)).size, 228);
assert.deepEqual(["Pokémon","Trainer","Energy"].map(t => cards.filter(c => c.supertype === t).length), [189,32,7]);
for (const set of sets) {
  for (const [i, c] of set.cards.entries()) {
    assert.equal(c.id, set.id + "-" + (i+1));
    assert.equal(c.number, String(i+1));
    assert(c.name && c.artist && (c.rarity || c.supertype === "Energy"));
    if (c.supertype === "Pokémon") {
      assert(+c.hp > 0 && c.types.length && (c.attacks?.length || c.abilities?.length), c.id);
      for (const a of c.attacks || []) assert.equal(a.cost.length, a.convertedEnergyCost, c.id);
    } else if (c.supertype === "Trainer" || c.subtypes.includes("Special")) assert(c.rules?.length);
  }
}
for (const [set,n] of [[sets[1],16],[sets[2],15]]) {
  for (let i=0; i<n; ++i) {
    assert.equal(set.cards[i].name,set.cards[i+n].name);
    assert.equal(set.cards[i].rarity,"Rare Holo");
    assert.equal(set.cards[i+n].rarity,"Rare");
  }
}
console.log("228 numbered printings and 31 foil pairs verified.");
