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
})();
