// Generate the decision features for fit.py. Optional shard number/count
// lets independent node processes share the work without sampling overlap.
"use strict";
global.window=global;
require("../../game/chess-search");
const ai=createChessSearch(),fs=require("node:fs");
const [file,part="0",parts="1"]=process.argv.slice(2);
const rows=fs.readFileSync(file,"utf8").trim().split("\n").map(JSON.parse);
for(let j=Number(part);j<1110;j+=Number(parts)){
  for(let bucket=0;bucket<13;bucket++){
    const ix=j+1800*bucket,[fen,move,r,test]=rows[ix];
    const result=ai.analyze(fen,{maxDepth:3,fullDepth:3,maxNodes:60000,maxMs:Infinity});
    let human=result.moves.findIndex(m=>m.uci===move);
    if(human<0&&/^e([18])[gc]\1$/.test(move)){
      human=result.moves.findIndex(m=>m.uci===(move[2]==="g"?"O-O":"O-O-O"));
    }
    if(human<0)throw Error("Missing legal move at row "+ix);
    const moves=result.moves.map(m=>[m.raw,m.quick,m.safe,+m.capture,+m.check,m.uci]);
    console.log(JSON.stringify({ix,bucket,r,test,human,depth:result.depth,n:result.nodes,moves}));
  }
}
