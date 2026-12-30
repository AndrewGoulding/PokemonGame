// The Classic NES Series game drives movement, enemies, pipes and checkpoints.
// Only the boundaries between stages belong to the realm map.
window.Kingdom = (() => {
  "use strict";
  // The pipe intro before stage two occupies an extra area except in World 3.
  const areas = [[0,1,3,4],[0,1,3,4],[0,1,2,3],[0,1,3,4]];
  const level = 0x75c, world = 0x75f, area = 0x760, pointer = 0x750, mode = 0x770;
  function start(stage, onFrame, number=1) {
    if (!Number.isInteger(number) || !areas[number-1]) throw RangeError("Unknown world");
    if (!Number.isInteger(stage) || stage<1 || stage>4) throw RangeError("Unknown stage");
    const nes = new jsnes.NES({emulateSound:false,onFrame});
    nes.loadROM(Uint8Array.from(atob(KINGDOM_DATA.stages), c=>c.charCodeAt(0)));
    nes.ppu.clipToTvSize = false;
    const m = nes.cpu.mem;
    // Start one-player mode after the title menu initializes, before the
    // first level header is read. Read the area pointer from the game's table.
    for (let i=0;i<45;i++) nes.frame();
    m[0x77a] = 0; // The GBA port defaults to alternating players after a death.
    nes.buttonDown(1,3);
    nes.frame();
    nes.buttonUp(1,3);
    m[world] = number-1;
    m[level] = stage-1;
    m[area] = areas[number-1][stage-1];
    m[pointer] = m[0x9cbc + m[0x9cb4 + number-1] + m[area]];
    return {
      button(id, down) {
        if (down) nes.buttonDown(1,id);
        else nes.buttonUp(1,id);
      },
      step() {
        nes.frame();
        if (m[mode]===3) return "Game over";
        // A warp pipe leading to another world is not a stage clear.
        if (m[world]!==number-1) return "Warp zone";
        if (m[level]===stage || (stage===4 && m[mode]===2)) return "Stage clear!";
        return null;
      }
    };
  }
  return {start};
})();
