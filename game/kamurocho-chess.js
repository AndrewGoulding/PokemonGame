// Local ratings represent increasing search strength, not tournament calibrations.
window.KamurochoChess=(()=>{
  "use strict";
  const modes=[["Untimed",0],["Rapid",600],["Bullet",60]];
  const bots=["Hana","Ren","Yui","Kota","Emi","Daichi","Rin","Sora","Akira","Mei","Kenji","Rei","Tatsu"]
    .map((name,i)=>({name,elo:200+i*150,depth:1+Math.floor(i/3),
      noise:[500,350,230,160,105,75,50,35,20,10,6,3,1][i],budget:15+i*i*1.5}));
  function match(elo,rng=Math.random){
    const near=bots.filter(bot=>Math.abs(bot.elo-elo)<=150);
    if(!near.length)return elo<bots[0].elo?bots[0]:bots.at(-1);
    return near[Math.floor(rng()*near.length)];
  }
  function rating(elo,opponent,score){
    return Math.max(100,elo+Math.round(32*(score-1/(1+10**((opponent-elo)/400)))));
  }
  const value={p:100,n:320,b:335,r:500,q:900,k:0};
  function evaluate(game){
    let score=0;
    for(const row of game.board())for(const piece of row){
      if(!piece)continue;
      const {square,type,color}=piece;
      const center=7-Math.abs(square.charCodeAt(0)-100.5)-Math.abs(+square[1]-4.5);
      const advance=color==="w"?+square[1]-2:7-square[1];
      const position=type==="p"?advance*6+center*3:type==="k"?-center*5:center*(type==="n"?9:4);
      score+=(value[type]+position)*(color===game.turn()?1:-1);
    }
    return score;
  }
  function choose(board,bot,rng=Math.random){
    // Use chess.js 1.4's internal legal move iterator on a disposable copy.
    // This avoids formatting SAN and rebuilding history at every search node.
    const game=new ChessRules.Chess(board.fen()),deadline=performance.now()+bot.budget;
    const order=m=>(value[m.captured]||0)+(value[m.promotion]||0);
    const timeout={};
    function search(depth,alpha,beta,ply){
      if(performance.now()>=deadline)throw timeout;
      if(depth===0&&!game.isCheck())return evaluate(game);
      const moves=game._moves();
      if(!moves.length)return game.isCheck()?ply-100000:0;
      if(!depth)return evaluate(game)-30;
      moves.sort((a,b)=>order(b)-order(a));
      for(const move of moves){
        game._makeMove(move);
        const score=-search(depth-1,-beta,-alpha,ply+1);
        game._undoMove();
        alpha=Math.max(score,alpha);
        if(alpha>=beta)break;
      }
      return alpha;
    }
    const root=game.moves({verbose:true});
    if(!root.length)return null;
    let best=root[Math.floor(rng()*root.length)];
    const moves=game._moves().map((move,i)=>({move,publicMove:root[i],bias:(rng()-.5)*bot.noise}));
    try{
      for(let depth=1;depth<=bot.depth;depth++){
        for(const entry of moves){
          game._makeMove(entry.move);
          entry.score=-search(depth-1,-Infinity,Infinity,1)+entry.bias;
          game._undoMove();
        }
        moves.sort((a,b)=>b.score-a.score);
        best=moves[0].publicMove;
      }
    }catch(e){if(e!==timeout)throw e;}
    return best;
  }
  function create(r,mode,rng=Math.random,now=performance.now()){
    const record=r.leisure??=KamurochoLeisure.restore();
    const elo=record.chessElo??=1000,bot=match(elo,rng),human=rng()<.5?"w":"b";
    const game=new ChessRules.Chess(),ms=modes[mode][1]*1000;
    const clocks={w:ms,b:ms};
    let since=now,result=null,last=null;
    function end(reason,score){
      if(result)return;
      const next=rating(elo,bot.elo,score);
      record.chessElo=next;
      result={reason,score,next,delta:next-elo};
    }
    function tick(time){
      if(result||!ms)return;
      const turn=game.turn();
      clocks[turn]=Math.max(0,clocks[turn]-Math.max(0,time-since));
      since=time;
      if(!clocks[turn]){
        const material=game.board().flat().filter(p=>p&&p.type!=="k");
        const bare=!material.some(p=>p.color!==turn);
        if(bare||game.isInsufficientMaterial())end("No mating material",.5);
        else end("Time expired",turn===human?0:1);
      }
    }
    function move(input,time){
      tick(time);
      if(result)return;
      last=game.move(input);
      if(game.isCheckmate())end("Checkmate",game.turn()===human?0:1);
      else if(game.isStalemate())end("Stalemate",.5);
      else if(game.isInsufficientMaterial())end("Insufficient material",.5);
      else if(game.isThreefoldRepetition())end("Threefold repetition",.5);
      else if(game.isDrawByFiftyMoves())end("Fifty-move rule",.5);
    }
    return {game,clocks,mode,human,bot,elo,tick,move,resign:()=>end("Resigned",0),
      get last(){return last;},get result(){return result;}};
  }
  return {modes,bots,match,rating,choose,create};
})();
