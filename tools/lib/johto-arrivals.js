// Apply after the town's Center and the Heart & Soul door locations have been installed.
(function () {
  const W = window.WORLD_MAPS, town = W.NewBarkTown, J = window.JOHTO_SCRIPTS;
  if (!town || !town.pokecenterDoor) return;

  // The route now runs east of the greeter. Approach the actual trigger tile.
  const route = W.Route27;
  route.sceneMoves = route.sceneMoves || {};
  for (const move of ["_00B0", "_00B8", "_00C4"]) route.sceneMoves["obj_R27_gsbigman " + move] = ["to:player"];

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
