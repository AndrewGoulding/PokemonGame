"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("node:vm").runInThisContext(require("node:fs").readFileSync(require.resolve("../vendor/chess.js"),"utf8"));
require("../game/kamurocho-leisure");
require("../data/chess-openings");
require("../game/chess-search");
require("../game/kamurocho-chess");
const C=KamurochoChess;
for(let elo=100;elo<=2100;elo+=50){
  for(const n of [0,.5,.999])assert(Math.abs(C.match(elo,()=>n).elo-elo)<=150);
}
const firstWin=C.rating(1000,1000,1);
assert.equal(firstWin.next,1117);
assert(Math.abs(firstWin.rd-204.808)<.001);
assert.equal(C.rating(1000,1000,0).next,883);
assert.equal(C.rating(1000,1000,.5).next,1000);
assert(C.rating(1000,1150,.5).next>1000);
assert(C.rating(1000,850,.5).next<1000);
assert.deepEqual(C.rating(1000,1000,1,55),{next:1008,rd:55});
assert(C.rating(1000,1000,1,55,90).next>1008);
assert.equal(C.rating(100,200,0).next,100);
const fresh=KamurochoLeisure.restore().chessRatings;
assert.deepEqual(Object.keys(fresh).sort(),["blitz","bullet","chess960","rapid","untimed"]);
for(const pool of Object.values(fresh))assert.deepEqual(pool,{elo:400,rd:250,ratedAt:0});
assert.equal(KamurochoLeisure.restore({chessElo:1000,chessRD:250,chessRatedAt:0}).chessRatings.rapid.elo,400);
assert.equal(KamurochoLeisure.restore({chessElo:1284}).chessRatings.blitz.rd,80);
const legacy=KamurochoLeisure.restore({chessElo:1000,chessRD:90,chessRatedAt:1});
for(const pool of Object.values(legacy.chessRatings))assert.deepEqual(pool,{elo:1000,rd:90,ratedAt:1});
assert.equal(KamurochoLeisure.restore({chessRD:-1}).chessRatings.rapid.rd,250);
// Each time control uses its own rating for matchmaking and its own Glicko history.
const pools=legacy.chessRatings;
pools.blitz.elo=1600;
assert.equal(pools.bullet.elo,1000);
for(const [mode,key] of ["untimed","rapid","bullet","blitz","blitz","chess960"].entries()){
  const snapshot=structuredClone(pools);
  const game=C.create({leisure:legacy},mode,()=>0);
  assert.equal(game.elo,snapshot[key].elo);
  assert(Math.abs(game.bot.elo-game.elo)<=150);
  game.resign();
  assert(pools[key].elo<snapshot[key].elo);
  assert.notEqual(pools[key].rd,snapshot[key].rd);
  for(const other of Object.keys(pools))if(other!==key)assert.deepEqual(pools[other],snapshot[other]);
}
assert.deepEqual(KamurochoLeisure.restore(JSON.parse(JSON.stringify(legacy))),legacy);
const r={};
const untimed=C.create(r,0,()=>0,0);
for(const san of ["f3","e5","g4","Qh4#"])untimed.move(san,900000);
assert.equal(untimed.result.score,0);
assert(r.leisure.chessRatings.untimed.elo<400);
assert(r.leisure.chessRatings.untimed.ratedAt>0&&r.leisure.chessRatings.untimed.rd<250);
assert.deepEqual(KamurochoLeisure.restore(r.leisure),r.leisure);
const before=r.leisure.chessRatings.untimed.elo;
untimed.resign();
assert.equal(r.leisure.chessRatings.untimed.elo,before);
const black=C.create(r,1,()=>.8,0);
for(const san of ["f3","e5","g4","Qh4#"])black.move(san,100);
assert.equal(black.result.score,1);
assert(r.leisure.chessRatings.rapid.elo>400);
assert.equal(r.leisure.chessRatings.untimed.elo,before);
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
require("../data/chess-puzzles");
const ranks=new Set();
for(let i=0;i<960;i++){
  const fen=C.position960(i),row=fen.split("/")[0];
  assert(row.indexOf("r")<row.indexOf("k")&&row.lastIndexOf("r")>row.indexOf("k"));
  assert.notEqual(row.indexOf("b")%2,row.lastIndexOf("b")%2);
  assert.equal([...row].sort().join(""),"bbknnqrr");
  const game=new ChessRules.Chess(fen);
  assert(game.moves().length>0);
  ranks.add(row);
}
assert.equal(ranks.size,960);
assert(C.position960(518).startsWith("rnbqkbnr/"));
// Stationary king, king-rook swap, stationary rook, and queenside castling.
for(const [rank,rights,san,rook] of [["R5KR","HA","O-O","h1"],["R4KR1","GA","O-O","g1"],
  ["RK3R2","FA","O-O","f1"],["2RK3R","HC","O-O-O","c1"]]){
  const g=new ChessRules.Chess("4k3/8/8/8/8/8/8/"+rank+" w "+rights+" - 0 1");
  const before=g.fen(),castle=g.moves({verbose:true}).find(m=>m.san===san);
  assert.equal(castle.rookFrom,rook);
  g.move(castle.san);
  assert.equal(g.get(san==="O-O"?"g1":"c1").type,"k");
  assert.equal(g.get(san==="O-O"?"f1":"d1").type,"r");
  g.undo();assert.equal(g.fen(),before);
}
for(const [mode,ms] of [[3,180000],[4,300000]]){
  const s=C.create({},mode,()=>0,0);
  s.tick(ms-1);assert(!s.result);
  s.tick(ms);assert.equal(s.result.score,0);
}
const save={};
for(let i=0;i<C.bots.length;i++){
  const s=C.create(save,C.SURVIVAL,()=>.75,0,i);
  assert.equal(s.bot,C.bots[i]);
  for(const san of ["f3","e5","g4","Qh4#"])s.move(san,10);
  assert.equal(s.result.wins,i+1);
  assert.equal(s.result.done,i===C.bots.length-1);
}
assert.equal(save.leisure.survivalBest,13);
const lost=C.create(save,C.SURVIVAL,()=>0,0,3);
lost.resign();assert(lost.result.done);
const order=C.rushOrder();
assert.equal(new Set(order.map(row=>row.id)).size,600);
const row=CHESS_PUZZLES["Mate in one"][0],run={deadline:300000,missed:0,score:0};
const first=C.puzzle(save,row,run);
const other=first.game.moves({verbose:true}).find(m=>m.lan!==row.line.split(" ")[1]&&!m.san.endsWith("#"));
first.move(other,10);assert.equal(run.missed,1);
C.puzzle(save,row,run).move("e8e1",20);
assert.equal(run.score,1);
const expired=C.puzzle(save,row,run);
expired.move("e8e1",300000);
assert.equal(expired.result.reason,"Time expired");
assert.equal(run.score,1);
assert(!save.leisure.chessSolved[row.id]);
for(const puzzle of order){
  const s=C.puzzle(save,puzzle);
  if(puzzle===row){const fen=s.game.fen();s.move(other,0);assert(s.wrong);assert.equal(s.game.fen(),fen);}
  const moves=puzzle.line.split(" ");
  for(let i=1;i<moves.length;i+=2){
    assert.equal(s.hint,moves[i]);
    s.move(moves[i],0);
  }
  assert.equal(s.result.reason,"Solved",puzzle.id);
}
assert.deepEqual(save.leisure.chessRatings,fresh);
assert.equal(Object.keys(save.leisure.chessSolved).length,600);
assert.deepEqual(KamurochoLeisure.restore(save.leisure),save.leisure);
console.log("All 960 layouts, castling, Blitz, Survival, Rush and 600 puzzle lines passed.");
