// Local encounter adjustments to the generated HGSS tables.
(() => {
  "use strict";
  const maps = window.WORLD_MAPS;
  for (const id of ["DarkCave_Route31Side", "DarkCave_Route45Side"]) maps[id].dark = true;
  const center = maps.Route32_PokemonCenter_1F;
  Object.assign(center.people.find(p => p.localId === "obj_R32PC0101_gsmiddleman1"), {x:4,y:7});
  // Everyone already owns the universal rod. Use the fishermen's repeat dialogue.
  const zones = window.JOHTO_SCRIPTS.zones;
  for (const [zone, label, advice] of [
    [zones.R32PC0101, "scr_seq_R32PC0101_001", "_008C"],
    [zones.T26R0601, "scr_seq_T26R0601_000", "_008E"]
  ]) zone.cmds[zone.labels[label]+3] = ["GoTo", advice];

  // Route 33 bends north through (53,19) on this map. Keep the HGSS
  // dialogue and one-time flags, but route both actors on the local tiles.
  const town=maps.AzaleaTown, entrance=zones.T23;
  const civilian="obj_T23_gsmiddleman1_2",grunt="obj_T23_rocketm_3",guard="obj_T23_rocketm";
  const scene="hgss:T23:scr_seq_T23_003";
  for(const [x,y] of [[53,19],[53,18],[53,17],[53,16],[54,16],[54,15],[54,14],[55,14],[55,15]]){
    if(!town.triggers.some(t=>t.x===x&&t.y===y))town.triggers.push({x,y,script:scene+"?VAR_UNK_4080=0"});
  }
  // Either participant can restart the encounter on a save past the trigger.
  for(const npc of town.people)if([grunt,civilian].includes(npc.localId)){
    npc.script=scene;
    npc.text=null;
    if(npc.localId===civilian)Object.assign(npc,{x:51,y:15});
  }
  entrance.labels.scr_seq_T23_003=entrance.cmds.length;
  entrance.cmds.push(["LockAll"],["SceneMovement",grunt,"face_left"],
    ["SceneMovement",civilian,"face_right"],["WaitMovement"],
    ["NPCMsg","msg_0564_T23_00016"],["PlaySE",1536],["NPCMsg","msg_0564_T23_00017"],["CloseMsg"],
    ["SceneMovement",civilian,"to:41,15"],["WaitMovement"],["HidePerson",civilian],
    ["SceneMovement",grunt,"to:52,9","face_down"],["WaitMovement"],["HidePerson",grunt],
    ["SetFlag","FLAG_AZALEA_HARASSED_CIVILIAN"],["SetFlag","FLAG_AZALEA_ROCKET_HARASSING_CIVILIAN"],
    ["ClearFlag","FLAG_UNK_19F"],["ShowPerson",guard],["SetVar","VAR_UNK_4080",1],["ReleaseAll"],["End"]);

  // Silver starts offstage. Replace the matrix-coordinate branches only,
  // preserving all three starter-dependent battles and the loss path.
  const rivalStart=entrance.labels.scr_seq_T23_002;
  const approach=entrance.cmds.findIndex(([op],i)=>i>=rivalStart && op==="GetPlayerCoords");
  entrance.cmds[approach]=["AzaleaRival","enter"];
  entrance.cmds[approach+1]=["GoTo","_018E"];
  const outro=entrance.cmds.findIndex(([op,name])=>op==="CallStd" && name==="std_play_rival_outro_music");
  entrance.cmds[outro+1]=["AzaleaRival","return"];
  const depart=entrance.cmds.findIndex(([op],i)=>i>outro && op==="GetPlayerCoords");
  entrance.cmds[depart]=["SceneMovement","obj_T23_gsrivel","to:15,16","to:8,16"];
  entrance.cmds[depart+1]=["GoTo","_0277"];

  // Both first steps from the Route 32 entrance, clear of the warp itself.
  const cave = zones.D25R0101;
  cave.labels.UnionEthan = cave.cmds.length;
  cave.cmds.push(["UnionEthan"], ["End"]);
  for (const [x,y] of [[31,7],[32,6]]) maps.UnionCave_1F.triggers.push({
    x,y,script:"hgss:D25R0101:UnionEthan?VAR_UNION_ETHAN=0"
  });
  // Some routes have more HGSS harvest spots than trees painted on
  // the GBA map. Reuse the local 16px tree, keeping every colour and ID.
  for (const map of Object.values(maps)) {
    if (map.region !== "johto") continue;
    const trees = map.people.filter(p => p.script?.startsWith("hgss_apricorn:"));
    const source = trees.find(p => p.drawnOnMap);
    if (!source) continue;
    for (const tree of trees) {
      if (tree.drawnOnMap) continue;
      (map.apricornTiles ||= []).push([source.x,source.y,tree.x,tree.y]);
      tree.drawnOnMap = true;
    }
  }
  // Water-only maps use the land route at the same point in the journey.
  const fishingLand = {
    NewBarkTown:"Route29", CherrygroveCity:"Route30", VioletCity:"Route31",
    EcruteakCity:"Route37", OlivineCity:"Route39", Route40:"Route39",
    Route41:"WhirlIslands_1F", CianwoodCity:"WhirlIslands_1F",
    LakeOfRage:"Route43", BlackthornCity:"Route45", DragonsDen:"Route45",
    CliffEdgeGate:"Route47"
  };
  // Update the source slots so regular fishing, individual rods and DexNav
  // agree. Keep HGSS species, odds, and rod progression intact.
  for (const map of Object.values(maps)) {
    if (map.region !== "johto" || !map.fishing) continue;
    const land = (maps[fishingLand[map.name]] || map).wild.slots;
    const min = Math.min(...land.map(s => s.min));
    const max = Math.max(...land.map(s => s.max));
    for (const rod of Object.values(map.fishing.rods)) {
      for (const slot of rod.slots) Object.assign(slot, {min, max});
    }
  }
  // Take five percentage points from the two most common slots.
  for (const [map, level] of [["DarkCave_Route31Side",4],["DarkCave_Route45Side",23]]) {
    const table = maps[map].wild;
    table.weights = [...World.LAND_SLOT_WEIGHTS,5];
    table.weights[0] -= 3;
    table.weights[1] -= 2;
    table.slots.push({species:"Larvitar", min:level, max:level});
  }
  // Both versions put Nidoran in the first four slots and in morning
  // alternatives. Redistribute their share among the other local species.
  Object.assign(maps.Route36.wild, {
    weights: [44,26,13,12,5],
    slots: [
      {species:"Pidgey", night:"Hoothoot", min:13, max:13},
      {species:"Growlithe", alt:"Vulpix", min:13, max:13},
      {species:"Stantler", min:13, max:13},
      {species:"Growlithe", morning:"Pidgey", night:"Hoothoot",
       alt:"Vulpix", altMorning:"Pidgey", altNight:"Hoothoot", min:15, max:15},
      {species:"Houndour", min:12, max:12}
    ]
  });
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

// Both approaches to the Elder enter from the right of Silver's aisle.
// Keep HGSS's dialogue, music and Escape Rope spin on the local floor plan.
(() => {
  const tower = window.WORLD_MAPS.SproutTower_3F;
  const silver = tower.people.find(p => p.localId === "obj_D15R0103_gsrivel");
  silver.y = 4;
  // The transition normally copies this flag only when re-entering the tower.
  // Use it directly so rebuilding the people list cannot bring Silver back.
  silver.hgssFlag = "FLAG_UNK_078";
  const scene = window.JOHTO_SCRIPTS.zones.D15R0103;
  const approach = scene.cmds.findIndex(([op,id,label]) =>
    op === "ApplyMovement" && id === silver.localId && label === "_00D8");
  scene.cmds[approach] = ["SceneMovement",silver.localId,"to:11,7","to:player"];
  // Turn together before Silver speaks, then look back toward the Elder.
  scene.cmds[approach+1] = ["SceneMovement","player","delay_24","face_left"];
  const cameraReturn = scene.cmds.findIndex(([op,id,label]) =>
    op === "ApplyMovement" && id === 241 && label === "_00C8");
  scene.cmds[cameraReturn] = ["SceneMovement","player","face_up"];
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
