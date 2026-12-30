"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
const move = {type:"move",move:0}, run = {type:"run"};
function start(wild=true) {
  const mon = (species,level=50) => ({species,level,moves:["Splash"]});
  const b = new Battle({seed:4,debug:true,format:"doubles",wild,
    p1:{name:"Red",team:[mon("Slowpoke",5),mon("Raichu",99)]},
    p2:{name:"Wild",team:[mon("Pidgey"),mon("Rattata")]}});
  b.start();
  return b;
}
const b=start();
assert(b.choose("p1",run).ok);
assert.deepEqual(b.getRequest("p1").open,[]);
assert(b.choose("p2",[move,move]).ok);
assert.deepEqual(b.events.filter(e=>e[0]==="move").map(e=>e[1].slice(0,2)),["p2","p2"]);
assert.equal(b.runAttempts,1);
assert(!b.ended);
assert.deepEqual(b.getRequest("p1").open,[0,1]);
assert(b.choose("p1",[move,run]).ok);
assert(b.choose("p2",[move,move]).ok);
assert(b.ended && b.escaped);
assert.equal(b.runAttempts,2);
const trapped=start();
trapped.sides.p1.actives[0].volatiles.ingrain={};
assert(!trapped.choose("p1",run).ok);
assert.deepEqual(trapped.getRequest("p1").open,[0,1]);
assert(trapped.choose("p1",move).ok);
assert(trapped.choose("p1",run).ok);
assert(trapped.choose("p2",[move,move]).ok);
assert(trapped.escaped && trapped.runAttempts===1);
assert(!trapped.events.some(e=>e[0]==="move"&&e[1].startsWith("p1")));
const trainer=start(false);
assert(!trainer.choose("p1",run).ok);
assert.deepEqual(trainer.getRequest("p1").open,[0,1]);
console.log("Double battle escape and trainer restriction passed.");
