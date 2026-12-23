"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../game/fishing-game");
const F=FishingGame;
let caught=0,bursts=0;
for(let seed=1;seed<=500;seed++){
  let n=seed;
  const g=F.create(()=>((n=Math.imul(n,1664525)+1013904223>>>0)/2**32),{level:1,rod:"super-rod",slot:4});
  let reel,rest=0;
  while(!g.over){
    // A simple controller samples the current position once per 200 ms.
    if(g.frame%12===0)reel=g.fish.y>g.zone.y+g.zone.size/2+g.zone.v*12;
    const y=g.fish.y,target=g.fish.target;
    F.step(g,{reel});
    assert(Math.abs(g.fish.y-y)<=.015401);
    if(g.fish.target!==target){
      assert(rest>=23);
      assert(Math.abs(g.fish.target-y)<=.50001);
      if(g.fish.dart)bursts++;
    }
    rest=g.fish.y===y?rest+1:0;
  }
  if(g.over==="landed")caught++;
}
assert(bursts>0&&caught>=375&&caught<500);
console.log("Five-star level 1 catches with 200 ms inputs:",caught,"/ 500");
