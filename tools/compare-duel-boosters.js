// Optional longer balance check. Run with node tools/compare-duel-boosters.js.
// Give the arena AI an independent Sealed pool from each adjacent set,
// alternate seats and award half a point for a draw.
"use strict";
global.window=global;
for(const file of ["data/duel-cards","data/duel-anime","data/duel-manga","data/duel-video-games",
  "data/duel-toei","data/duel-game-prints","game/duel-engine","game/duel-anime","game/duel-manga",
  "game/duel-video-games","game/duel","game/kame-game","data/duel-draft","game/duel-arena"])require("../"+file);
let seed=7;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
(async()=>{
  const D=DuelMonsters,sets=ArenaDraft.options({exp:100000},true);
  for(let i=1;i<sets.length;i++){
    let points=0;
    for(let game=0;game<40;game++){
      const decks=[i-1,i].map(k=>ArenaDraft.start("Sealed",sets[k].code,rng).foe);
      if(game%2)decks.reverse();
      const duel=D.create({decks,controllers:[D.ai(),D.ai()],rng});
      const {winner}=await duel.run();
      points+=winner===1-game%2?1:winner===0||winner===1?0:.5;
    }
    console.log(sets[i].name,"vs",sets[i-1].name,points,"of 40");
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
