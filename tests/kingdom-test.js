// Exercise the real program through its stage exits. Script player height
// and horizontal speed to skip platforming without skipping pipe/goal logic.
"use strict";
const assert = require("node:assert/strict");
const {NES} = require("../vendor/jsnes/jsnes.min.js");
global.window = global;
let memory, ppu;
global.jsnes = {NES:class extends NES {
  constructor(opts) { super(opts); memory=this.cpu.mem; }
  loadROM(data) { super.loadROM(data); memory=this.cpu.mem; ppu=this.ppu; }
}};
require("../data/kingdom.js");
require("../game/kingdom.js");
assert.throws(()=>Kingdom.start(5,()=>{}),RangeError);
assert.throws(()=>Kingdom.start(1,()=>{},5),RangeError);
// Expected area IDs once the opening pipe transitions have finished.
const ids=[[40,37,39,98],[36,53,32,99],[194,65,44,97]];
for (const world of [2,3,4]) for (const stage of [1,2,3,4]) {
  const game=Kingdom.start(stage,()=>{},world);
  const intro=stage===2 && world!==3;
  for(let i=0;i<(intro?570:220);i++) assert.equal(game.step(),null);
  assert.equal(memory[0x75f],world-1);
  assert.equal(memory[0x75c],stage-1);
  assert.equal(memory[0x750],ids[world-2][stage-1]);
  assert.equal(memory[14],8);
  if(stage===4) memory[0x770]=2;
  else memory[0x75c]++;
  assert.equal(game.step(),"Stage clear!");
}
console.log("Worlds 2–4 stage starts and clear detection passed");
// Travel beyond both NES pages and return before finishing 1-1.
function roundTrip(game) {
  const cameraX=()=>memory[0x71a]*256+memory[0x71c];
  const original=memory.slice(0x500,0x5d0);
  const originalTiles=ppu.nameTable[0].tile.slice(128);
  for(const direction of [1,-1]) {
    game.button(7,direction===1);
    game.button(6,direction===-1);
    for(let i=0;i<550;i++) {
      memory[0xce]=32;
      memory[0xb5]=1;
      memory[0x9f]=0;
      memory[0x79f]=5;
      memory[0x57]=direction*40;
      assert.equal(game.step(),null);
    }
    if(direction===1) assert(cameraX()>700);
  }
  assert.equal(cameraX(),0);
  assert.deepEqual(memory.slice(0x500,0x5d0),original);
  assert.deepEqual(ppu.nameTable[0].tile.slice(128),originalTiles);
  game.button(6,false);
}
for (const stage of [1,2,3,4]) {
  const game=Kingdom.start(stage,()=>{});
  const start=stage===2?560:220;
  let result;
  for(let f=1;f<=4000 && !result;f++) {
    if(f===start) {
      assert.equal(memory[0x75c],stage-1);
      assert.equal(memory[0x760],[0,2,3,4][stage-1]);
      assert.equal(memory[0x77a],0);
      if(stage===1) roundTrip(game);
      game.button(7,true);
      game.button(1,true);
    }
    if(f>start && memory[14]===8) {
      let y=32;
      // Cross the ceiling, drop to the exit pipe, then touch the flag.
      if(stage===2) y=f<1590?0:f<1900?128:32;
      // Descend to the bridge and reach the axe.
      if(stage===4) y=memory[0x6d]>=8?96:memory[0x6d]>=6?117:32;
      memory[0xce]=y;
      memory[0xb5]=1;
      memory[0x57]=stage===2 && f>1580 && f<1900?16:40;
      memory[0x9f]=0;
      memory[0x79f]=5;
    }
    result=game.step();
  }
  assert.equal(result,"Stage clear!");
  console.log("Stage 1-"+stage+" exit detected");
}
// No position changes here. Walking into the first enemy should restart
// the same stage as player one until all three lives are exhausted.
const game=Kingdom.start(1,()=>{});
let result;
for(let f=1;f<=2300 && !result;f++) {
  if(f===220) game.button(7,true);
  result=game.step();
  assert.equal(memory[0x753],0);
}
assert.equal(result,"Game over");
console.log("Single-player retries and game over passed");
