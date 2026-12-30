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
})();
