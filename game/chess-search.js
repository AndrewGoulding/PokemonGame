// Private analysis board for Kamurocho chess. The match and final move legality
// stay with chess.js. This factory can also run in a local Blob worker.
window.createChessSearch = function createChessSearch(){
  "use strict";
  // 0x88 squares, a8 = 0. The color bit is 8. A move stores two seven-bit
  // squares, a promotion type and special flags. Store each ply separately so
  // interrupted searches, en passant and overlapping 960 castles undo cheaply.
  const P=1,N=2,B=3,R=4,Q=5,K=6,BLACK=8,EP=1<<17,CASTLE=1<<18;
  const types=" pnbrqk",files="abcdefgh",value=[0,100,320,335,510,940,0];
  const knight=[-33,-31,-18,-14,14,18,31,33],bishop=[-17,-15,15,17];
  const rook=[-16,-1,1,16],king=bishop.concat(rook),dirs=[[],[],knight,bishop,rook,king,king];
  const algebraic=i=>files[i&7]+(8-(i>>4));
  const from=m=>m&127,to=m=>(m>>7)&127,promotion=m=>(m>>14)&7;
  const uci=m=>m&CASTLE?(to(m)%16===6?"O-O":"O-O-O"):
    algebraic(from(m))+algebraic(to(m))+(promotion(m)?types[promotion(m)]:"");
  const MAX=80,MATE=30000,INF=32000;
  const stack=Array.from({length:MAX+1},()=>({
    board:new Uint8Array(128),kings:new Uint8Array(9),moves:new Int32Array(256),scores:new Int32Array(256),
    count:0,turn:0,ep:-1,rights:0,half:0,hash:0,lock:0,phase:0,mg:0,eg:0,
    killer:0,second:0
  }));
  const castleRooks=new Int16Array(4),keep=new Int32Array(128);
  const mg=new Int16Array(2048),eg=new Int16Array(2048);
  const phase=[0,0,1,1,2,4,0];
  const distance=(a,b)=>Math.max(Math.abs((a&7)-(b&7)),Math.abs((a>>4)-(b>>4)));
  // Material and piece placement, interpolated between middlegame and endgame.
  for(let color of [0,BLACK])for(let i=0;i<120;i++){
    if(i&0x88)continue;
    const rank=color?i>>4:7-(i>>4),file=i&7;
    const x=Math.min(file,7-file),y=Math.min(rank,7-rank),center=x+y-4;
    const mid=[0,rank*6+3*x+(x>=2&&rank>=3?12:0),center*11-(rank===0?10:0),
      center*5+(rank>0?9:0),rank===6?19:0,center*2-(rank>1?9:0),
      -14*rank-12*x+(file===6||file===2?20:0)];
    const end=[0,rank*rank*2,center*9,center*4,rank*2,center*3,center*13];
    for(let t=P;t<=K;t++){
      const j=((t|color)<<7)+i;
      mg[j]=(color?-1:1)*(value[t]+mid[t]);
      eg[j]=(color?-1:1)*(value[t]+end[t]);
    }
  }
  // Two independent position keys guard the transposition table.
  let seed=198723;
  function randomKey(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed|0;}
  const keys=Int32Array.from({length:2200},randomKey),locks=Int32Array.from({length:2200},randomKey);
  function toggle(s,i){s.hash^=keys[i];s.lock^=locks[i];}
  function stateKey(s,state=s){
    toggle(s,2048+state.rights);
    if(state.ep>=0)toggle(s,2064+state.ep);
    if(state.turn)toggle(s,2199);
  }
  function put(s,i,p){
    const j=(p<<7)+i;
    s.board[i]=p;toggle(s,j);
    s.mg+=mg[j];s.eg+=eg[j];s.phase+=phase[p&7];
    if((p&7)===K)s.kings[p&8]=i;
  }
  function remove(s,i){
    const p=s.board[i],j=(p<<7)+i;
    s.board[i]=0;toggle(s,j);
    s.mg-=mg[j];s.eg-=eg[j];s.phase-=phase[p&7];
  }
  function load(fen){
    const [placement,side,rights,ep,half]=fen.split(" "),s=stack[0];
    s.board.fill(0);keep.fill(15);castleRooks.fill(-1);
    s.turn=side==="w"?0:8;s.half=+half;s.rights=s.mg=s.eg=s.phase=s.hash=s.lock=0;
    s.ep=ep==="-"?-1:(8-Number(ep[1]))*16+files.indexOf(ep[0]);
    let i=0;
    for(const c of placement){
      if(c==="/"){i+=8;continue;}
      if(+c){i+=Number(c);continue;}
      put(s,i++,types.indexOf(c.toLowerCase())|(c===c.toLowerCase()?8:0));
    }
    for(const c of rights){
      if(c==="-")continue;
      const us=c===c.toLowerCase()?8:0,home=us?0:112,k=s.kings[us];
      let r=home+files.indexOf(c.toLowerCase());
      if(c.toLowerCase()==="k"||c.toLowerCase()==="q"){
        const step=c.toLowerCase()==="k"?-1:1;
        r=home+(step<0?7:0);
        while(r!==k&&s.board[r]!== (us|R))r+=step;
      }
      if(s.board[r]!== (us|R))continue;
      const idx=(us>>2)+(r>k?1:0);
      castleRooks[idx]=r;s.rights|=1<<idx;
      keep[r]&=~(1<<idx);keep[k]&=~(3<<(us>>2));
    }
    stateKey(s);
    return s;
  }
  function attacked(b,sq,by){
    const behind=by?-16:16;
    if(b[sq+behind-1]===(by|P)||b[sq+behind+1]===(by|P))return true;
    for(let i=0;i<8;i++)if(b[sq+knight[i]]===(by|N))return true;
    for(let i=0;i<8;i++){
      const d=king[i];
      let j=sq+d;
      if(b[j]===(by|K))return true;
      while(!(j&0x88)&&!b[j])j+=d;
      if(b[j]===(by|Q)||b[j]===(by|(i<4?B:R)))return true;
    }
    return false;
  }
  function castles(s){
    const us=s.turn,b=s.board,k=s.kings[us],home=us?0:112;
    if(attacked(b,k,us^8))return;
    for(let side=0;side<2;side++){
      const idx=(us>>2)+side;
      if(!(s.rights&(1<<idx)))continue;
      const r=castleRooks[idx],kt=home+(side?6:2),rt=home+(side?5:3);
      let ok=true;
      for(let j=Math.min(k,r,kt,rt);j<=Math.max(k,r,kt,rt);j++){
        if(j!==k&&j!==r&&b[j]){ok=false;break;}
      }
      if(!ok)continue;
      b[k]=0;
      for(let j=Math.min(k,kt)+1;j<Math.max(k,kt);j++)if(attacked(b,j,us^8))ok=false;
      b[k]=us|K;
      if(ok)s.moves[s.count++]=k|(kt<<7)|CASTLE;
    }
  }
  function pawn(s,i,j){
    if(j<8||j>=112){
      for(let t=Q;t>=N;t--)s.moves[s.count++]=i|(j<<7)|(t<<14);
    }else s.moves[s.count++]=i|(j<<7);
  }
  function generate(s,captures){
    const b=s.board,us=s.turn,step=us?16:-16;
    s.count=0;
    for(let i=0;i<120;i++){
      if(i&8){i+=7;continue;}
      const p=b[i],t=p&7;
      if(!p||(p&8)!==us)continue;
      if(t===P){
        const j=i+step;
        if(!b[j]&&(!captures||j<8||j>=112)){
          pawn(s,i,j);
          if((i>>4)===(us?1:6)&&!b[j+step])s.moves[s.count++]=i|((j+step)<<7);
        }
        for(let dest=j-1;dest<=j+1;dest+=2){
          if(dest&0x88)continue;
          if(b[dest]&&(b[dest]&8)!==us)pawn(s,i,dest);
          else if(dest===s.ep)s.moves[s.count++]=i|(dest<<7)|EP;
        }
      }else{
        const ds=dirs[t];
        for(let n=0;n<ds.length;n++){
          const d=ds[n];
          for(let j=i+d;!(j&0x88);j+=d){
            if(b[j]){
              if((b[j]&8)!==us)s.moves[s.count++]=i|(j<<7);
              break;
            }
            if(!captures)s.moves[s.count++]=i|(j<<7);
            if(t===K||t===N)break;
          }
        }
      }
    }
    if(!captures&&(s.rights&(3<<(us>>2))))castles(s);
  }
  function play(s,m,next){
    const i=from(m),j=to(m),us=s.turn,p=s.board[i];
    next.board.set(s.board);next.kings.set(s.kings);
    next.hash=s.hash;next.lock=s.lock;stateKey(next,s);
    next.phase=s.phase;next.mg=s.mg;next.eg=s.eg;
    next.turn=us^8;next.rights=s.rights&keep[i]&keep[j];next.ep=-1;
    next.half=(p&7)===P||s.board[j]&&!(m&CASTLE)?0:s.half+1;
    remove(next,i);
    if(m&CASTLE){
      const side=(j&7)===6;
      remove(next,castleRooks[(us>>2)+Number(side)]);
      put(next,j+(side?-1:1),us|R);
    }else if(m&EP)remove(next,j+(us?-16:16));
    else if(s.board[j])remove(next,j);
    else if((p&7)===P&&Math.abs(j-i)===32){
      if(s.board[j-1]===(next.turn|P)||s.board[j+1]===(next.turn|P))next.ep=(i+j)>>1;
    }
    put(next,j,promotion(m)?us|promotion(m):p);
    stateKey(next);
    return !attacked(next.board,next.kings[us],next.turn);
  }
  // Negative scores favor the opponent of the side to move. Scan pawns once
  // for file structure, king cover and passed pawn races.
  const pawns=new Uint8Array(32),front=new Int8Array(32),pair=new Int8Array(9);
  function evaluate(s){
    const b=s.board,phase=Math.min(s.phase,24);
    let mid=s.mg,end=s.eg;
    pawns.fill(0);front.fill(-1);pair.fill(0);
    for(let i=16;i<104;i++){
      if(i&8){i+=7;continue;}
      const p=b[i];
      if((p&7)!==P)continue;
      const file=((p&8)<<1)+(i&7)+1,rank=p&8?7-(i>>4):i>>4;
      pawns[file]++;
      front[file]=Math.max(front[file],rank);
    }
    for(let i=0;i<120;i++){
      if(i&8){i+=7;continue;}
      const p=b[i];
      if(!p)continue;
      const t=p&7,c=p&8,sign=c?-1:1,f=(c<<1)+(i&7)+1,enemy=f^16;
      const step=c?16:-16;
      if(t===P){
        const progress=c?i>>4:7-(i>>4);
        const protectedPawn=b[i-step-1]===p||b[i-step+1]===p;
        if(pawns[f]>1){mid-=sign*10;end-=sign*15;}
        if(!pawns[f-1]&&!pawns[f+1]){mid-=sign*12;end-=sign*10;}
        if(protectedPawn){mid+=sign*10;end+=sign*9;}
        if(Math.max(front[enemy-1],front[enemy],front[enemy+1])<=progress){
          const free=!b[i+step],dist=distance(s.kings[c^8],i+step)-distance(s.kings[c],i+step);
          mid+=sign*progress*progress;
          end+=sign*(progress*(progress*(free?4:2)+dist*2));
        }
      }else if(t===K){
        let cover=0;
        for(let j=i+step-1;j<=i+step+1;j++){
          if(j&0x88)continue;
          if(b[j]===(c|P))cover+=17;
          else if(b[j+step]===(c|P))cover+=8;
          else if(!pawns[enemy+j-i-step])cover-=12;
        }
        mid+=sign*cover;
      }else{
        if(t===B&&++pair[c]===2){mid+=sign*32;end+=sign*45;}
        if(t===R&&!pawns[f])mid+=sign*(pawns[enemy]?12:24);
        if(b[i+step-1]===((c^8)|P)||b[i+step+1]===((c^8)|P))mid-=sign*32;
        const d=distance(i,s.kings[c^8]);
        mid+=sign*(4-d)*(t===Q?6:2);
        if(t===Q)continue;
        let mobility=0;
        const ds=dirs[t];
        for(let q=0;q<ds.length;q++){
          const dir=ds[q];
          for(let j=i+dir;!(j&0x88);j+=dir){
            if(!b[j]||(b[j]&8)!==c)mobility++;
            if(b[j]||t===N)break;
          }
        }
        mid+=sign*(mobility-5)*(t===R?2:4);
        end+=sign*(mobility-5)*3;
      }
    }
    if(phase<=5&&Math.abs(end)>350){
      const strong=end>0?0:8,weak=s.kings[strong^8];
      const edge=Math.max(Math.abs(2*(weak&7)-7),Math.abs(2*(weak>>4)-7));
      end+=Math.sign(end)*(edge*10-16*distance(weak,s.kings[strong]));
    }
    return 9+Math.trunc((s.turn?-1:1)*(mid*phase+end*(24-phase))/24);
  }
  function insufficient(s){
    if(s.phase>1)return false;
    for(let i=16;i<104;i++)if((s.board[i]&7)===P)return false;
    return true;
  }
  // Search a bounded number of positions. The wall clock is a safety cap;
  // only complete passes are eligible so board iteration order cannot pick a move.
  const SIZE=1<<16,history=new Int32Array(32768);
  const tableKey=new Int32Array(SIZE),tableLock=new Int32Array(SIZE),tableMove=new Int32Array(SIZE);
  const tableDepth=new Int8Array(SIZE),tableType=new Int8Array(SIZE),tableScore=new Int16Array(SIZE);
  const STOP={},EXACT=1,LOWER=2,UPPER=3;
  let nodes,limit,deadline,prior;
  function order(s,ttMove){
    const b=s.board;
    for(let i=0;i<s.count;i++){
      const m=s.moves[i],victim=m&EP?P:b[to(m)]&7;
      s.scores[i]=m===ttMove?2000000:promotion(m)||victim?
        1000000+16*(value[victim]+value[promotion(m)])-value[b[from(m)]&7]:
        m===s.killer?900000:m===s.second?800000:history[(s.turn<<11)+m];
    }
  }
  function pick(s,i){
    let best=i;
    for(let k=i+1;k<s.count;k++)if(s.scores[k]>s.scores[best])best=k;
    const m=s.moves[best];
    s.moves[best]=s.moves[i];s.scores[best]=s.scores[i];
    return m;
  }
  function repeated(s,ply){
    if(s.half<4)return false;
    for(let i=ply-4;i>=0&&i>=ply-s.half;i-=2){
      if(stack[i].hash===s.hash&&stack[i].lock===s.lock)return true;
    }
    // Avoid a third occurrence across the actual match boundary.
    if(s.half>=ply&&prior.size){
      const count=prior.get(s.hash);
      if(count>=2)return true;
    }
    return false;
  }
  function search(ply,depth,alpha,beta){
    if(++nodes>limit||(!(nodes&255)&&performance.now()>=deadline))throw STOP;
    const s=stack[ply],child=stack[ply+1];
    if(insufficient(s)||repeated(s,ply))return 0;
    const check=attacked(s.board,s.kings[s.turn],s.turn^8);
    if(s.half>=100&&!check)return 0;
    if(ply>=MAX-1)return evaluate(s);
    if(check&&ply<=10)depth++;
    const q=depth<=0,original=alpha,idx=s.hash&(SIZE-1);
    let ttMove=0;
    if(!q&&tableKey[idx]===s.hash&&tableLock[idx]===s.lock){
      ttMove=tableMove[idx];
      if(tableDepth[idx]>=depth){
        const score=tableScore[idx],type=tableType[idx];
        if(type===EXACT||(type===LOWER&&score>=beta)||(type===UPPER&&score<=alpha))return score;
      }
    }
    let best=-INF,bestMove=0,legal=0;
    if(q&&!check){
      best=evaluate(s);
      if(best>=beta)return best;
      alpha=Math.max(alpha,best);
    }
    generate(s,q&&!check);
    order(s,ttMove);
    for(let i=0;i<s.count;i++){
      const m=pick(s,i);
      if(!play(s,m,child))continue;
      if(s.half>=100)return 0;
      legal++;
      const quiet=!s.board[to(m)]&&!promotion(m)&&!(m&(EP|CASTLE));
      let score;
      if(legal===1||q)score=-search(ply+1,depth-1,-beta,-alpha);
      else{
        // Test later moves against the current leader. Re-search promising
        // quiet moves at full depth before letting them change the result.
        const reduce=depth>=3&&legal>4&&!check&&quiet&&m!==s.killer&&
          !attacked(child.board,child.kings[child.turn],s.turn);
        score=-search(ply+1,depth-(reduce?2:1),-alpha-1,-alpha);
        if(score>alpha&&(reduce||score<beta))score=-search(ply+1,depth-1,-beta,-alpha);
      }
      if(score>best){best=score;bestMove=m;}
      if(score>alpha)alpha=score;
      if(alpha>=beta){
        if(quiet&&!q){
          if(m!==s.killer){s.second=s.killer;s.killer=m;}
          history[(s.turn<<11)+m]+=depth*depth;
        }
        break;
      }
    }
    if(!legal){
      if(check)return ply-MATE;
      if(!q)return 0;
      // Quiescence normally searches captures only. Check for stalemate in
      // sparse endgames before returning a material advantage.
      if(s.phase<=5){
        generate(s,false);
        let found=false;
        for(let i=0;i<s.count&&!found;i++)found=play(s,s.moves[i],child);
        if(!found)return 0;
      }
    }
    if(!q&&Math.abs(best)<MATE-MAX){
      tableKey[idx]=s.hash;tableLock[idx]=s.lock;tableMove[idx]=bestMove;
      tableDepth[idx]=depth;tableScore[idx]=best;
      tableType[idx]=best<=original?UPPER:best>=beta?LOWER:EXACT;
    }
    return best;
  }
  function analyze(fen,{previous=[],maxNodes=50000,maxMs=1000,maxDepth=8,fullDepth=2}={}){
    prior=new Map();
    for(const pos of previous){
      const h=load(pos).hash;
      prior.set(h,(prior.get(h)||0)+1);
    }
    const s=load(fen),child=stack[1];
    nodes=0;limit=maxNodes;deadline=performance.now()+maxMs;
    history.fill(0);tableDepth.fill(-1);tableMove.fill(0);
    for(const entry of stack)entry.killer=entry.second=0;
    generate(s,false);
    const moves=[];
    for(let i=0;i<s.count;i++){
      const m=s.moves[i];
      if(!play(s,m,child))continue;
      const raw=-evaluate(child);
      const check=attacked(child.board,child.kings[child.turn],s.turn);
      const capture=!!(m&EP||s.board[to(m)]&&!(m&CASTLE));
      moves.push({m,uci:uci(m),raw,check,capture,score:raw,quick:raw,safe:raw});
    }
    let completed=0;
    moves.sort((a,b)=>b.raw-a.raw);
    try{
      for(let depth=1;depth<=maxDepth;depth++){
        let best=-INF;
        for(const entry of moves){
          play(s,entry.m,child);
          // For the first passes collect comparable scores for EVERY move.
          // Deeper passes can prune alternatives once they cannot beat best.
          entry.next=-search(1,depth-1,-INF,depth<=fullDepth?INF:-best);
          best=Math.max(best,entry.next);
        }
        for(const entry of moves){
          if(depth===1)entry.quick=entry.next;
          if(depth<=fullDepth)entry.safe=entry.next;
          entry.score=entry.next;
        }
        completed=depth;
        moves.sort((a,b)=>b.score-a.score);
        if(best>=MATE-MAX&&depth>=fullDepth)break;
      }
    }catch(e){if(e!==STOP)throw e;}
    return {moves,nodes,depth:completed};
  }
  function perft(fen,depth){
    load(fen);
    function count(ply){
      if(ply===depth)return 1;
      const s=stack[ply];generate(s,false);
      let total=0;
      for(let i=0;i<s.count;i++)if(play(s,s.moves[i],stack[ply+1]))total+=count(ply+1);
      return total;
    }
    return count(0);
  }
  return {analyze,perft};
};
