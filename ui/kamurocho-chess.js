window.ChessScreen=(()=>{
  "use strict";
  const C=KamurochoChess,ink="#101925",panel="#1e3040",paper="#fff0d4",gold="#ffca68",mint="#71e4bf",red="#ff726b";
  const glyph={k:"♚",q:"♛",b:"♝",n:"♞",r:"♜",p:"♟"};
  const modes=["No clock","10 min per side","1 min per side","3 min per side","5 min per side",
    "Random back rank • Untimed","Unrated • Until defeat","5 min • Unrated","Practice • Untimed"];
  const files="abcdefgh",promotions=["q","r","b","n"];
  function run(scene,r){
    scene.innerHTML='<div class="dig" style="padding:0"><canvas width="720" height="480" data-activity="chess" style="width:100%;height:100%"></canvas></div>';
    const canvas=scene.querySelector("canvas"),g=canvas.getContext("2d");
    const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    function text(str,x,y,size=18,color=paper,align="left",width=250){
      g.textAlign=align;g.fillStyle=color;g.font="bold "+size+"px sans-serif";
      g.fillText(str,x,y,width);
    }
    function piece(p,x,y,size=42){
      g.font=size+'px "DejaVu Sans", "Segoe UI Symbol", sans-serif';g.textAlign="center";
      g.lineWidth=2;g.strokeStyle=p.color==="w"?ink:paper;g.fillStyle=p.color==="w"?"#fffdf1":ink;
      g.strokeText(glyph[p.type],x,y);g.fillText(glyph[p.type],x,y);
    }
    const opponent=C.opponent();
    let thinking=false,reply=null;
    function cancelSearch(){
      opponent.cancel();thinking=false;reply=null;
    }
    let s,frame,mode=0,x=4,y=6,selected,targets=[],promotion,index=0,ask=false,yes=false,thinkAt;
    function square(i,j){return s.human==="w"?files[i]+(8-j):files[7-i]+(j+1);}
    const topics=Object.keys(CHESS_PUZZLES);
    let browsing=false,topic=0,pick=0,grid=false,run,hint=false,notice="",until=0;
    const rows=()=>CHESS_PUZZLES[topics[topic]];
    const solved=row=>r.leisure?.chessSolved?.[row.id];
    function home(){
      reset();s=null;run=null;browsing=false;grid=false;
    }
    function start(stage=0){
      reset();hint=false;
      if(mode===C.LIBRARY){
        if(!grid){browsing=true;return;}
        s=C.puzzle(r,rows()[pick]);
      }else if(mode===C.RUSH){
        if(!run){
          run={order:C.rushOrder(),score:0,missed:0,deadline:performance.now()+300000};
          until=0;
        }
        s=C.puzzle(r,run.order.shift(),run);
      }else s=C.create(r,mode,Math.random,performance.now(),stage);
      x=s.human==="w"?4:3;y=6;
      thinkAt=performance.now()+(mode===2?170:550);
    }
    function browse(k,dir){
      if(!grid){
        if(k==="b")home();
        else if(k==="a"){
          grid=true;pick=Math.max(0,rows().findIndex(row=>!solved(row)));
        }else topic=(topic+dir+topics.length)%topics.length;
      }else if(k==="b")grid=false;
      else if(k==="a")start();
      else{
        const count=rows().length;
        const step=k==="start"?20:(k==="up"||k==="down")?5*dir:dir;
        pick=(pick+count+step)%count;
      }
    }
    function after(k){
      if(thinking)cancelSearch();
      if(k!=="a"&&k!=="b")return;
      if(mode===C.LIBRARY){
        if(k==="b"){reset();s=null;}
        else{pick=(pick+1)%rows().length;start();}
      }else if(mode===C.SURVIVAL&&!s.result.done&&k==="a")start(s.result.wins);
      else if(mode===C.RUSH||mode===C.SURVIVAL)home();
      else if(k==="b")return true;
      else home();
    }
    function reset(){selected=null;targets=[];promotion=null;ask=false;}
    function move(m){
      s.move(m,performance.now());
      hint=false;
      if(run&&s.result&&run.order.length&&s.result.reason!=="Time expired"){
        notice=s.result.reason;until=performance.now()+900;
        start();return;
      }
      // A reply arriving during the resignation prompt must not dismiss it.
      selected=null;targets=[];promotion=null;
      if(s.row)return;
      const left=s.clocks[s.game.turn()]||Infinity;
      thinkAt=performance.now()+Math.min(mode===2?190:480,left/16);
    }
    function select(){
      if(s.game.turn()!==s.human)return;
      const sq=square(x,y);
      const castle=targets.find(m=>m.rookFrom===sq);
      if(castle)return move(castle);
      if(s.game.get(sq)?.color===s.human){
        if(sq===selected)return reset();
        selected=sq;targets=s.game.moves({square:sq,verbose:true});return;
      }
      const target=targets.find(m=>m.to===sq&&(mode!==C.RANDOM||!m.rookFrom));
      if(target?.promotion){promotion=sq;index=0;}
      else if(target)move(target);
    }
    function input(k){
      const dir=k==="left"||k==="up"?-1:k==="right"||k==="down"?1:0;
      if(!s){
        if(browsing)return browse(k,dir);
        if(k==="b")return true;
        if(k==="a")start();
        else mode=(mode+dir+C.modes.length)%C.modes.length;
        return;
      }
      s.tick(performance.now());
      if(s.result){
        return after(k);
      }else if(ask){
        if(k==="b")ask=false;
        if(dir)yes=!yes;
        if(k==="a"){if(yes){if(run)home();else s.resign();}ask=false;}
      }else if(promotion){
        if(k==="b")promotion=null;
        if(dir)index=(index+dir+4)%4;
        if(k==="a")move({from:selected,to:promotion,promotion:promotions[index]});
      }else if(k==="b"){
        if(selected)reset();
        else if(s.row&&!run){reset();s=null;}
        else{ask=true;yes=false;}
      }else if(k==="start"&&s.row&&!run)hint=!hint;
      else if(k==="a")select();
      else if(k==="left"||k==="right")x=(x+dir+8)%8;
      else if(k==="up"||k==="down")y=(y+dir+8)%8;
    }
    // Pointer play is especially useful on the one-minute clock.
    canvas.onpointerdown=e=>{
      const rect=canvas.getBoundingClientRect();
      const i=(e.clientX-rect.left)*720/rect.width,j=(e.clientY-rect.top)*480/rect.height;
      if(!s){
        if(grid){
          if(j>=413){browse(i<430?"start":"b",0);return;}
          if(i<32||i>=688||j<112||j>=400)return;
          pick=Math.floor(pick/20)*20+Math.floor((j-112)/72)*5+Math.floor((i-32)/132);
          start();
        }else if(browsing){
          if(j>=410){home();return;}
          if(j<77||j>=407)return;
          topic=Math.floor((j-77)/55);browse("a",0);
        }else if(j>=65&&j<416){
          mode=Math.floor((j-65)/39);start();
        }
      }else if(s.result)input("a");
      else if(ask){
        if(j>=232&&j<290){yes=i>=360;input("a");}
      }else if(promotion){
        if(j>=225&&j<290&&i>=216&&i<504){index=Math.floor((i-216)/72);input("a");}
      }else if(i>=32&&i<432&&j>=40&&j<440){
        x=Math.floor((i-32)/50);y=Math.floor((j-40)/50);select();
      }else if(i>460&&j>414)input("b");
      else if(i>460&&j>235&&j<300)input("start");
    };
    function clock(color){
      if(!C.modes[mode][1])return "∞";
      const t=Math.ceil(s.clocks[color]/1000);
      return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
    }
    function seat(color,name,elo,top){
      const active=s.game.turn()===color;
      box(464,top,236,94,panel);box(464,top,4,94,active?mint:panel);
      piece({color,type:"k"},490,top+34,28);
      text(name,512,top+30,20,active?mint:paper);
      text(elo==null?"Unrated":String(elo),684,top+30,16,gold,"right");
      text(clock(color),482,top+77,36,C.modes[mode][1]&&s.clocks[color]<10000?red:paper);
      text(color==="w"?"White":"Black",684,top+73,16,paper,"right");
    }
    function menu(){
      canvas.dataset.phase=browsing?(grid?"grid":"topics"):"menu";
      text("KAMUROCHO   /   CHESS",32,39,22,gold,"left",350);
      if(!browsing)text("Your rating",670,39,17,mint,"right");
      if(grid){
        const offset=Math.floor(pick/20)*20;
        text(topics[topic],32,88,22);
        text("Page "+(1+offset/20)+" of "+Math.ceil(rows().length/20),685,88,18,mint,"right");
        rows().slice(offset,offset+20).forEach((row,i)=>{
          const a=32+i%5*132,b=112+Math.floor(i/5)*72,on=pick===offset+i;
          box(a,b,124,64,on?gold:panel);
          text("#"+(offset+i+1),a+10,b+25,19,on?ink:paper);
          if(solved(row))text("✓",a+112,b+25,20,on?ink:mint,"right");
          text("Rating "+row.rating,a+10,b+50,15,on?ink:mint);
        });
        text("A  Play      Start  Next page      B  Themes",360,449,18,paper,"center",650);
        return;
      }
      if(browsing){
        topics.forEach((name,i)=>{
          const set=CHESS_PUZZLES[name],a=77+i*55,c=i===topic?ink:paper;
          box(70,a,580,48,i===topic?gold:panel);
          text(name,90,a+31,21,c);
          text(set.filter(solved).length+" / "+set.length,628,a+31,19,c,"right");
        });
        text("Lichess puzzles     •     A  Choose theme     B  Back",360,447,18,mint,"center",660);
        return;
      }
      C.modes.forEach(([name,,key],i)=>{
        const a=65+i*39,c=i===mode?ink:paper;
        box(32,a,656,35,i===mode?gold:panel);
        text(name,49,a+24,19,c);
        text(modes[i],240,a+24,17,c,"left",295);
        const rating=key?(r.leisure?.chessRatings?.[key]?.elo??KamurochoLeisure.chessStart):"—";
        text(String(rating),670,a+24,18,i===mode?ink:mint,"right");
      });
      const info=mode===C.RUSH?"Five minutes. A miss skips the puzzle. Best "+(r.leisure?.rushBest||0):
        mode===C.LIBRARY?"600 puzzles   •   A  Browse   •   B  Leave":
        mode===C.SURVIVAL?"Climb through 13 opponents. Draws repeat. Best "+(r.leisure?.survivalBest||0):
        mode===C.RANDOM?"Rated • Castle by selecting your king and then its rook.":
        "Rated   •   A  Play   •   B  Leave   •   Resigning counts as a loss";
      text(info,360,453,17,paper,"center",660);
    }
    function puzzlePanel(now){
      box(464,40,236,94,panel);
      text(run?"Puzzle Rush":topics[topic],480,73,21,gold);
      text(run?"Solved "+run.score+"    Missed "+run.missed:"Puzzle "+(pick+1)+" / "+rows().length,480,111);
      if(run){
        const t=Math.max(0,Math.ceil((run.deadline-now)/1000));
        text(Math.floor(t/60)+":"+String(t%60).padStart(2,"0"),582,200,40,t<=30?red:mint,"center");
        if(now<until)text(notice,582,241,19,notice==="Solved"?mint:red,"center");
      }else{
        text("Rating "+s.row.rating,582,186,20,mint,"center");
        if(s.wrong)text("Try another move",582,224,18,red,"center");
        text(hint?"Hint   "+s.hint:"Start   Hint",582,270,18,gold,"center");
      }
      box(464,300,236,94,panel);
      text(s.human==="w"?"White to move":"Black to move",582,339,21,mint,"center");
      text("Last move   "+s.last.san,582,375,17,paper,"center");
    }
    function draw(){
      box(0,0,720,480,ink);
      if(!s)return menu();
      const now=performance.now();
      s.tick(now);
      if(!s.row&&!s.result&&s.game.turn()!==s.human){
        if(!thinking){
          thinking=true;
          opponent.think(s,m=>{reply=m;});
        }
        if(reply&&now>=thinkAt){
          move(reply);reply=null;thinking=false;
        }
      }
      if(s.result&&thinking)cancelSearch();
      const game=s.game,check=game.isCheck(),result=s.result;
      canvas.dataset.phase=result?"result":ask?"resign":promotion?"promotion":game.turn()===s.human?"play":"thinking";
      canvas.dataset.last=s.last?.san||"";
      text("KAMUROCHO   /   CHESS",32,26,16,gold);
      text(C.modes[mode][0]+(mode===C.RANDOM?" #"+s.position:mode===C.SURVIVAL?" "+(s.stage+1)+"/13":""),432,26,16,mint,"right");
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        const a=32+i*50,b=40+j*50,sq=square(i,j),p=game.get(sq);
        const previous=s.last&&(s.last.from===sq||s.last.to===sq);
        box(a,b,50,50,selected===sq?gold:previous?"#96bf89":(i+j)%2?"#498383":"#ebd6ac");
        if(!j)text(sq[0],a+25,462,16,paper,"center");
        if(!i)text(sq[1],16,b+31,16,paper,"center");
        if(p){
          if(check&&p.type==="k"&&p.color===game.turn())box(a,b,50,50,red);
          piece(p,a+25,b+40);
        }
        if(targets.some(m=>(mode===C.RANDOM&&m.rookFrom?m.rookFrom:m.to)===sq)){
          g.beginPath();g.arc(a+25,b+25,p?22:7,0,Math.PI*2);
          if(p){g.strokeStyle="#b22e24";g.lineWidth=4;g.stroke();}
          else{g.fillStyle="#123c48aa";g.fill();}
        }
        if(x===i&&y===j){
          g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(a+3,b+3,44,44);
          g.strokeStyle=gold;g.lineWidth=3;g.strokeRect(a+3,b+3,44,44);
        }
      }
      if(s.row)puzzlePanel(now);
      else{
        seat(s.human==="w"?"b":"w",s.bot.name,s.bot.elo,40);
        text(check?"Check!":game.turn()===s.human?"Your move":"Thinking…",582,190,24,check?red:mint,"center");
        text(s.last?"Last move   "+s.last.san:"White moves first",582,232,18,paper,"center");
        if(mode===C.RANDOM)text("Castle   King → rook",582,273,16,gold,"center");
        seat(s.human,"You",s.elo,300);
      }
      text("A   Select / move",464,431,17,gold);
      text(selected?"B   Cancel":s.row?"B   Leave":"B   Resign",464,458,17,paper);
      if(!result&&!ask&&!promotion)return;
      box(0,0,720,480,"#080f1caa");box(142,151,436,174,gold);box(145,154,430,168,ink);
      if(result){
        if(s.row||mode===C.SURVIVAL){
          const title=run?"Puzzle Rush":s.row?"Puzzle solved":result.wins===C.bots.length?"Survival cleared":result.reason;
          const detail=run?run.score+" solved   •   "+run.missed+" missed":s.row?topics[topic]+"   #"+(pick+1):result.wins+" wins   •   "+s.bot.name;
          const help=run||result.done?"A   Return to menu":s.row?"A   Next puzzle     B   List":result.score===1?"A   Next opponent     B   Stop":"A   Rematch     B   Stop";
          text(title,360,198,23,gold,"center",400);
          text(detail,360,246,23,mint,"center",390);
          text(help,360,293,18,paper,"center",390);
          return;
        }
        const outcome=result.score===1?"Win":result.score===0?"Loss":"Draw";
        text(outcome+"  •  "+result.reason,360,198,23,gold,"center",400);
        text("Rating "+result.next+"  ("+(result.delta>0?"+":"")+result.delta+")",360,246,26,mint,"center");
        text("A   Play again       B   Leave",360,293,18,paper,"center",360);
      }else if(ask){
        text(run?"End Puzzle Rush?":mode===C.SURVIVAL?"End Survival?":"Resign this rated game?",360,207,23,gold,"center",390);
        text("Keep playing",274,268,20,yes?paper:mint,"center");
        text(run?"End run":"Resign",445,268,20,yes?mint:paper,"center");
      }else{
        text("Promote pawn",360,205,22,gold,"center");
        promotions.forEach((type,i)=>{
          if(index===i)box(220+72*i,225,64,60,mint);
          piece({type,color:s.human},252+72*i,270);
        });
      }
    }
    function loop(){draw();frame=requestAnimationFrame(loop);}
    loop();
    return GbaMenus.keys(input).finally(()=>{cancelSearch();cancelAnimationFrame(frame);canvas.onpointerdown=null;});
  }
  return {run};
})();
