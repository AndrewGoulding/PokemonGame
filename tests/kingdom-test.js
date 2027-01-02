// Controller-only runs at 60 Hz. Each character represents nine frames.
// . continues right, J presses jump, R releases, A taps again, W waits.
"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/kingdom.js");
require("../game/kingdom.js");
assert.equal(KINGDOM_DATA.stages,undefined);
assert.equal(KINGDOM_DATA.levels.length,16);
assert.throws(()=>Kingdom.start(5),RangeError);
assert.throws(()=>Kingdom.start(1,5),RangeError);
const runs=[
  ".......JR.......JR...JRJ.A.R....J..R......JRJ.........ARJ...AR.J...........A..R..J.R.WWJ.AR.JR....J.R.JR....J.......A.R...JR.JRJ.....A", // 1-1
  "...JR....JR...J.R....J......A....WJWJWW.W.JA..........A..............A..R...J.........RJR....J.R..J.R..JR....JR.....JRJWJ.R......J", // 1-2
  ".......J.R..JR......WJW..JW.JRJ......AR..J...AR.JRWJ.R.JR....JR...J....AR...J.......AR.....JR.JR......J", // 1-3
  "......J..........A.............................AR....JR....JR............J..R.JR......J..R...J", // 1-4
  ".......JR...JR..JR.......JR.............J.W.J.R......J......A...............A.R..JRJ...AR.....J.........A..R..JRWJ.R...J........A............AR..J..AR....J..R.J..R......J", // 2-1
  "......J...........A..A........A.AAR......J.AA.AAR......J.R.........JAAA....A.AAR..........J...A..................A..A..............AAA.......A..A.......AAR.........J.....A.A.AAR..J.......A...........AA..........A..A.R.JRJ.....A", // 2-2
  "....JR..................................JRJ.......A..R.......J.R.....JR.....J..R.JR...................JR.....JRJ....A...............A..R..JR.J.R.......J", // 2-3
  ".........J..R..JR.................................JR....JRJ.......A..R..JR......J.....WW.WWWWWWWJ......A", // 2-4
  "........J..RJR....J.WWW.J......A.WWWJ.A..R..J......AR....J.R......JR...JRWJR.......JR....J..R..J.....A.R....J....A....WW.JA..WW.J.A.....A.R.......J", // 3-1
  ".....JR........JR....JR....J.R........J.R......J.R.J.................AR........J.R..J.R.....JRJ...AR.......JRJ..A..R.....JR....JR..J.R.JRJ.....A", // 3-2
  "........JR..J..R.J.R..JRJ........A..AR......J........A.......AR..J.R...JRJ.......R.....JR...........J", // 3-3
  ".JWJ.....AR.J.A..RJ..AR........J.......AR........WJWWWWWJR..J.......A...AR...JR...J........AR.WJWWWWWWJWJ.....A", // 3-4
  "...........J.R....JR..............................JR.............JR..WJ....A.........................A..WWJR.........J........AR.......J..R..J..R............J..RJ..R.....J", // 4-1
  "......JR...JR....J..........A.R...JR..........J.......A......R..J....RJ..A........ARJ.AR..........JR...J..R..JWW.WWWWWWWWWJ.......A..R........J....A.WJA.R....J.R.JRJ.....A", // 4-2
  ".....JRJ....AR.JR...J...R..J....AR.WWJ..A....A.R.JR.........JR....JR..J.R...........JR..JR........J", // 4-3
  ".............W.WJWWWWWJ....................AR..JR...J..R....J", // 4-4
];
const castleApproach="....JR...JR....J..A..A..........................A......A..R.J...A";
function drive(game,commands) {
  let jump=false;
  for(const action of commands) {
    jump=action==="J" || action==="A" || (action==="." && jump);
    if(action==="A") game.button("jump",false);
    game.button("jump",jump);
    game.button("right",action!=="W");
    for(let f=0;f<9;f++) game.step();
  }
}
for(const [i,commands] of runs.entries()) {
  const world=(i>>2)+1,stage=i%4+1;
  const game=Kingdom.start(stage,world), s=game.state;
  game.button("run",true);
  if(i===15) {
    // Drop into the middle route, then turn left to find the lower passage.
    drive(game,castleApproach);
    game.button("jump",false);game.button("right",false);
    game.button("left",true);
    while(s.p.vx>0 && s.tick<605) game.step();
    game.button("left",false);
    while(s.p.y<127 && s.tick<620) game.step();
    game.button("left",true);
    while(s.p.x>95.25*16 && s.tick<650) game.step();
    game.button("left",false);game.button("right",true);
    while(s.p.y<163 && s.tick<660) game.step();
  }
  drive(game,commands);
  let result;
  for(let f=0;f<80 && !result;f++) result=game.step();
  assert.equal(result,"Stage clear!",world+"-"+stage+" at "+s.p.x+","+s.p.y);
  assert.equal(s.lives,3);
  if(stage===2 && world!==3) assert.equal(s.room,"exit");
}
console.log("All 16 native stages cleared with controller inputs.");
const game=Kingdom.start(1);
game.button("right",true);
for(let i=0;i<145;i++) game.step();
assert(game.state.camera>50);
game.button("right",false);
game.button("left",true);
for(let i=0;i<200;i++) game.step();
assert.equal(game.state.camera,0);
game.button("left",false);
game.button("right",true);
let result;
for(let i=0;i<1700 && !result;i++) result=game.step();
assert.equal(result,"Game over");
console.log("Backtracking, retries and game over passed.");

