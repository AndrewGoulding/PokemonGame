// Local ratings represent increasing search strength, not tournament calibrations.
window.KamurochoChess=(()=>{
  "use strict";
  const modes=[["Untimed",0],["Rapid",600],["Bullet",60],["Blitz",180],["Blitz",300],
    ["Chess960",0],["Survival",0],["Puzzle Rush",300],["Chess puzzles",0]];
  const RANDOM=5,SURVIVAL=6,RUSH=7,LIBRARY=8;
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
    // Use @weshell/chess.js 1.0's internal legal move iterator on a disposable copy.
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
  // Scharnagl numbering: bishops on opposite colors, king between the rooks.
  function position960(n){
    const rank=Array(8).fill("");
    const put=(piece,i)=>{rank[rank.map((v,j)=>v?-1:j).filter(j=>j>=0)[i]]=piece;};
    rank[2*(n%4)+1]="b";n=Math.floor(n/4);
    rank[2*(n%4)]="b";n=Math.floor(n/4);
    put("q",n%6);n=Math.floor(n/6);
    let a=0;
    while(n>=4-a){n-=4-a;a++;}
    put("n",a);put("n",a+n);
    for(const c of "rkr")put(c,0);
    const row=rank.join("");
    const rights="abcdefgh"[row.lastIndexOf("r")]+"abcdefgh"[row.indexOf("r")];
    return row+"/pppppppp/8/8/8/8/PPPPPPPP/"+row.toUpperCase()+" w "+rights.toUpperCase()+rights+" - 0 1";
  }
  function rushOrder(rng=Math.random){
    const pool=Object.values(CHESS_PUZZLES).flat().sort((a,b)=>a.rating-b.rating);
    // Shuffle within rating bands, then interleave batches for a gentle ramp.
    const bands=[];
    while(pool.length){
      const band=pool.splice(0,60);
      for(let i=band.length-1;i>0;i--){
        const j=Math.floor(rng()*(i+1));
        [band[i],band[j]]=[band[j],band[i]];
      }
      bands.push(band);
    }
    const order=[];
    while(bands[0].length)for(const band of bands)order.push(...band.splice(0,5));
    return order;
  }
  function puzzle(r,row,run=null){
    const game=new ChessRules.Chess(row.fen),line=row.line.split(" ");
    let last=game.move(line[0]);
    const human=game.turn();
    const record=r.leisure??=KamurochoLeisure.restore();
    let at=1,result=null,wrong=false;
    function tick(time){
      if(run&&time>=run.deadline&&!result)result={reason:"Time expired"};
    }
    function move(input,time){
      tick(time);
      if(result)return;
      const played=game.move(input);
      if(played.lan!==line[at]&&!game.isCheckmate()){
        game.undo();wrong=true;
        if(run){run.missed++;result={reason:"Missed"};}
        return;
      }
      wrong=false;
      at++;
      if(game.isCheckmate()||at===line.length){
        if(run){
          run.score++;
          record.rushBest=Math.max(record.rushBest||0,run.score);
        }else (record.chessSolved??={})[row.id]=true;
        result={reason:"Solved"};
      }else last=game.move(line[at++]);
    }
    return {game,row,human,move,tick,run,get last(){return last;},
      get wrong(){return wrong;},get result(){return result;},get hint(){return run?null:line[at];}};
  }
  function create(r,mode,rng=Math.random,now=performance.now(),stage=0){
    const record=r.leisure??=KamurochoLeisure.restore();
    const elo=record.chessElo??=1000,bot=mode===SURVIVAL?bots[stage]:match(elo,rng),human=rng()<.5?"w":"b";
    const position=mode===RANDOM?Math.floor(960*rng()):null;
    const game=new ChessRules.Chess(position===null?undefined:position960(position)),ms=modes[mode][1]*1000;
    const clocks={w:ms,b:ms};
    let since=now,result=null,last=null;
    function end(reason,score){
      if(result)return;
      if(mode===SURVIVAL){
        const wins=stage+(score===1?1:0);
        record.survivalBest=Math.max(record.survivalBest||0,wins);
        result={reason,score,wins,done:score===0||wins===bots.length};
        return;
      }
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
      last=game.move(input.san||input);
      if(game.isCheckmate())end("Checkmate",game.turn()===human?0:1);
      else if(game.isStalemate())end("Stalemate",.5);
      else if(game.isInsufficientMaterial())end("Insufficient material",.5);
      else if(game.isThreefoldRepetition())end("Threefold repetition",.5);
      else if(game.isDrawByFiftyMoves())end("Fifty-move rule",.5);
    }
    return {game,clocks,position,stage,mode,human,bot,elo,tick,move,resign:()=>end("Resigned",0),
      get last(){return last;},get result(){return result;}};
  }
  return {modes,bots,match,rating,choose,create,position960,puzzle,rushOrder,RANDOM,SURVIVAL,RUSH,LIBRARY};
})();
