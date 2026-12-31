// Supplement the generated HGSS tables without removing any version or time-of-day slot.
(() => {
  "use strict";
  const maps = window.WORLD_MAPS;
  function add(map, entries, water = false) {
    const table = water ? maps[map].water : maps[map].wild;
    const weights = table.weights = [...(water ? World.WATER_SLOT_WEIGHTS : World.LAND_SLOT_WEIGHTS)];
    for (const [species, level, chance = 3] of entries) {
      // Take the extra percentage points from the most common encounters.
      for (let i = 0; i < chance; i++) weights[weights.indexOf(Math.max(...weights))]--;
      weights.push(chance);
      table.slots.push({species, min:level, max:level});
    }
  }
  add("DarkCave_Route31Side", [["Larvitar",4,5]]);
  add("DarkCave_Route45Side", [["Larvitar",23,5],["Crobat",26]]);
  add("Route30", [["Pichu",3]]);
  add("Route31", [["Cleffa",4]]);
  add("Route32", [["Igglybuff",6]]);
  add("Route33", [["Togepi",7]]);
  add("IlexForest", [["Aipom",8],["Pineco",8],["Celebi",30,1]]);
  add("Route34", [["Furret",15],["Ledian",18],["Ariados",22]]);
  add("Route35", [["Heracross",14],["Skiploom",18]]);
  add("NationalPark", [["Sunflora",15],["Bellossom",16],["Bayleef",16]]);
  add("Route36", [["Sudowoodo",20],["Togetic",18]]);
  add("Route37", [["Murkrow",15],["Quilava",16]]);
  add("BurnedTower_1F", [["Magby",14]]);
  add("BurnedTower_B1F", [["Entei",40,1]]);
  add("Route38", [["Elekid",16],["Granbull",23]]);
  add("Route39", [["Espeon",20],["Umbreon",20],["Blissey",24,1]]);
  add("Route42", [["Raikou",40,1],["Ampharos",30]]);
  add("Route43", [["Croconaw",18]]);
  add("Route44", [["Forretress",31],["Scizor",28]]);
  add("Route45", [["Donphan",25],["Ursaring",30]]);
  add("Route47", [["Jumpluff",35],["Magcargo",38],["Feraligatr",35,1]]);
  add("Route48", [["Houndoom",26],["Meganium",32,1]]);
  add("MtMortar_1F_Back", [["Tyrogue",15]]);
  add("MtMortar_2F", [["Hitmontop",31],["Pupitar",32],["Tyranitar",55,1]]);
  add("MtMortar_B1F", [["Azumarill",18]]);
  add("SlowpokeWell_B2F", [["Slowking",23]]);
  add("IcePath_1F", [["Smoochum",21]]);
  add("IcePath_B1F", [["Sneasel",23]]);
  add("IcePath_B3F", [["Piloswine",33]]);
  add("CliffCave", [["Shuckle",23],["Typhlosion",36,1]]);
  add("BellTower_5F", [["Xatu",25]]);
  add("BellTower_7F", [["Porygon2",30]]);
  add("BellTower_9F", [["Ho-Oh",45,1]]);
  add("WhirlIslands_B3F", [["Lugia",45,1]]);

  add("Route40", [["Chinchou",17],["Remoraid",18]], true);
  add("Route41", [["Lanturn",27],["Qwilfish",21],["Kingdra",35,1]], true);
  add("OlivineCity", [["Corsola",18]], true);
  add("Route47", [["Octillery",27]], true);
  add("LakeOfRage", [["Suicune",40,1],["Politoed",25]], true);
})();

// Place the story events on the walkable lanes of the Heart & Soul maps.
(() => {
  const { Route31_VioletGatehouse: gate, Route32: route } = window.WORLD_MAPS;
  for (const person of gate.people) {
    if (person.girlLook || person.localId.endsWith("_static_marill")) person.offstage = true;
  }
  const guard = route.people.find(p => p.localId === "obj_R32_gsmiddleman1");
  guard.movement = "face_right";
  const stops = t => t.script.startsWith("hgss:R32:scr_seq_R32_002?");
  const trigger = route.triggers.find(stops);
  route.triggers = route.triggers.filter(t => !stops(t));
  for (let x = guard.x + 1; !route.collision[guard.y * route.width + x]; x++)
    route.triggers.push({...trigger, x, y:guard.y});
})();
