"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("node:vm").runInThisContext(require("node:fs").readFileSync(require.resolve("../vendor/chess.js"),"utf8"));
require("../game/kamurocho-leisure");
require("../game/kamurocho-chess");
const C=KamurochoChess;
for(let elo=100;elo<=2100;elo+=50){
  for(const n of [0,.5,.999])assert(Math.abs(C.match(elo,()=>n).elo-elo)<=150);
}
assert.equal(C.rating(1000,1000,1),1016);
assert.equal(C.rating(1000,1000,0),984);
assert.equal(C.rating(1000,1000,.5),1000);
const r={};
const untimed=C.create(r,0,()=>0,0);
for(const san of ["f3","e5","g4","Qh4#"])untimed.move(san,900000);
assert.equal(untimed.result.score,0);
assert(r.leisure.chessElo<1000);
const before=r.leisure.chessElo;
untimed.resign();
assert.equal(r.leisure.chessElo,before);
const black=C.create(r,1,()=>.8,0);
for(const san of ["f3","e5","g4","Qh4#"])black.move(san,100);
assert.equal(black.result.score,1);
assert(r.leisure.chessElo>before);
for(const [mode,duration] of [[1,600000],[2,60000]]){
  const match=C.create({},mode,()=>0,0);
  match.move("e4",1000);
  match.tick(duration);
  assert.equal(match.clocks.w,duration-1000);
  assert.equal(match.clocks.b,1000);
  assert.equal(match.result,null);
  match.tick(duration+1000);
  assert.equal(match.result.score,1);
}
const draw=C.create({},0,()=>0,0);
for(let i=0;i<2;i++)for(const san of ["Nf3","Nf6","Ng1","Ng8"])draw.move(san,0);
assert.equal(draw.result.score,.5);
for(const bot of C.bots){
  const board=new ChessRules.Chess();
  const fen=board.fen(),move=C.choose(board,bot);
  assert.equal(board.fen(),fen);
  assert(board.moves().includes(move.san));
  board.move(move);
}
console.log("Matchmaking, rated results, clocks, repetition and legal bot moves passed.");
