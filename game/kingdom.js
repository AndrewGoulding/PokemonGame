// The Classic NES Series game drives movement, enemies, pipes and checkpoints.
// The realm adds stage selection and a camera that can revisit old terrain.
window.Kingdom = (() => {
  "use strict";
  // The pipe intro before stage two occupies an extra area except in World 3.
  const areas = [[0,1,3,4],[0,1,3,4],[0,1,2,3],[0,1,3,4]];
  const level = 0x75c, world = 0x75f, area = 0x760, pointer = 0x750, mode = 0x770;
  // The NES streams terrain into two alternating 256px pages. Save each
  // retired strip before the level loader reuses its slot. A 32px strip
  // includes whole palette attributes and two columns of solid blocks.
  function camera(nes) {
    const m=nes.cpu.mem, ppu=nes.ppu;
    const retired=[], ahead=[];
    let origin=null, frontier, pending;
    function exchange(x, replacement) {
      const page=(x>>8)&1, col=(x&255)>>4;
      const table=ppu.nameTable[page], saved=new Uint8Array(26+26*8+7);
      let offset=0;
      function transfer(array,start,width) {
        saved.set(array.subarray(start,start+width),offset);
        if(replacement) array.set(replacement.subarray(offset,offset+width),start);
        offset+=width;
      }
      for(let row=0;row<13;row++) transfer(m,0x500+208*page+16*row+col,2);
      // Leave the four HUD rows alone, including the sprite-zero split.
      for(let row=4;row<30;row++) {
        const start=row*32+2*col;
        transfer(table.tile,start,4);
        transfer(table.attrib,start,4);
        if(replacement) ppu.vramMem.set(table.tile.subarray(start,start+4),0x2000+page*1024+start);
      }
      for(let row=1;row<8;row++) transfer(ppu.vramMem,0x23c0+page*1024+8*row+col/2,1);
      return saved;
    }
    function scroll(x) {
      m[0x71a]=x>>8;
      m[0x71c]=m[0x73f]=x&255;
      m[0x71b]=(x+255)>>8;
      m[0x71d]=(x+255)&255;
      m[0x778]=(m[0x778]&254)|((x>>8)&1);
    }
    return function update() {
      if(m[mode]!==1 || m[0x772]!==3) {
        origin=null;
        pending=undefined;
        retired.length=ahead.length=0;
        return;
      }
      let left=256*m[0x71a]+m[0x71c];
      if(origin===null) {
        if(m[14]!==8) return;
        origin=frontier=left;
      }
      const playerX=256*m[0x6d]+m[0x86];
      // Keep a left margin while walking back. The original engine still
      // controls forward movement, pipe transitions and scripted sequences.
      if(m[14]===8 && playerX<left+64 && left>origin && !m[0x71f]) {
        if(left===frontier) pending=m[0x73d];
        left=Math.max(origin,left-4,playerX-64);
        scroll(left);
      }
      // Near a goal the engine locks forward scrolling. It may still
      // retrace the already revealed section up to that exact lock point.
      if(m[14]===8 && m[0x723] && left<frontier && playerX>left+112) {
        left=Math.min(frontier,left+4,playerX-112);
        scroll(left);
      }
      // Only new ground should advance the one-way level parser.
      if(left<frontier) m[0x73d]=0;
      else {
        if(pending!==undefined) {
          m[0x73d]=pending+left-frontier;
          pending=undefined;
        }
        frontier=left;
      }
      const strips=Math.max(0,Math.floor(left/32)-Math.floor(origin/32)-1);
      const base=origin&~31;
      while(retired.length>strips) {
        const data=retired.pop();
        ahead.push(exchange(base+32*retired.length,data));
      }
      while(retired.length<strips) {
        retired.push(exchange(base+32*retired.length,ahead.pop()));
      }
    };
  }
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
    const updateCamera=camera(nes);
    return {
      button(id, down) {
        if (down) nes.buttonDown(1,id);
        else nes.buttonUp(1,id);
      },
      step() {
        nes.frame();
        updateCamera();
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
