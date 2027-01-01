// Measure actual policy choices against held-out moves. Run after grade.js.
// node tools/chess/validate.js sample.jsonl grades.jsonl [shard] [shard count]
"use strict";
global.window=global;
const fs=require("node:fs");
require("node:vm").runInThisContext(fs.readFileSync(require.resolve("../../vendor/chess.js"),"utf8"));
require("../../game/chess-search");
require(process.env.CHESS_BOT_FILE?require("node:path").resolve(process.env.CHESS_BOT_FILE):"../../game/kamurocho-chess");
const [sample,grades,part="0",parts="1"]=process.argv.slice(2);
const lines=path=>fs.readFileSync(path,"utf8").trim().split("\n").map(JSON.parse);
const positions=lines(sample);
for(const row of lines(grades)){
  if(!row.test||row.depth<2||(row.ix/4|0)%Number(parts)!==Number(part))continue;
  if(KamurochoChess.bots[row.bucket].elo>Number(process.env.MAX_ELO??Infinity))continue;
  const board=new ChessRules.Chess(positions[row.ix][0]);
  const bot={...KamurochoChess.bots[row.bucket],time:Infinity};
  let seed=Math.imul(row.ix+321,0x7ab351d1);
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const m=KamurochoChess.choose(board,bot,rng);
  const uci=m.rookFrom?m.san.replace(/[+#]$/,""):m.lan;
  const picked=row.moves.find(x=>x[5]===uci);
  const loss=entry=>Math.min(500,row.moves[0][2]-entry[2]);
  console.log(bot.elo,loss(row.moves[row.human]),loss(picked));
}
