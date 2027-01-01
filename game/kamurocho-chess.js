// Approximate local ratings informed by Chess.com decisions. See tools/chess/README.md.
window.KamurochoChess=(()=>{
  "use strict";
  const modes=[["Untimed",0,"untimed"],["Rapid",600,"rapid"],["Bullet",60,"bullet"],["Blitz",180,"blitz"],["Blitz",300,"blitz"],
    ["Chess960",0,"chess960"],["Survival",0],["Puzzle Rush",300],["Chess puzzles",0]];
  const RANDOM=5,SURVIVAL=6,RUSH=7,LIBRARY=8;
  // A bot either follows its deeper search or chooses intuitively. Fit the
  // intuitive policy to actual choices, including tempting checks and grabs
  // that look good until the opponent recaptures. See tools/chess/fit.py.
  const baseline=[.2118,.374,1.2509,.2031,.5904,.6487];
  const slope=[-.8156,.2689,.8533,1.1154,-.3232,.7467];
  const bots=["Hana","Ren","Yui","Kota","Emi","Daichi","Rin","Sora","Akira","Mei","Kenji","Rei","Tatsu"]
    .map((name,i)=>{
      const level=i/12;
      return {name,elo:200+i*150,depth:2+Math.floor(i/2),
        nodes:[9000,11000,13000,16000,20000,25000,32000,42000,55000,75000,100000,145000,210000][i],
        time:140+5*i*i,book:2+Math.floor(i*.9),mate:Math.min(1,.4+i*.09),
        focus:.035+.54*level**1.55,coeffs:baseline.map((b,k)=>b+level*slope[k])};
    });
  function weights(moves,bot){
    const raw=moves.map(m=>m.raw).sort((a,b)=>a-b),half=raw.length>>1;
    const median=(raw[half]+raw[(raw.length-1)>>1])/2;
    const top=Math.max(...moves.map(m=>m.quick));
    const [capture,check,material,loss,small,reply]=bot.coeffs;
    return moves.map(m=>{
      const gap=Math.min(12,(top-m.quick)/100);
      const exposure=Math.min(10,Math.max(0,(m.raw-m.quick)/100));
      return Math.exp(capture*m.capture+check*m.check+
        material*Math.max(-2,Math.min(2,(m.raw-median)/120))-
        loss*Math.log1p(gap)-small*Math.min(1,gap)-reply*Math.log1p(exposure));
    });
  }
  function match(elo,rng=Math.random){
    const near=bots.filter(bot=>Math.abs(bot.elo-elo)<=150);
    if(!near.length)return elo<bots[0].elo?bots[0]:bots.at(-1);
    return near[Math.floor(rng()*near.length)];
  }
  // Glicko, one result per rating period. Bots have fixed ratings with an
  // estimated deviation of 75 points. The local RD floor keeps wins meaningful.
  function rating(elo,opponent,score,rd=250,days=0){
    const q=Math.LN10/400;
    const g=1/Math.sqrt(1+3*(q*75/Math.PI)**2);
    const expected=1/(1+10**(g*(opponent-elo)/400));
    // Uncertainty increases during inactivity, without any rating decay.
    const variance=Math.min(350**2,rd**2+64*Math.max(0,days));
    const updated=1/(1/variance+(q*g)**2*expected*(1-expected));
    const delta=Math.round(q*g*updated*(score-expected));
    return {next:Math.max(100,elo+delta),rd:Math.max(55,Math.sqrt(updated))};
  }
  // Use the game's own move objects for output, including the distinction
  // between a 960 castle and an ordinary king move to the same square.
  const moveKey=m=>m.rookFrom?m.san.replace(/[+#]$/,""):m.lan;
  function weighted(rows,weights,rng){
    let ticket=rng()*weights.reduce((sum,w)=>sum+w,0);
    for(let i=0;i<rows.length;i++)if((ticket-=weights[i])<0)return rows[i];
    return rows.at(-1);
  }
  function opening(board,bot,moves,rng){
    if(!window.CHESS_OPENINGS||board.moveNumber()>6)return;
    const history=board.history({verbose:true});
    if((history[0]?.before??board.fen())!==ChessRules.DEFAULT_POSITION)return;
    const line=history.map(m=>m.san);
    if(line.length>=bot.book||line.length!==2*(board.moveNumber()-1)+(board.turn()==="b"?1:0))return;
    const choices=CHESS_OPENINGS[bot.elo<800?0:bot.elo<1600?1:2][line.join(" ")];
    if(!choices)return;
    const options=moves.filter(m=>choices[m.san]);
    if(options.length)return weighted(options,options.map(m=>choices[m.san]),rng);
  }
  function prepare(board,bot,rng,previous,randomStart,remaining){
    const moves=board.moves({verbose:true});
    const immediate=moves.length<2?moves[0]:!randomStart&&opening(board,bot,moves,rng);
    if(immediate||!moves.length)return {immediate:immediate||null};
    const fen=board.fen();
    // Reversible history matters for repetition even though a FEN alone
    // cannot represent it. No moves, including searches, touch the live game.
    if(previous===undefined){
      const half=+fen.split(" ")[4];
      previous=half?board.history({verbose:true}).slice(-half).map(m=>m.before):[];
    }
    const maxMs=Math.min(remaining/16,bot.time);
    const options={maxDepth:bot.depth,maxNodes:bot.nodes,maxMs,previous};
    return {fen,options,moves};
  }
  function selectMove(job,analysis,bot,rng){
    const legal=new Map(job.moves.map(m=>[moveKey(m),m]));
    const moves=analysis.moves.filter(m=>legal.has(m.uci));
    if(!moves.length)return job.moves[0];
    const mate=job.moves.find(m=>m.san.endsWith("#"));
    if(mate&&rng()<bot.mate)return mate;
    const best=moves[0];
    // Once a forcing line is found, advanced players tend to follow it.
    const forced=best.score>29000||best.score>=500&&moves[1]?.safe<best.safe-200;
    if(rng()<bot.focus||forced&&rng()<bot.coeffs[3]*.75)return legal.get(best.uci);
    return legal.get(weighted(moves,weights(moves,bot),rng).uci);
  }
  let local;
  function localMove(job,bot,rng){
    local??=createChessSearch();
    return selectMove(job,local.analyze(job.fen,job.options),bot,rng);
  }
  function choose(board,bot,rng=Math.random){
    const job=prepare(board,bot,rng,undefined,false,Infinity);
    return job.moves?localMove(job,bot,rng):job.immediate;
  }

  // One analysis worker per open chess screen. A Blob keeps file:// play
  // self-contained. If local policy blocks workers, bound the synchronous cost.
  function opponent(){
    let worker,pending,blocked=false;
    function cancel(){
      pending=null;
      if(worker){
        worker.onmessage=worker.onerror=null;
        worker.terminate();worker=null;
      }
    }
    function fallback(){
      const task=pending;
      cancel();blocked=true;
      if(task){
        const {job,bot,done}=task;
        job.options.maxMs=Math.min(90,job.options.maxMs);
        done(localMove(job,bot,Math.random));
      }
    }
    function think(match,done){
      if(pending)cancel();
      const bot=match.bot;
      const remaining=match.clocks[match.game.turn()]||Infinity;
      const job=prepare(match.game,bot,Math.random,match.previous,match.mode===RANDOM,remaining);
      if(!job.moves){done(job.immediate);return;}
      pending={job,bot,done};
      if(blocked){fallback();return;}
      try{
        if(!worker){
          const code="const ai=("+createChessSearch.toString()+")();"+
            "onmessage=({data})=>postMessage(ai.analyze(data.fen,data.options));";
          const url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
          try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
          worker.onerror=e=>{e.preventDefault();fallback();};
          worker.onmessage=({data})=>{
            const task=pending;
            pending=null;
            if(task)task.done(selectMove(task.job,data,task.bot,Math.random));
          };
        }
        worker.postMessage({fen:job.fen,options:job.options});
      }catch{fallback();}
    }
    return {think,cancel};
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
    const ratings=record.chessRatings??=KamurochoLeisure.restore(record).chessRatings;
    const pool=ratings[modes[mode][2]];
    const elo=pool?.elo;
    const bot=mode===SURVIVAL?bots[stage]:match(elo,rng),human=rng()<.5?"w":"b";
    const position=mode===RANDOM?Math.floor(960*rng()):null;
    const game=new ChessRules.Chess(position===null?undefined:position960(position)),ms=modes[mode][1]*1000;
    const clocks={w:ms,b:ms},previous=[];
    let since=now,result=null,last=null;
    function end(reason,score){
      if(result)return;
      if(mode===SURVIVAL){
        const wins=stage+(score===1?1:0);
        record.survivalBest=Math.max(record.survivalBest||0,wins);
        result={reason,score,wins,done:score===0||wins===bots.length};
        return;
      }
      const now=Date.now();
      const days=pool.ratedAt?(now-pool.ratedAt)/86400000:0;
      const {next,rd}=rating(elo,bot.elo,score,pool.rd,days);
      pool.elo=next;
      pool.rd=rd;
      pool.ratedAt=now;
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
      if(last.piece==="p"||last.captured)previous.length=0;
      else previous.push(last.before);
      if(game.isCheckmate())end("Checkmate",game.turn()===human?0:1);
      else if(game.isStalemate())end("Stalemate",.5);
      else if(game.isInsufficientMaterial())end("Insufficient material",.5);
      else if(game.isThreefoldRepetition())end("Threefold repetition",.5);
      else if(game.isDrawByFiftyMoves())end("Fifty-move rule",.5);
    }
    return {game,clocks,previous,position,stage,mode,human,bot,elo,tick,move,resign:()=>end("Resigned",0),
      get last(){return last;},get result(){return result;}};
  }
  return {modes,bots,match,rating,choose,opponent,create,position960,puzzle,rushOrder,RANDOM,SURVIVAL,RUSH,LIBRARY};
})();
