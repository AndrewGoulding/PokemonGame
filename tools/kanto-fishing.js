"use strict";
// Run on the FireRed map set before serialization. Towns and stretches of
// open sea borrow a nearby land table. The Sevii Islands have their own curve.
const nearby = {
  CeruleanCity:"Route24", VermilionCity:"Route11", SSAnne_Exterior:"Route11",
  CeladonCity:"Route7", FuchsiaCity:"Route15", Route19:"SeafoamIslands_B3F",
  Route20:"SeafoamIslands_B3F", CinnabarIsland:"PokemonMansion_1F"
};
module.exports = function balanceFishing(maps) {
  for (const [name,map] of Object.entries(maps)) {
    if (!map.fishing || /^(One|Two|Three|Four|Five|Six|Seven)Island/.test(name)) continue;
    // Already tuned by fishingChanges, including Route 24's extra Squirtle.
    if (["PalletTown","ViridianCity","Route22","Route24","Route25"].includes(name)) continue;
    const land = maps[nearby[name] || name].wild.slots;
    const low = Math.min(...land.map(s=>s.min)), high = Math.max(...land.map(s=>s.max));
    const level = fraction => Math.round(low + fraction*(high-low));
    map.fishing.slots.forEach((slot,i)=>{
      if ((name==="Route4" || name==="CeruleanCity") && slot.species==="Gyarados") {
        slot.species="Krabby";
        slot.alt="Horsea";
      }
      // Overlapping bands keep later rods rewarding without outleveling the route.
      slot.min = i<2 ? low : level(i<5 ? .2 : .5);
      slot.max = i<2 ? level(.4) : i<5 ? level(.8) : high;
    });
  }
};
