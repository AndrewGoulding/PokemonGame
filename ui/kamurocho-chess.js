window.ChessScreen=(()=>{
  "use strict";
  const C=KamurochoChess,ink="#101925",panel="#1e3040",paper="#fff0d4",gold="#ffca68",mint="#71e4bf",red="#ff726b";
  const glyph={k:"♚",q:"♛",b:"♝",n:"♞",r:"♜",p:"♟"};
  const modes=["No clock","10 min per side","1 min per side"];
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
    let s,frame,mode=0,x=4,y=6,selected,targets=[],promotion,index=0,ask=false,yes=false,thinkAt;
    function square(i,j){return s.human==="w"?files[i]+(8-j):files[7-i]+(j+1);}
    function start(){
      s=C.create(r,mode);x=s.human==="w"?4:3;y=6;
      thinkAt=performance.now()+550;
    }
    function reset(){selected=null;targets=[];promotion=null;ask=false;}
    function move(m){
      s.move(m,performance.now());
      // A reply arriving during the resignation prompt must not dismiss it.
      selected=null;targets=[];promotion=null;
      thinkAt=performance.now()+(mode===2?190:480);
    }
    function select(){
      if(s.game.turn()!==s.human)return;
      const sq=square(x,y);
      if(s.game.get(sq)?.color===s.human){
        if(sq===selected)return reset();
        selected=sq;targets=s.game.moves({square:sq,verbose:true});return;
      }
      const target=targets.find(m=>m.to===sq);
      if(target?.promotion){promotion=sq;index=0;}
      else if(target)move(target);
    }
    function input(k){
      const dir=k==="left"||k==="up"?-1:k==="right"||k==="down"?1:0;
      if(!s){
        if(k==="b")return true;
        if(k==="a")start();
        else mode=(mode+dir+3)%3;
        return;
      }
      s.tick(performance.now());
      if(s.result){
        if(k==="b")return true;
        if(k==="a"){reset();s=null;}
      }else if(ask){
        if(k==="b")ask=false;
        if(dir)yes=!yes;
        if(k==="a"){if(yes)s.resign();ask=false;}
      }else if(promotion){
        if(k==="b")promotion=null;
        if(dir)index=(index+dir+4)%4;
        if(k==="a")move({from:selected,to:promotion,promotion:promotions[index]});
      }else if(k==="b"){
        if(selected)reset();
        else{ask=true;yes=false;}
      }else if(k==="a")select();
      else if(k==="left"||k==="right")x=(x+dir+8)%8;
      else if(k==="up"||k==="down")y=(y+dir+8)%8;
    }
    // Pointer play is especially useful on the one-minute clock.
    canvas.onpointerdown=e=>{
      const rect=canvas.getBoundingClientRect();
      const i=(e.clientX-rect.left)*720/rect.width,j=(e.clientY-rect.top)*480/rect.height;
      if(!s){
        const n=Math.floor((j-145)/75);
        if(n>=0&&n<3&&i>=120&&i<600){mode=n;start();}
      }else if(s.result)input("a");
      else if(ask){
        if(j>=232&&j<290){yes=i>=360;input("a");}
      }else if(promotion){
        if(j>=225&&j<290&&i>=216&&i<504){index=Math.floor((i-216)/72);input("a");}
      }else if(i>=32&&i<432&&j>=40&&j<440){
        x=Math.floor((i-32)/50);y=Math.floor((j-40)/50);select();
      }else if(i>460&&j>414)input("b");
    };
    function clock(color){
      if(!mode)return "∞";
      const t=Math.ceil(s.clocks[color]/1000);
      return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
    }
    function seat(color,name,elo,top){
      const active=s.game.turn()===color;
      box(464,top,236,94,panel);box(464,top,4,94,active?mint:panel);
      piece({color,type:"k"},490,top+34,28);
      text(name,512,top+30,20,active?mint:paper);
      text(elo+" Elo",684,top+30,16,gold,"right");
      text(clock(color),482,top+77,36,mode&&s.clocks[color]<10000?red:paper);
      text(color==="w"?"White":"Black",684,top+73,16,paper,"right");
    }
    function draw(){
      box(0,0,720,480,ink);
      if(!s){
        canvas.dataset.phase="menu";
        text("KAMUROCHO   /   CHESS",360,61,26,gold,"center",500);
        text((r.leisure?.chessElo??1000)+" Elo   •   Automatic matchmaking",360,103,19,mint,"center",520);
        C.modes.forEach(([label],i)=>{
          const c=i===mode?ink:paper;
          box(120,145+i*75,480,62,i===mode?gold:panel);
          text(label,142,184+i*75,23,c);text(modes[i],578,184+i*75,18,c,"right");
        });
        text("All games are rated. Resigning counts as a loss.",360,400,16,paper,"center",580);
        text("↑ ↓  Time control     A  Play     B  Leave",360,451,18,mint,"center",580);
        return;
      }
      const now=performance.now();
      s.tick(now);
      if(!s.result&&s.game.turn()!==s.human&&now>=thinkAt)move(C.choose(s.game,s.bot));
      const game=s.game,check=game.isCheck(),result=s.result;
      canvas.dataset.phase=result?"result":ask?"resign":promotion?"promotion":game.turn()===s.human?"play":"thinking";
      canvas.dataset.last=s.last?.san||"";
      text("KAMUROCHO   /   CHESS",32,26,16,gold);
      text(C.modes[mode][0],432,26,16,mint,"right");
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
        if(targets.some(m=>m.to===sq)){
          g.beginPath();g.arc(a+25,b+25,p?22:7,0,Math.PI*2);
          if(p){g.strokeStyle="#b22e24";g.lineWidth=4;g.stroke();}
          else{g.fillStyle="#123c48aa";g.fill();}
        }
        if(x===i&&y===j){
          g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(a+3,b+3,44,44);
          g.strokeStyle=gold;g.lineWidth=3;g.strokeRect(a+3,b+3,44,44);
        }
      }
      seat(s.human==="w"?"b":"w",s.bot.name,s.bot.elo,40);
      seat(s.human,"You",result?.next??s.elo,300);
      text(check?"Check!":game.turn()===s.human?"Your move":"Thinking…",582,190,24,check?red:mint,"center");
      text(s.last?"Last move   "+s.last.san:"White moves first",582,232,18,paper,"center");
      text("A   Select / move",464,431,17,gold);
      text(selected?"B   Cancel":"B   Resign",464,458,17,paper);
      if(!result&&!ask&&!promotion)return;
      box(0,0,720,480,"#080f1caa");box(142,151,436,174,gold);box(145,154,430,168,ink);
      if(result){
        const outcome=result.score===1?"Win":result.score===0?"Loss":"Draw";
        text(outcome+"  •  "+result.reason,360,198,23,gold,"center",400);
        text(result.next+" Elo  ("+(result.delta>0?"+":"")+result.delta+")",360,246,26,mint,"center");
        text("A   Play again       B   Leave",360,293,18,paper,"center",360);
      }else if(ask){
        text("Resign this rated game?",360,207,23,gold,"center",390);
        text("Keep playing",274,268,20,yes?paper:mint,"center");
        text("Resign",445,268,20,yes?mint:paper,"center");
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
    return GbaMenus.keys(input).finally(()=>{cancelAnimationFrame(frame);canvas.onpointerdown=null;});
  }
  return {run};
})();
