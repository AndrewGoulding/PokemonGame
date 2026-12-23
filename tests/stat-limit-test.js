"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();

function play(move, own, enemy) {
  const b = new Battle({seed:1, p1:{name:"Red",team:[{species:"Pikachu",level:50,moves:[move]}]},
    p2:{name:"Blue",team:[{species:"Snorlax",level:50,moves:["Tackle"]}]}});
  b.start();
  Object.assign(b.sides.p1.active.boosts,own);
  Object.assign(b.sides.p2.active.boosts,enemy);
  for(const id of ["p1","p2"]) assert(b.choose(id,{type:"move",move:0}).ok);
  const i=b.events.findIndex(e=>e[0]==="move" && e[2]===move);
  assert(i>=0);
  const result=b.events.slice(i+1);
  return result.slice(0,result.findIndex(e=>e[0]==="move"));
}
for(const [move,own,enemy,line] of [
  ["Growl",{},{atk:-6},"Snorlax's Attack can't go any lower!"],
  ["Swords Dance",{atk:6},{},"Pikachu's Attack can't go any higher!"],
  ["Sand Attack",{},{accuracy:-6},"Snorlax's accuracy can't go any lower!"]
]){
  const events=play(move,own,enemy);
  assert.equal(events[0][0],"-statlimit");
  assert.equal(Battle.formatEvent(events[0]).trim(),line);
  assert(!events.some(e=>["-boost","-unboost","-fail"].includes(e[0])));
}
assert.deepEqual(play("Bulk Up",{atk:6},{}).map(e=>e[0]),["-boost","-statlimit"]);
assert.deepEqual(play("Swords Dance",{atk:5},{}).map(e=>e.slice(2)),[["atk",1]]);
console.log("Stat limits, partial boosts, and battle messages passed.");
