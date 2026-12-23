(()=>{
  "use strict";
  const F=KamurochoNight.factories,T=NightTables;
  for(const id of ["ceelo","chohan","kabu","roulette","baccarat"])F[id]=kit=>{
    const {hud,key,finish,roll,box,dot,text,red,blue,mint,white,ink,gold,delta}=kit;
    const choices={
      ceelo:["Roll"],chohan:["Even","Odd"],baccarat:["Player","Banker","Tie"],
      kabu:["Hand 1","Hand 2","Hand 3","Hand 4"],
      roulette:["Red","Black","Odd","Even","Low","High",...Array.from({length:37},(_,i)=>i)]
    };
    const cards=T.shuffle(Array.from({length:40},(_,i)=>i%10));
    const bank=[cards.pop()],hands=Array.from({length:4},()=>[cards.pop()]);
    let pick=0,options=choices[id],lines=[],rolled=false,payout=0,round=0;
    function settle(rows,mult){
      lines=rows;rolled=true;payout=500*mult;
    }
    function dice(){
      const d=Array.from({length:3},()=>1+roll(6));
      return [d.join("   •   "),T.dice(d)];
    }
    function throwDice(){
      let dealer=dice();
      for(let i=1;i<3&&!dealer[1];i++)dealer=dice();
      lines=["Banker   "+dealer[0]];bank[0]=dealer[1];
    }
    if(id==="ceelo")throwDice();
    function select(){
      const bet=options[pick];
      if(rolled)return finish(payout>500?"You win!":payout?"Push":"House wins",payout,payout);
      if(id==="ceelo"){
        const [d,v]=dice();
        if(!v&&++round<3){lines[1]="No score   "+d;return;}
        const a=bank[0];
        settle([lines[0],"You   "+d],v===a?1:v>a?(v>10?4:v===8?3:2):0);
      }
      if(id==="chohan"){
        const a=1+roll(6),b=1+roll(6),n=(a+b)%2;
        settle([a+"   +   "+b+"   =   "+(a+b),options[n]],pick===n?2:0);
      }
      if(id==="roulette"){
        const n=roll(37);
        settle([n+"   "+(!n?"Green":T.reds.includes(n)?"Red":"Black"),"Your bet   "+bet],T.roulette(bet,n));
      }
      if(id==="baccarat"){
        const [p,b]=T.baccarat(T.shuffle(Array.from({length:52},(_,i)=>Math.min(i%13+1,10)%10)));
        const winner=T.score(p)===T.score(b)?2:T.score(p)>T.score(b)?0:1;
        settle(["Player   "+p.join(" + ")+"     •   "+T.score(p),"Banker   "+b.join(" + ")+"     •   "+T.score(b),options[winner]],
          winner===pick?[2,1.95,9][winner]:winner===2?1:0);
      }
      if(id==="kabu"){
        if(!round){
          round=1;const h=hands[pick];h.push(cards.pop());bank.push(cards.pop());
          lines=["You   "+h.join(" + ")+"    •   "+T.score(h),"Dealer shows   "+bank[0]];
          round=pick+1;options=["Stand","Draw"];pick=0;return;
        }
        const h=hands[round-1];
        if(pick)h.push(cards.pop());
        if(T.score(bank)<=4)bank.push(cards.pop());
        settle(["You   "+h.join(" + ")+"   •   "+T.score(h),"Banker   "+bank.join(" + ")+"   •   "+T.score(bank)],T.score(h)>T.score(bank)?2:0);
      }
    }
    return {
      key(k){if(k==="a")select();else if(delta[k]&&!rolled)pick=(pick+options.length+delta[k])%options.length;},
      draw(){
        box(0,22,320,170,"#0a514e");
        hud("¥500 stake",rolled?"A  Settle":"← → Choose      A Confirm      B Leave");
        if(!lines.length&&id==="roulette"){
          dot(160,99,68,ink);
          for(let n=0;n<=36;n++){
            const a=n*2*Math.PI/37;
            dot(160+60*Math.sin(a),99-60*Math.cos(a),4,!n?mint:T.reds.includes(n)?red:blue);
          }
          text(pick<6?"Pays 1 to 1":"Pays 35 to 1",160,102,gold,12);
        }else if(!lines.length&&id==="kabu"){
          hands.forEach(([v],i)=>{box(38+i*64,51,51,74,i===pick?gold:white);text(v||10,64+i*64,96,ink,24);});
          text("Keep the last digit. Ties go to the banker.",160,146);
        }else if(!lines.length){
          text(id==="chohan"?"Two dice • Even or odd?":"Nine wins • Face cards count as zero",160,75,gold,14);
          text(id==="chohan"?"Even money":"Player 1:1    Banker 0.95:1    Tie 8:1",160,110);
        }
        lines.forEach((s,i)=>text(s,160,68+32*i,i===0?gold:white,16));
        box(47,155,226,28,ink);
        text(rolled?"Return   ¥"+payout:"<    "+options[pick]+"    >",160,174,mint,14);
      }
    };
  };

  F.koi=({hud,text,box,finish,delta,gold,blue,mint,ink,red,white})=>{
    const deck=T.shuffle(Array.from({length:48},(_,i)=>i)),table=deck.splice(0,8);
    const hands=[deck.splice(0,8),deck.splice(0,8)],piles=[[],[]],prev=[0,0];
    let at=0,mode="hand",selected,options=[],calls=0;
    function play(side,card,match){
      T.capture(table,piles[side],card,match);
      if(mode!=="draw"){
        const top=deck.pop();
        const pairs=table.filter(c=>T.month(c)===T.month(top));
        if(!side&&pairs.length===2){mode="draw";selected=top;options=pairs;at=0;return;}
        T.capture(table,piles[side],top);
      }
      mode="hand";at=0;
      const pts=T.yaku(piles[side]);
      if(pts>prev[side]){
        prev[side]=pts;
        if(side)return finish("Opponent scores "+pts,0);
        if(!hands[0].length)return bank();
        mode="call";return;
      }
      if(!side)cpu();
      else if(!hands[0].length)finish("Draw",0,500);
    }
    function bank(){finish("Banked "+prev[0]+" points",prev[0],500+250*prev[0]*(calls+1));}
    function cpu(){
      const i=hands[1].findIndex(c=>table.some(t=>T.month(t)===T.month(c)));
      play(1,hands[1].splice(Math.max(0,i),1)[0]);
    }
    function key(k){
      if(mode==="call"){
        if(k==="a")bank();
        if(k==="right"){calls++;mode="hand";cpu();}
        return;
      }
      const hand=mode==="hand",set=hand?hands[0]:options;
      if(delta[k])at=(at+set.length+delta[k])%set.length;
      if(k!=="a"||!set.length)return;
      if(!hand)return play(0,selected,set[at]);
      selected=hands[0].splice(at,1)[0];
      options=table.filter(c=>T.month(c)===T.month(selected));
      if(options.length===2){mode="match";at=0;}else play(0,selected);
    }
    function draw(){
      const pile=piles[0].map(c=>T.flowers[c]);
      hud("You "+prev[0]+"   Rival "+prev[1],mode==="call"?"A  Bank      Right  Koi-koi for more":"← → Select month     A Play or match     B Quit");
      text("Bright "+pile.filter(t=>t==="B").length+"/3   Animal "+pile.filter(t=>t==="A").length+"/5   Ribbon "+pile.filter(t=>t==="R").length+"/5   Plain "+pile.filter(t=>t==="P").length+"/10",160,36,gold);
      function card(c,x,y,lit){
        box(x,y,27,32,lit?gold:blue);box(x+2,y+2,23,28,lit?ink:"#173c42");
        text(T.month(c)+1,x+14,y+13,white,11);
        text(T.flowers[c],x+14,y+26,({B:gold,A:mint,R:red,P:white})[T.flowers[c]]);
      }
      table.forEach((c,i)=>card(c,7+i%10*31,44+Math.floor(i/10)*34,mode==="hand"?T.month(c)===T.month(hands[0][at]):c===options[at]));
      text(mode==="call"?"A scoring set! Bank or keep going?":mode==="hand"?"Your cards    •    "+hands[1].length+" opposing cards left":"Month "+(T.month(selected)+1)+"  •  Pick a match",160,135,mint);
      hands[0].forEach((c,i)=>card(c,22+i*35,145,mode==="hand"&&i===at));
    }
    return {key,draw};
  };

  F.shogi=({hud,text,box,dot,finish,gold,blue,mint,ink,red,white})=>{
    const s=T.shogi();
    let legal=T.moves(s,1),from=null,cursor=58,drop=1,menu=false,promote=null,turn=0,last=-1;
    const held=()=>T.hand(s,1);
    function make(m){
      T.apply(s,m,1);turn++;from=null;promote=null;
      const replies=T.moves(s,-1);
      if(!replies.length)return finish("You win!",1000-turn,1000);
      const reply=T.cpu(s,replies);T.apply(s,reply,-1);last=reply.to;
      legal=T.moves(s,1);
      if(!legal.length)finish("Checkmate",0);
      else if(turn>=200)finish("Draw",0,200);
    }
    function key(k){
      if(promote){if(k==="a"||k==="left")make(promote[k==="a"?1:0]);return;}
      if(k==="select"){menu=!menu;from=null;return;}
      if(menu){
        if(k==="up"||k==="down")drop=(drop+6+(k==="up"?-1:1))%7+1;
        if(k==="a"&&held()[drop]){from=-drop;menu=false;}
        return;
      }
      if(World.DIRS[k]){
        const [dx,dy]=World.DIRS[k];
        cursor=(Math.floor(cursor/9)+dy+9)%9*9+(cursor%9+dx+9)%9;
      }
      if(k!=="a")return;
      const dest=legal.filter(m=>m.from===from&&m.to===cursor);
      if(dest.length===2)promote=dest;
      else if(dest.length)make(dest[0]);
      else from=from!==cursor&&s.cells[cursor]>0?cursor:null;
    }
    function draw(){
      hud("Turn "+(turn+1)+(T.checked(s.cells,1)?" • CHECK":""),promote?"A Promote     Left Keep":"D-pad Move   A Pick / place   SELECT Drops   B Quit");
      s.cells.forEach((v,i)=>{
        const x=8+i%9*19,y=26+18*Math.floor(i/9);
        box(x,y,18,17,i===cursor&&!menu?gold:i===from?mint:i===last?red:"#a97245");
        const lit=legal.some(m=>m.from===from&&m.to===i);
        if(v)text(T.glyph[Math.abs(v)],x+9,y+13,v>0?ink:white,12,17);
        if(lit)dot(x+14,y+3,2,mint);
      });
      text("CAPTURED",245,40,gold);
      text("You     Rival",252,54,mint);
      for(let i=1;i<=7;i++){
        if(menu&&drop===i)box(190,44+i*16,113,15,blue);
        text(T.glyph[i],205,56+i*16,menu&&drop===i?gold:white);
        text(held()[i],237,56+i*16,mint);text(T.hand(s,-1)[i],278,56+i*16,red);
      }
      text("Dark moves up",247,186,white,10);
    }
    return {key,draw};
  };
})();
