"use strict";
// Stress the new cards together. These decks are for exercising engine paths,
// so they bypass player deck construction limits. Seed 937 includes a Battle
// Step hand activation that used to crash the AI's attacker scoring.
global.window=global;
require("../data/duel-cards");
const manga=process.argv.includes("--manga");
const anime=manga||process.argv.includes("--anime");
if(anime)require("../data/duel-anime");
if(manga)require("../data/duel-manga");
require("../game/duel-engine");
if(anime)require("../game/duel-anime");
if(manga)require("../game/duel-manga");
const D=DuelMonsters;
const ids=manga?YUGIOH_CARDS.manga:anime?YUGIOH_CARDS.anime:YUGIOH_CARDS.memories;
const main=ids.filter(i=>!D.card.isExtra(i)),extra=ids.filter(i=>D.card.isExtra(i));
let seed=937;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const deck=()=>Array.from({length:40},()=>main[Math.floor(rng()*main.length)]).concat(extra);
(async()=>{
  for(let i=0;i<100;i++){
    const d=D.create({decks:[deck(),deck()],controllers:[D.ai(),D.ai()],rng});
    let count=0;
    const ask=d.ask;
    d.ask=async function(p,r){
      if(++count>2000)throw Error("Possible loop during "+r.type+" in duel "+i+" on turn "+d.turn);
      return ask.call(this,p,r);
    };
    try{
      const result=await d.run();
      if(!result.reason)throw Error("Missing duel result");
    }catch(err){
      console.error("Duel",i,"turn",d.turn);
      throw err;
    }
    if(i%10===9)console.log("Completed",i+1);
  }
})();