// Isolate each bonus entrance and verify the return pipe and persistent terrain.
for(const [i,exit] of [[0,163],[1,109],[4,126],[8,103],[12,163],[13,131]]) {
  const trip=Kingdom.start(i%4+1,(i>>2)+1), s=trip.state;
  const cells=s.cells, entrance=cells.findIndex(v=>(v&255)===16);
  s.p.x=Math.floor(entrance/13)*16+8;
  s.p.y=(entrance%13)*16;
  trip.button("down",true);trip.step();
  assert.equal(s.room,"bonus");
  trip.button("down",false);trip.button("right",true);
  for(let t=0;t<240 && s.room==="bonus";t++) {
    if(t===2) trip.button("jump",true);
    if(t===28) trip.button("jump",false);
    trip.step();
  }
  assert.equal(s.room,"main");
  assert.equal(s.cells,cells);
  assert.equal(s.p.x,exit*16+8);
  assert.equal(s.cells[exit*13+s.p.y/16]&255,18);
}
for(const [column,kind] of [[16,"coin"],[21,"mushroom"]]) {
  const level=Kingdom.start(1),s=level.state;
  s.actors=[];s.p.x=column*16+2;
  level.step();level.button("jump",true);
  for(let i=0;i<14;i++) level.step();
  assert.equal(s.cells[column*13+7]&255,196);
  if(kind==="coin") assert.equal(s.coins,1);
  else assert(s.actors.some(a=>a.kind===kind));
}
console.log("Bonus room returns and question blocks passed.");

// Strike the actual terrain from the floor, including jumps straddling two blocks.
function strike(game,x,power=0,offset=2) {
  const s=game.state;
  Object.assign(s.p,{x:x*16+offset,y:176,power,h:power?30:15,vy:0,vx:0});
  game.button("jump",false);game.step();
  game.button("jump",true);
  for(let i=0;i<12;i++) game.step();
}
for(const power of [0,1]) {
  const game=Kingdom.start(2),s=game.state;
  s.actors=[];s.coins=99;
  strike(game,40,power);
  assert.equal(s.coins,0);
  assert.equal(s.lives,4);
  assert.equal(s.cells[40*13+6],0);
  assert.equal(s.cells[40*13+7]&255,power?0:82);
  assert.equal(s.pops.length,1);
  for(let i=0;i<35;i++)game.step();
  assert.equal(s.pops.length,0);
  strike(game,40,power);
  assert.equal(s.coins,0);
}
for(const power of [0,1]) {
  const game=Kingdom.start(1),s=game.state;
  s.actors=[];
  strike(game,21,power,-3);
  const item=s.actors[0];
  assert.equal(item.kind,power?"flower":"mushroom");
  assert(item.emerging>0);
  assert.equal(item.x,337);
  assert.equal(s.cells[20*13+7]&255,81);
  for(let i=0;i<64;i++)game.step();
  assert.equal(item.emerging,0);
  assert.equal(item.y,112);
  assert(power?item.x===337:item.x>337);
  Object.assign(s.p,{x:item.x,y:112,vy:0});
  game.step();
  assert.equal(s.p.power,power+1);
  assert.equal(s.actors.length,0);
}
{
  const game=Kingdom.start(1),s=game.state;
  s.actors=[];
  strike(game,94);
  assert.equal(s.coins,1);
  assert.equal(s.cells[94*13+7]&255,88);
  for(let i=0;i<25;i++)game.step();
  strike(game,94);
  assert.equal(s.coins,2);
  for(let i=0;i<235;i++)game.step();
  strike(game,94);
  assert.equal(s.coins,3);
  assert.equal(s.cells[94*13+7]&255,196);
}
console.log("Coin pops, brick-top collection, power-up emergence and timed coin bricks passed.");
for(const [x,kind] of [[64,"life"],[101,"star"]]) {
  const game=Kingdom.start(1),s=game.state;
  s.actors=[];
  strike(game,x);
  for(let i=0;i<70;i++)game.step();
  const item=s.actors[0];
  assert.equal(item.kind,kind);
  Object.assign(s.p,{x:item.x,y:item.y,vy:0});
  game.step();
  assert(kind==="life"?s.lives===4:s.p.star>0);
}
console.log("Hidden 1-Up and Starman blocks passed.");
