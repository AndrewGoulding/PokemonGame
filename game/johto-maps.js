// Local encounter adjustments to the generated HGSS tables.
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
  add("IlexForest", [["Aipom",8],["Pineco",8]]);
  add("Route34", [["Furret",15],["Ledian",18],["Ariados",22]]);
  add("Route35", [["Heracross",14],["Skiploom",18]]);
  add("NationalPark", [["Sunflora",15],["Bellossom",16],["Bayleef",16]]);
  // Both versions put Nidoran in the first four slots and in morning
  // alternatives. Redistribute their share among the other local species.
  Object.assign(maps.Route36.wild, {
    weights: [40,24,13,12,5,3,3],
    slots: [
      {species:"Pidgey", night:"Hoothoot", min:13, max:13},
      {species:"Growlithe", alt:"Vulpix", min:13, max:13},
      {species:"Stantler", min:13, max:13},
      {species:"Growlithe", morning:"Pidgey", night:"Hoothoot",
       alt:"Vulpix", altMorning:"Pidgey", altNight:"Hoothoot", min:15, max:15},
      {species:"Houndour", min:12, max:12},
      {species:"Sudowoodo", min:20, max:20},
      {species:"Togetic", min:18, max:18}
    ]
  });
  add("Route37", [["Murkrow",15],["Quilava",16]]);
  add("BurnedTower_1F", [["Magby",14]]);
  add("Route38", [["Elekid",16],["Granbull",23]]);
  add("Route39", [["Espeon",20],["Umbreon",20],["Blissey",24,1]]);
  add("Route42", [["Ampharos",30]]);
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

  add("Route40", [["Chinchou",17],["Remoraid",18]], true);
  add("Route41", [["Lanturn",27],["Qwilfish",21],["Kingdra",35,1]], true);
  add("OlivineCity", [["Corsola",18]], true);
  add("Route47", [["Octillery",27]], true);
  add("LakeOfRage", [["Politoed",25]], true);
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

// The imported maps omit the two large legendary objects. Use the existing
// nine-frame field sheets and the original local IDs referenced by HGSS.
(() => {
  const maps = window.WORLD_MAPS;
  function stationary(map, localId, x, y, sprite, size, script, hgssFlag) {
    const people = maps[map].people;
    people.push({ id: Math.max(-1,...people.map(p=>p.id))+1, localId, x, y,
      movement:"face_down", script, hgssFlag, sprite,
      width:size, height:size, frames:9, offsetX:(16-size)/2 });
  }
  stationary("Route42","johto_raikou",64,12,"hgss_follower_mon_static_raikou",32,"hgss:R42:Raikou","FLAG_HIDE_STATIC_RAIKOU");
  stationary("BurnedTower_B1F","johto_entei",8,9,"hgss_follower_mon_static_entei",32,"hgss:D18R0102:Entei","FLAG_HIDE_STATIC_ENTEI");
  stationary("BellTower_Roof","obj_D17R0110_hou_obj01",10,8,"follow/250",64,"hgss:D17R0110:scr_seq_D17R0110_000","FLAG_HIDE_BELL_TOWER_HO_OH");
  stationary("WhirlIslands_B3F_LugiaCave","obj_D40R0107_lug_obj01",29,30,"follow/249",64,"hgss:D40R0107:scr_seq_D40R0107_000","FLAG_HIDE_WHIRL_ISLAND_LUGIA");

  // The original Route 42 trigger sits under a Cut tree. Also allow talking
  // to Suicune directly after reaching the Apricorn grove.
  maps.Route42.people.find(p=>p.localId==="obj_R42_tsure_poke_static_suicune").script="hgss:R42:scr_seq_R42_001";
  // HeartGold uses the shared Kimono Girls scene variable for Ho-Oh only.
  const cave = maps.WhirlIslands_B3F_LugiaCave;
  cave.triggers = cave.triggers.filter(t=>!t.script.startsWith("hgss:D40R0107:scr_seq_D40R0107_005"));
  for (const x of [28,29,30]) cave.triggers.push({x,y:34,script:"hgss:D40R0107:SilverWing"});

  const messages = window.JOHTO_SCRIPTS.messages;
  for (const [name, sprite, effect] of [
    ["rainbow-wing","key-item/lunar-wing","A brilliant feather that calls Ho-Oh to Bell Tower."],
    ["silver-wing","valuable-item/pretty-wing","A shining feather that calls Lugia to the Whirl Islands."]
  ]) {
    window.JOHTO_SCRIPTS.itemIds["ITEM_" + name.toUpperCase().replace("-","_")] = name;
    window.ITEMS[name] = {name, category:"key-items", effect};
    window.ITEM_SPRITES[name] = "assets/sprites/items/" + sprite + ".png";
  }
  messages.msg_0070_D23R0106_00002.splice(-1,1,"Please take these two Wings!");
  messages.msg_0070_D23R0106_00005 = messages.msg_0070_D23R0106_00006 = [
    "Director: These two feathers came\nfrom the tower that once stood here.",
    "The Rainbow Wing calls Ho-Oh\nto the top of Bell Tower.",
    "The Silver Wing calls Lugia from\nthe depths of the Whirl Islands."
  ];
  messages.msg_0070_D23R0106_00007 = messages.msg_0070_D23R0106_00008 = [
    "Oh, I almost forgot!",
    "The Wings alone won't be enough.",
    "First, defeat the five Kimono Girls\nat Ecruteak's Dance Theater.",
    "Then you can visit either place!"
  ];
  messages.msg_0061_D18R0102_00001.push(
    "I saw Entei head west through\nthis basement.",
    "Raikou headed for the eastern\nentrance to Mt. Mortar on Route 42.");
  messages.msg_0399_R42_00009.push(
    "Wait! Suicune turned back toward\nEcruteak!",
    "Let's check the north side of the\nBurned Tower basement.");
})();
