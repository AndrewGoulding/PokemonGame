// Smoke-test the ladder with complete, color-balanced games. Pass an
// optional zero-based shard index and count to run on multiple cores.
"use strict";
global.window=global;
const fs=require("node:fs");
require("node:vm").runInThisContext(fs.readFileSync(require.resolve("../../vendor/chess.js"),"utf8"));
require("../../game/kamurocho-leisure");
require("../../data/chess-openings");
require("../../game/chess-search");
require("../../game/kamurocho-chess");
const C=KamurochoChess;
const [part=0,parts=1]=process.argv.slice(2).map(Number);
for(let round=0;round<4;round++){
  for(let i=part;i<C.bots.length-1;i+=parts){
    let seed=3513+i*193+round;
    const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const high=C.bots[Math.min(C.bots.length-1,i+3)],low=C.bots[i];
    const match=C.create({},0,()=>0);
    let ply=0;
    while(!match.result&&ply<650){
      const bot=(ply+round)%2===0?high:low;
      match.move(C.choose(match.game,bot,rng),performance.now());
      ply++;
    }
    const score=match.result?(round%2?1-match.result.score:match.result.score):null;
    console.log(JSON.stringify({high:high.elo,low:low.elo,highColor:round%2?"b":"w",
      ply,score,reason:match.result?.reason??"Ply limit"}));
  }
}
