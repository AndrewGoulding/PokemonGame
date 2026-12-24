"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();

for (const [species, level, targets] of [
  ["Rockruff", 25, { sun: "Lycanroc", moon: "Lycanroc-Midnight", dusk: "Lycanroc-Dusk" }],
  ["Cosmoem", 53, { sun: "Solgaleo", moon: "Lunala" }]
]) {
  for (const n of [level - 1, level, level + 1]) {
    for (const stone of ["sun", "moon", "dusk", "fire"]) {
      const mon = Party.create(species, n), item = stone + "-stone";
      const into = n >= level ? targets[stone] : undefined;
      assert.equal(Evolution.find(mon, { trigger: "level" }), null);
      assert.equal(Bag.canUseOn(mon, item), !!into);
      const evo = Evolution.find(mon, { trigger: "item", item });
      assert.equal(evo?.into, into);
      if (into) {
        Evolution.evolve(mon, into, evo);
        assert.equal(mon.species, into);
        assert.equal(mon.level, n);
      }
    }
  }
}
assert(!Object.values(EVOLUTIONS).flat().some(e => e.time));
const player = Player.create("RED");
const slot = { species: "Pidgey", morning: "Ledyba", night: "Hoothoot", min: 2, max: 2 };
const map = { region: "sinnoh", wild: { rate: 20, slots: Array(12).fill(slot) } };
for (const steps of [0, 600, 1200, 2200]) {
  player.clockSteps = steps;
  assert(!("hour" in Player.gameTime(player)));
  const species = [0.01, 0.45, 0.95].map(r => World.pickWild(map, () => r).species);
  assert.deepEqual(species, ["Pidgey", "Ledyba", "Hoothoot"]);
}
player.playTimeMs = 3000;
player.savedAt = 1700000000000;
player.flags.sinnoh = { gadgets: { timer: { end: player.savedAt + 5000 } } };
const restored = Player.load(JSON.parse(Player.serialize(player))).player;
assert.equal(restored.flags.sinnoh.gadgets.timer.end, 8000);
assert.equal(restored.clockSteps, player.clockSteps);
const trains = UnovaInteriors.data().anville.trains;
assert(Array.isArray(trains));
for (const [index, text] of trains.entries()) assert.equal(UnovaInteriors.anvilleHeard(player,index).text, text);
const unova = Unova.state(player);
for (const season of Unova.seasons) {
  unova.selectedSeason = season;
  assert.equal(Unova.season(player), season);
}
for (const cream of Party.ALCREMIE_CREAMS) assert(ALCREMIE_FORMS.includes(cream + "-strawberry-sweet"));
console.log("ok: level-gated stones, pooled encounters and legacy save timers");
