// Sinnoh plots use BerryFarm's step clock, watering and Farming bonuses.
(function () {
  "use strict";
  // Old saves and Unova collectors still use these items.
  for (const id of ["growth-mulch", "damp-mulch", "stable-mulch", "gooey-mulch"]) {
    ITEMS[id] = { name: id, category: "items", effect: "A collectible bag of mulch." };
    if (window.ITEM_SPRITES) ITEM_SPRITES[id] = "assets/sinnoh-optional/" + id.replace("-", "_") + ".png";
  }
  ITEMS.sprayduck = { name: "sprayduck", category: "key-items", effect: "Waters growing Sinnoh Berry plants." };
  if (window.ITEM_SPRITES) ITEM_SPRITES.sprayduck = "assets/sinnoh-optional/sprayduck.png";

  // Convert each old minute timer once, retaining the fraction of the stage
  // remaining. Keep watering history and already rolled harvests.
  function migrate(state, stageSteps) {
    if (!state.platinum && !state.soil) return;
    for (const [spot, t] of Object.entries(state.trees)) {
      if (!t.platinum) continue;
      const minutes = (PLATINUM_DATA.completion.berryGrowth[t.berry]?.hours || 3) * 60;
      const duration = t.mulch === "growth-mulch" ? minutes * .75 : t.mulch === "damp-mulch" ? minutes * 1.5 : minutes;
      const remaining = Math.max(0, Math.min(1, (t.left - (t.remainder || 0)) / duration));
      state.trees[spot] = {
        berry: t.berry, stage: t.stage, watered: t.watered, yield: t.yield,
        left: t.stage === 5 ? 0 : Math.ceil(stageSteps(t.berry) * remaining)
      };
    }
    delete state.platinum;
    delete state.soil;
  }
  window.SinnohBerries = { migrate };
})();
