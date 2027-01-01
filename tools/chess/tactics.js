// Compare first moves on the same 120 puzzle positions for any bot revision.
// Optional argument: path to a previous game/kamurocho-chess.js.
"use strict";
global.window=global;
const fs=require("node:fs"),path=require("node:path");
require("node:vm").runInThisContext(fs.readFileSync(require.resolve("../../vendor/chess.js"),"utf8"));
require("../../data/chess-puzzles");
require("../../game/chess-search");
require(process.argv[2]?path.resolve(process.argv[2]):"../../game/kamurocho-chess");
const C=KamurochoChess;
let seed=42,total=0;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(const [name,set] of Object.entries(CHESS_PUZZLES)){
  let hits=0;
  for(let i=2;i<100;i+=5){
    const row=set[i],board=new ChessRules.Chess(row.fen),line=row.line.split(" ");
    board.move(line[0]);
    const move=C.choose(board,C.bots.at(-1),rng);
    if(move.lan===line[1]||move.san.endsWith("#"))hits++;
  }
  total+=hits;
  console.log(name,hits);
}
console.log("First move hits",total,"of 120");
