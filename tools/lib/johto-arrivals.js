// Apply after the town's Center and the Heart & Soul door locations have been installed.
(function () {
  const W = window.WORLD_MAPS, town = W.NewBarkTown, J = window.JOHTO_SCRIPTS;
  if (!town || !town.pokecenterDoor) return;

  // The route now runs east of the greeter. Approach the actual trigger tile.
  const route = W.Route27;
  route.sceneMoves = route.sceneMoves || {};
  for (const move of ["_00B0", "_00B8", "_00C4"]) route.sceneMoves["obj_R27_gsbigman " + move] = ["to:player"];

  // On Route 30 the path passes east of the house. The man comes to
  // the player, who stays on the trigger tile instead of walking to him.
  const road = W.Route30, man = "obj_R30_gsmiddleman1";
  const door = road.warps.find(w => w.map === "Route30_ApricornHouse");
  const porch = door.x + "," + (door.y + 1);
  const moves = road.sceneMoves = road.sceneMoves || {};
  moves[man + " _01B0"] = ["at:" + door.x + "," + door.y, "walk_down"];
  moves[man + " _01C4"] = ["recall_follower", "to:player"];
  for (const label of ["_01D4", "_01E8", "_01FC", "_0210"]) moves["player " + label] = ["face:" + man];
  moves[man + " _01CC"] = ["to:" + porch, "face_up"];
  moves[man + " _01B8"] = ["walk_up", "set_invisible", "release_follower"];

  // Mr. Pokémon meets visitors at the entrance. The original trip across
  // the room to fetch the Egg/Orb goes through furniture in this house.
  const house = W.Route30_MrPokemonsHouse;
  const host = "obj_R30R0201_gsgentleman", oak = "obj_R30R0201_ookido";
  const visit = house.sceneMoves = house.sceneMoves || {};
  for (const label of ["_03B4", "_02D8"]) visit[host + " " + label] = ["to:player"];
  visit[host + " _03C4"] = ["to:5,6", "face_down"];
  visit["player _0404"] = ["to:5,7", "face_up"];
  visit[host + " _03E4"] = ["face:player"];
  visit[oak + " _0424"] = ["to:6,7", "face_player"];
  visit["player _0414"] = ["face:" + oak];
  for (const label of ["_0438", "_0444"]) visit[oak + " " + label] = ["face_player"];
  visit[oak + " _0450"] = ["to:5,8", "face_down", "set_invisible"];

  // The exterior staircase already has a two-way door. Its landing must stay clear.
  town.triggers = town.triggers.filter(t => !t.script.startsWith("hgss:T20:scr_seq_T20_010?"));
  const marill = town.people.find(p => p.localId === "obj_T20_tsure_poke_static_marill");
  Object.assign(marill, { x: 13, y: 16, movement: "face_down" });

  // Replace only interactions, leaving the story's movement and scene labels intact.
  function greeting(zone, label, person, pages) {
    const z = J.zones[zone], id = label + "_greeting";
    person.text = J.messages[id] = pages;
    z.labels[label] = z.cmds.length;
    z.cmds.push(["SimpleNPCMsg", id], ["End"]);
  }
  greeting("T20", "scr_seq_T20_005", marill, ["MARILL: Murfu!"]);
  greeting("T20", "scr_seq_T20_007", town.signs.find(s => s.script.endsWith("_007")), ["Ethan's House"]);
  const home = W.NewBarkTown_PlayerHouse_1F;
  home.title = "Ethan's House";
  W.NewBarkTown_PlayerHouse_2F.title = "Ethan's House · 2F";
  greeting("T20R0201", "scr_seq_T20R0201_001", home.people.find(p => p.localId === "obj_T20R0201_gsmama"),
    ["Oh! You're the Champion of Kanto!", "I'm Ethan's mom. Welcome to\nNew Bark Town!", "Ethan will be so excited to hear\nyou stopped by!"]);

  // Heart & Soul marks the upward escalator as a cave entrance.
  for (const m of Object.values(W)) {
    if (!m.name.endsWith("_PokemonCenter_1F")) continue;
    for (const w of m.warps) {
      const i = w.y * m.width + w.x;
      if (w.map === m.name.replace(/1F$/, "2F") && m.behavior[i] === 0x60) m.behavior[i] = 0x6a;
    }
  }

  // Elm's lab has a desk PC on the left and a three-tile table on the right.
  const room = W.NewBarkTown_ElmsLab, lab = J.zones.T20R0101;
  const table = "hgss:T20R0101:scr_seq_T20R0101_012";
  room.signs = room.signs.filter(s => s.script !== table);
  ["Chikorita", "Cyndaquil", "Totodile"].forEach((starter, i) => {
    room.people.push({ id: 20+i, localId: "ElmBall_" + starter, starter, x: 8+i, y: 4,
      movement: "face_down", script: table, hgssFlag: "FLAG_GOT_STARTER",
      sprite: "item_ball", width: 16, height: 16, frames: 1, inanimate: true });
  });
  // Bypass the original four approach lanes and rejoin the existing dialogue.
  lab.labels.scr_seq_T20R0101_011 = lab.cmds.length;
  lab.cmds.push(["ScrCmd_609"], ["LockAll"], ["GoToIfSet", "FLAG_ELMS_LAB_PREVENT_PLAYER_ESCAPE", "_0197"],
    ["ElmApproach"], ["GoTo", "_0145"]);
  // After naming and walking back to Elm, use the unused follower cue for Ethan.
  const gearIntro = lab.cmds.findIndex(c => c[1] === "msg_0543_T20R0101_00010");
  if (lab.cmds[gearIntro - 1]?.[0] !== "FollowingPokemonMovement") throw Error("Missing lab battle cue");
  lab.cmds[gearIntro - 1] = ["EthanBattle"];
  room.sceneMoves = Object.assign({}, room.sceneMoves, {
    "obj_T20R0101_doctor _01F4": ["emote_exclamation_mark", "to:3,3", "face_down", "delay_32"],
    "obj_T20R0101_doctor _0204": ["to:6,4", "face:player"],
    "player _0370": ["to:6,5", "face_up"],
    "obj_T20R0101_doctor _0388": ["face_down"]
  });
  for (const id of ["msg_0543_T20R0101_00000", "msg_0543_T20R0101_00001"]) {
    const pages = J.messages[id];
    pages[pages.length - 1] = "See those three Poké Balls on the\ntable to your right?";
  }
  J.messages.msg_0543_T20R0101_00006 = ["Professor Elm: The Poké Balls are\non the table to your right."];

  // Local paths for the remapped lab and town. Keep the original reward and
  // phone registration sequences, but approach the actual trigger tile.
  const outdoor = J.zones.T20, aide = "obj_T20R0101_assistantm", elm = "obj_T20_doctor";
  function scene(zone, label, ...commands) {
    zone.labels[label] = zone.cmds.length;
    zone.cmds.push(...commands, ["ReleaseAll"], ["End"]);
  }
  function walk(who, ...moves) {
    return [["SceneMovement", who, ...moves], ["WaitMovement"]];
  }
  // Oak knows the player from Kanto. Retain the Johto story flag and
  // phone exchange, without giving or upgrading the player's Pokédex.
  const visitScript = J.zones.R30R0201;
  const dex = visitScript.cmds.findIndex(c => c[0] === "GivePokedex");
  if (dex < 0 || visitScript.cmds[dex+1][1] !== "FLAG_GOT_POKEDEX") throw Error("Missing Oak scene");
  for (const offset of [-1,0,2,3]) visitScript.cmds[dex+offset] = ["Nop"];
  delete J.messages.msg_0377_R30R0201_00012;
  J.messages.msg_0377_R30R0201_00011 = ["I look forward to seeing what\nyou discover here in Johto!"];

  // Silver approaches from Route 29. Keep the original starter-dependent
  // battle and let all three outcomes rejoin the same Trainer Card scene.
  const city = J.zones.T21, rival = "obj_T21_gsrivel";
  const battle = city.cmds.findIndex((c,i) => i > city.labels.scr_seq_T21_003 && c[0] === "GetStarterChoice");
  if (battle < 0) throw Error("Missing Silver battle");
  city.labels.silverBattle = battle;
  scene(city, "scr_seq_T21_003", ["LockAll"], ["FadeOutBGM",0,3],
    ...walk("player","recall_follower","emote_exclamation_mark"),
    ["CallStd","std_play_rival_intro_music"], ...walk(rival,"at:57,10","to:player"),
    ...walk("player","face:" + rival), ["NPCMsg","msg_0550_T21_00013"], ["CloseMsg"],
    ...walk("player","release_follower"), ["GoTo","silverBattle"]);
  // The last starter branch falls through instead of jumping to _072F.
  city.cmds[city.labels._072F] = ["GoTo","silverCard"];
  scene(city, "silverCard", ["CallStd","std_play_rival_outro_music"],
    ...walk(rival,"face_player"), ["NPCMsg","msg_0550_T21_00014"], ["CloseMsg"],
    ...walk(rival,"emote_exclamation_mark"), ["NPCMsg","msg_0550_T21_00015"], ["CloseMsg"],
    ...walk("player","recall_follower"), ...walk(rival,"to:41,10"), ["HidePerson",rival],
    ...walk("player","release_follower"), ["SetFlag","FLAG_HIDE_CHERRYGROVE_RIVAL"],
    ["CallStd","std_fade_end_rival_outro_music"], ["SetVar","VAR_SCENE_CHERRYGROVE_CITY_OW",4],
    ["SetFlag","FLAG_MET_PASSERBY_BOY"]);

  // Arm the officer once per lab visit. Flying home before meeting Silver
  // leaves the persistent lab phase and the Mystery Egg untouched.
  const cop = "obj_T20R0101_policeman", witness = "obj_T20R0101_var_1", professor = "obj_T20R0101_doctor";
  const theft = "scr_seq_T20R0101_002", armed = "VAR_TEMP_LAB_THEFT";
  const arrival = lab.cmds.findIndex(c => c[0] === "Compare" && c[1] === "VAR_SCENE_ELMS_LAB" && c[2] === 3);
  if (arrival < 0 || lab.cmds[arrival+2][1] !== professor) throw Error("Missing lab return");
  lab.cmds[arrival+2] = ["SetVar",armed,3];
  lab.hdr.frame.find(row => row[2] === theft)[0] = armed;
  Object.assign(room.people.find(p => p.localId === cop), {
    x:6, y:5, movement:"face_down", script:"hgss:T20R0101:officerDirections"
  });
  J.messages.officerDirections = ["Officer: The suspect was last seen\nin Cherrygrove City.",
    "Go to Cherrygrove City and battle\nhim. Then come back here."];
  scene(lab,"officerDirections",["SimpleNPCMsg","officerDirections"]);
  scene(lab,"earlyReturn",["NPCMsg","officerDirections"],["CloseMsg"],...walk("player","release_follower"));

  const finish = lab.cmds.findIndex(c => c[0] === "SetFlag" && c[1] === "FLAG_HIDE_ROUTE_30_BATTLERS");
  if (finish < 0) throw Error("Missing Route 30 unlock");
  lab.labels.finishTheft = finish;
  const line = n => "msg_0543_T20R0101_" + String(n).padStart(5,"0");
  for (const n of [36,37]) J.messages[line(n)] = ["Professor Elm: You've already won\nthe title in Kanto."];
  for (const n of [38,39]) J.messages[line(n)] = ["Maybe you can become Champion\nof this region, too!"];
  scene(lab,theft,["LockAll"],["SetVar",armed,0],
    ...walk("player","recall_follower","to:6,6","face_up"), ...walk(cop,"face_player"),
    ["GoToIfUnset","FLAG_MET_PASSERBY_BOY","earlyReturn"],
    ["NPCMsg",line(23)],["CloseMsg"],["PlaySE",1538],["CallStd","std_play_friend_music"],
    ...walk(witness,"at:6,12","to:5,6","face_right"), ...walk("player","face_left"), ...walk(cop,"face_left"),
    ["GenderMsgBox",line(24),line(25)],["CloseMsg"],
    ...walk("player","face_up"), ...walk(cop,"face_player"),
    ["NPCMsg",line(26)],["CloseMsg"],["CallStd","std_fade_end_friend_music"],
    // Silver has a fixed name. No fade or naming screen is needed.
    ["NameRival","VAR_SPECIAL_RESULT"],["BufferRivalsName",1],["NPCMsg",line(27)],["CloseMsg"],
    ["NPCMsg",line(28)],["CloseMsg"], ...walk(cop,"to:7,6","to:7,11","to:6,12","face_down"),
    ["PlaySE",1538],["HidePerson",cop],["SetFlag","FLAG_HIDE_ELMS_LAB_OFFICER"],
    ...walk("player","face_left"),["BufferPlayersName",0],["GenderMsgBox",line(30),line(31)],["CloseMsg"],
    ...walk(witness,"to:6,12","face_down"),["PlaySE",1538],["HidePerson",witness],
    ["SetFlag","FLAG_HIDE_NEW_BARK_FRIENDS_ROOM_FRIEND"],["SetFlag","FLAG_HIDE_ELMS_LAB_FRIEND"],
    ["SetFlag","FLAG_GAVE_RIVAL_NAME_TO_OFFICER"],
    ...walk("player","to:6,4","face_up"),...walk(professor,"face_player"),
    ["GenderMsgBox",line(32),line(33)],["CloseMsg"],["NPCMsg",line(34)],
    ["PlayFanfare",1185],["WaitFanfare"],["TakeItemNoCheck","mystery-egg",1],
    ["NPCMsg",line(35)],["CloseMsg"],["GenderMsgBox",line(36),line(37)],
    ["GenderMsgBox",line(38),line(39)],["CloseMsg"],...walk("player","release_follower"),
    ["GoTo","finishTheft"]);

  scene(lab, "scr_seq_T20R0101_003", ["LockAll"],
    ...walk(aide, "to:player"), ...walk("player", "face:" + aide),
    ...lab.cmds.slice(lab.labels._06D4, lab.labels._06D4 + 11),
    ...walk(aide, "to:9,9", "face_down"));

  // The Pokégear branch only. Elm comes from the lab door and returns there.
  scene(outdoor, "_075A", ["ShowPerson", elm], ...walk(elm, "at:10,10", "face_left"),
    ["NPCMsg", "msg_0542_T20_00017"], ["CloseMsg"],
    ...walk(elm, "to:player"), ...walk("player", "face:" + elm),
    ...outdoor.cmds.slice(outdoor.labels._0892, outdoor.labels._0892 + 9),
    ...walk(elm, "to:10,10", "face_up"), ["HidePerson", elm],
    ["SetVar", "VAR_SCENE_NEW_BARK_WEST_EXIT", 1]);

  // Silver stands in the recess beside the lab window. Its only open side is west.
  const silver = "obj_T20_gsrivel";
  scene(outdoor, "scr_seq_T20_000", ["LockAll"], ...walk("player", "recall_follower"),
    ["NPCMsg", "msg_0542_T20_00013"], ["CloseMsg"], ...walk(silver, "face_player"),
    ["NPCMsg", "msg_0542_T20_00014"], ["CloseMsg"],
    ...walk("player", "lock_facing_direction", "walk_fast_left", "unlock_facing_direction", "release_follower"),
    ...walk(silver, "face_up"));

  // Start Lyra on the path and Marill on its normal tile. The original
  // on-load positions collapse onto one tile on this version of New Bark.
  const friend = town.people.find(p => p.localId === "obj_T20_var_1");
  Object.assign(friend, {x:14, y:11, movement:"face_left"});
  delete friend.girlLook;
  for (const cmd of outdoor.cmds) {
    if (cmd[0] === "MovePersonFacing" && [friend.localId, marill.localId].includes(cmd[1])) cmd[0] = "Nop";
  }
  window.WORLD_TRAINERS.HGSS_LYRA_NEW_BARK = {
    className:"Pokémon Trainer", name:"Lyra", pic:"hgss_lyra", music:"mus_encounter_girl",
    party:[{species:"Marill", level:5, iv:50}], defeat:["We gave it our best shot, Marill!"]
  };
  J.messages.lyraHello = ["Lyra: Marill! There you are!", "Hi! I'm Lyra. What's your name?"];
  J.messages.lyraChallenge = ["Lyra: {BUF0}? Nice to meet you!", "Is that one of Professor Elm's Pokémon? Marill and I would love to battle you!"];
  J.messages.lyraBye = ["Lyra: Thanks for the battle, {BUF0}! Come on, Marill. Let's go practice!"];
  scene(outdoor, "scr_seq_T20_008", ["LockAll"], ["CallStd", "std_play_friend_music"],
    ...walk(friend.localId, "to:player"), ...walk("player", "face:" + friend.localId),
    ...walk(marill.localId, "to:11,11", "face:" + friend.localId),
    ["NPCMsg", "lyraHello"], ["BufferPlayersName", 0], ["NPCMsg", "lyraChallenge"], ["CloseMsg"],
    ["CallStd", "std_fade_end_friend_music"],
    // Finish the one-time trigger before battle so a blackout cannot retrigger it.
    ["SetVar", "VAR_SCENE_NEW_BARK_TOWN_OW", 2],
    ["SetFlag", "FLAG_HIDE_NEW_BARK_MARILL"], ["SetFlag", "FLAG_HIDE_NEW_BARK_FRIEND"],
    ["TrainerBattle", "HGSS_LYRA_NEW_BARK"], ["NPCMsg", "lyraBye"], ["CloseMsg"],
    ...walk(friend.localId, "to:14,11"), ...walk(marill.localId, "to:13,11"),
    ["HidePerson", marill.localId], ["HidePerson", friend.localId]);
})();
