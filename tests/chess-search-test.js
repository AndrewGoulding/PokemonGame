"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("node:vm").runInThisContext(require("node:fs").readFileSync(require.resolve("../vendor/chess.js"),"utf8"));
require("../data/chess-openings");
require("../game/chess-search");
require("../game/kamurocho-chess");
const C=KamurochoChess,ai=createChessSearch();
const start=new ChessRules.Chess().fen();
// Standard chess perft test positions. These exercise self-check, promotions,
// captures, castling through attack, and en passant exposing a rook.
for(const [fen,count] of [
  [start,197281],
  ["r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",4085603],
  ["8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",43238],
  ["r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",422333],
  ["rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",2103487]
])assert.equal(ai.perft(fen,4),count,fen);

function compare(fen){
  const board=new ChessRules.Chess(fen);
  const expected=board.moves({verbose:true}).map(m=>m.rookFrom?m.san.replace(/[+#]$/,""):m.lan);
  const actual=ai.analyze(board.fen(),{maxDepth:0}).moves.map(m=>m.uci);
  assert.deepEqual(actual.sort(),expected.sort(),fen);
}
for(let n=0;n<960;n++)compare(C.position960(n));
for(const rank of ["R5KR","R4KR1","RK3R2","2RK3R","R1K1R3","1R1K1R2"])
  compare("4k3/8/8/8/8/8/8/"+rank+" w KQ - 0 1");
compare("4k3/8/8/8/8/8/8/rRK5 w B - 0 1");
const strong=C.bots.at(-1);
const best=fen=>ai.analyze(fen,{maxNodes:50000,maxMs:Infinity}).moves[0];
assert.equal(best("4k3/8/2q5/8/8/2Q5/8/4K3 w - - 0 1").uci,"c3c6");
assert.equal(best("6k1/5ppp/8/8/8/8/4RPPP/6K1 w - - 0 1").uci,"e2e8");
assert.equal(best("8/P1k5/8/8/8/8/8/4K3 w - - 0 1").uci,"a7a8q");
const repeated="4k3/8/8/8/8/8/8/3QK3 w - - 6 10";
const again="4k3/8/8/8/8/8/8/3Q1K2 b - - 7 10";
const rep=ai.analyze(repeated,{previous:[again,again],maxDepth:2,maxMs:Infinity});
assert(rep.moves.find(m=>m.uci==="e1f1").safe===0);
assert.notEqual(rep.moves[0].uci,"e1f1");
const drawn=new ChessRules.Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
assert.equal(C.choose(drawn,strong),null);
const mid=new ChessRules.Chess();
for(const m of ["e4","e5","Nf3","Nc6","Bb5","a6","Bxc6","dxc6","O-O","f6","d4","exd4"])mid.move(m);
const snapshot=[mid.fen(),mid.history()];
for(const bot of [C.bots[0],C.bots[6],strong]){
  const m=C.choose(mid,bot,()=>.2);
  assert(mid.moves().includes(m.san));
  assert.deepEqual([mid.fen(),mid.history()],snapshot);
}
console.log("Search move counts, 960 compatibility, mate, promotion, repetition and live history passed.");

// Opening frequencies only apply to standard games. Even an initial FEN
// with book moves available must use analysis when its pieces differ.
const unusual=new ChessRules.Chess("6k1/5ppp/8/8/8/8/3PRPPP/6K1 w - - 0 1");
assert.equal(C.choose(unusual,strong,()=>0).san,"Re8#");
for(const bot of C.bots){
  const start=new ChessRules.Chess();
  const opening=C.choose(start,bot,()=>.25);
  assert(CHESS_OPENINGS[bot.elo<800?0:bot.elo<1600?1:2][""][opening.san]);
}

// Synchronous fallback when workers are unavailable. Closing the board or
// replacing an in-flight request must prevent stale replies reaching the UI.
const match={game:mid,bot:strong,clocks:{b:1000,w:1000},mode:0};
const fallback=C.opponent();
let reply;
fallback.think(match,m=>{reply=m;});
assert(mid.moves().includes(reply.san));
fallback.cancel();
let instance;
global.Worker=class {
  constructor(){instance=this;}
  postMessage(data){this.data=data;}
  terminate(){this.closed=true;}
};
const asyncBot=C.opponent();
asyncBot.think(match,()=>assert.fail("Cancelled result applied"));
const old=instance;
assert.equal(old.data.options.maxMs,62.5);
asyncBot.think(match,()=>assert.fail("Stale result applied"));
assert(old.closed&&!old.onmessage);
asyncBot.cancel();
assert(instance.closed&&!instance.onmessage);
delete global.Worker;
console.log("Opening restrictions, clock budgets, worker fallback and cancellation passed.");
