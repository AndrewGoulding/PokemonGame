window.RealmScreen = (() => {
  "use strict";
  const gold="#ffda83",mint="#7ff5dd",ink="#10172e",white="#fff8e3";
  const moves={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
  async function open(canvas,p,save,arriving) {
    const r=p.realms,g=canvas.getContext("2d"),D=QuickDuel;
    let mode="walk",cursor=0,notice="",amount=1,toDP=true,duel,guard=false;
    if(arriving)notice="You've arrived at the Realm Hub,\nthe place between the realms!";
    const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    function text(s,x,y,color=white,size=7,align="center",width=228) {
      g.fillStyle=color;g.font="bold "+(size*2)+"px sans-serif";g.textAlign=align;
      g.save();g.scale(.5,.5);g.fillText(s,x*2,y*2,width*2);g.restore();
    }
    function panel(x,y,w,h,c=gold) {
      rect(x,y,w,h,ink);rect(x+1,y+1,w-2,h-2,c);rect(x+2,y+2,w-4,h-4,ink);
    }
    function actor(x,y,clerk) {
      const coat=clerk?gold:"#5dbefa",hair=clerk?"#ad5037":"#35305c";
      rect(x-6,y-1,12,3,"#20204488");
      rect(x-4,y-5,8,6,ink);rect(x-5,y-9,10,7,coat);
      rect(x-6,y-7,2,4,"#ffbc86");rect(x+4,y-7,2,4,"#ffbc86");
      rect(x-5,y-16,10,8,"#ffcf98");rect(x-6,y-16,12,4,hair);
      rect(x-4,y-18,8,3,hair);rect(x-5,y-12,2,2,hair);
      rect(x-2,y-12,1,2,ink);rect(x+3,y-12,1,2,ink);
      rect(x-3,y-8,6,2,white);rect(x,y-8,2,4,clerk?"#bf412f":"#d34374");
      rect(x-1,y-1,2,2,"#444566");
    }
    function portal(x,c,t) {
      for(let j=0;j<3;j++){
        rect(x-16+j*2,61-j*2,32-4*j,3,j===1?gold:"#676690");
      }
      for(let i=0;i<6;i++){
        const w=14-i, h=17-i;
        for(let j=-h;j<=h;j++){
          const a=Math.round(w*Math.sqrt(1-j*j/(h*h)));
          rect(x-a,42+j,a*2,1,[ink,c,white,c,"#525086","#20234c"][i]);
        }
      }
      for(let j=0;j<12;j++){
        const a=t/900+j*2.4;
        rect(x+Math.round(Math.sin(a)*(j%8)),42+Math.round(Math.cos(a)*(j%10)),2,2,j%3?c:white);
      }
      for(const side of [-14,14]){
        rect(x+side-2,42,5,17,ink);rect(x+side-1,42,3,16,"#9088b9");
        rect(x+side-3,40,7,3,gold);rect(x+side-1,37,3,3,c);
      }
    }
    const picture=path=>{const img=new Image();img.src="assets/world/"+path+".png";return img;};
    const hub=picture("maps/RealmHub"),clerk=picture("sprites/clerk");
    const avatar=picture("sprites/player_"+(p.look==="wes"?"wes":"custom"));
    let facing="down";
    function drawHub(){
      rect(0,0,240,192,ink);
      g.save();
      g.imageSmoothingEnabled=false;
      g.scale(240/352,192/288);
      if(hub.naturalWidth)g.drawImage(hub,0,0);
      // The old third doorway now houses the exchange counter.
      rect(254,66,36,14,ink);rect(255,67,34,12,"#844b35");rect(255,67,34,3,gold);
      if(clerk.naturalWidth)g.drawImage(clerk,0,0,16,32,264,37,16,32);
      if(avatar.naturalWidth){
        const img=CharacterStyle.render(avatar,p);
        g.translate(r.x*16+8,r.y*16+16);
        if(facing==="right")g.scale(-1,1);
        g.drawImage(img,({down:0,up:1,left:2,right:2})[facing]*16,0,16,32,-8,-32,16,32);
      }
      g.restore();
      for(const site of Realms.sites.hub){
        const x=(site.x+1)*240/22;
        panel(x-29,7,58,12,site.id==="pokemon"?mint:gold);
        text(site.label,x,16,white,7,"center",54);
      }
      const near=Realms.nearby(r);
      rect(0,174,240,18,ink);
      text(near?"A  •  "+near.label:"Realm Hub   •   Start  Menu",5,186,mint,7,"left");
      text("₽ "+p.money+"    "+r.dp+" DP",235,186,gold,7,"right");
    }
    function world(t) {
      if(r.area==="hub")return drawHub();
      const city=r.area==="duel";
      rect(0,0,240,192,city?"#331b46":"#121937");
      for(let i=0;i<90;i++)rect(i*59%240,i*i*17%164,1,1,(i+Math.floor(t/700))%7? "#796cac":white);
      // Raised stone terrace, brass inlay and paired lanterns.
      for(let row=0;row<8;row++){
        const pad=row===0||row===7?24:16;
        rect(pad,28+row*16,240-2*pad,23,"#302748");
        rect(pad,28+row*16,240-2*pad,17,"#aca0be");
        for(let x=pad;x<240-pad;x+=16){
          const path=row===3||row===4||[48,112,176].includes(x);
          const shade=city?(path?"#95657b":"#69456b"):(path?"#657ca0":"#48547e");
          rect(x,28+row*16,16,16,"#353755");rect(x+1,29+row*16,15,15,shade);
          rect(x+1,29+row*16,14,1,"#ffffff20");
          rect(x+3,32+row*16,2,1,"#ffffff18");
        }
      }
      for(const y of [76,107,149])rect(31,y,178,1,gold);
      for(const x of [25,215])for(const y of [60,112,144]){
        rect(x-4,y-14,8,16,ink);rect(x-3,y-14,6,14,"#736792");
        rect(x-5,y-14,10,3,gold);rect(x-2,y-21,4,7,city?gold:mint);rect(x-1,y-19,2,4,white);
      }
      for(const s of Realms.sites[r.area]){
        const x=s.x*16+8;
        if (s.id==="exchange"||s.id==="arena") {
          actor(x,54,true);
          rect(x-15,51,30,12,ink);rect(x-14,52,28,10,city?"#764276":"#955038");
          rect(x-15,52,30,2,gold);
          for(let i=-1;i<=1;i++)rect(x-2+i*8,55,5,5,city?mint:gold);
        } else if(s.id==="trunk"){
          panel(x-11,42,22,18);rect(x-9,44,18,14,"#a64939");rect(x-9,49,18,2,gold);rect(x-2,48,4,5,white);
        } else portal(x,s.id==="pokemon"?mint:gold,t);
        panel(x-31,22,62,13,s.id==="pokemon"?mint:gold);
        text(s.label,x,31,white,7,"center",56);
      }
      actor(r.x*16+8,r.y*16+13,false);
      rect(0,0,240,16,ink);
      text(city?"DUEL MONSTERS":"REALM HUB",6,11,gold,8,"left");
      text((city?"":"₽ "+p.money+"    ")+r.dp+" DP",234,11,mint,7,"right");
      const near=Realms.nearby(r);
      panel(2,162,236,29,mint);
      text(near?"A  •  "+near.label:"Walk up to a portal or counter",120,174,white,8);
      text("Arrows  Move       Start  Menu       B  Back",120,185,mint);
    }
    function list(title,lines,hint) {
      const first=Math.max(0,Math.min(cursor-4,lines.length-7));
      const h=46+Math.min(7,lines.length)*14,y=96-h/2;
      panel(18,y,204,h);
      text(title,120,y+15,gold,9);
      lines.slice(first,first+7).forEach((line,i)=>{
        const active=first+i===cursor,top=y+21+i*14;
        if(active)rect(24,top,192,13,"#355478");
        text((active?"▶  ":"    ")+line,28,top+10,active?mint:white,8,"left",184);
      });
      text(hint,120,y+h-8,mint);
    }
    const club=DuelClub;
    const opponents=club.rivals.map(f=>f.name).concat("Practice duel","Leave");
    let opponent,opened;
    async function visitClub(screen) {
      club.prepare(r);
      const cards=YUGIOH_CARDS,deck=r.decks[r.deckSlot];
      if(screen==="trunk"){
        await TrunkScreen.open({cards,trunk:r.trunk,decks:r.decks,slot:r.deckSlot,
          selectDeck:i=>{r.deckSlot=i;},inventory:()=>[{label:"Duel Points",count:r.dp}]});
      }else if(screen==="catalog"||screen==="opened"){
        await TrunkScreen.open({cards,trunk:r.trunk,deck:{main:[],side:[]},mode:"list",
          rightTitle:"Owned",tokens:()=>{const counts={};for(const [id,n] of Object.entries(r.trunk)){const k=YUGIOH_RARITY[id];counts[k]=(counts[k]||0)+n;}return counts;},
          only:screen==="opened"?opened:cards.cards.map((_,i)=>i),
          title:screen==="opened"?"New cards":"Card catalog"});
      }else{
        if(club.mainCount(deck.main)<40){notice="Build a 40-card main deck in your Trunk.";return;}
        const foe={name:opponent.name,deck:club.duelDeck(opponent.deck)};
        const result=await DuelScreen.open({cards,deck:deck.main.slice(),foe,you:p.name});
        if(result.winner===0){
          const reward=Math.min(800,Player.MAX_MONEY-r.dp);
          const prizes=Array.from({length:3},()=>foe.deck[Math.floor(Math.random()*foe.deck.length)]);
          club.gain(r,prizes);
          r.dp+=reward;
          notice="Victory!  +"+reward+" DP and 3 cards.\n"+prizes.map(id=>cards.cards[id][0]).join(" • ");
        }
      }
    }
    const menu=()=>r.area==="duel"?["Trunk","Card shop","Save","Booster packs","Card catalog","Resume"]:["Save","Resume"];
    function draw() {
      world(performance.now());
      if(mode!=="walk")rect(0,0,240,192,"#07081c99");
      if(mode==="return")list("Step through the portal?",["Yes","No"],"Beyond it lies the Pokémon realm…");
      if(mode==="menu")list("Menu",menu(),"A  Select     B  Back");
      if(mode==="exchange")list("Exchange  •  1 for 1",["Pokédollars to DP","DP to Pokédollars"],"₽ "+p.money+"      "+r.dp+" DP");
      if(mode==="amount"){
        panel(15,52,210,88);
        text(toDP?"Pokédollars to DP":"DP to Pokédollars",120,68,gold,9);
        text(amount+"  /  "+Realms.limit(p,toDP),120,88,mint,12);
        text("← →  1      ↑ ↓  100      Start  Max",120,104);
        text("A  Review            B  Cancel",120,125);
      }
      if(mode==="confirm")list("Exchange "+amount+(toDP?" ₽ for "+amount+" DP?":" DP for "+amount+" ₽?"),["Confirm","Cancel"],"1 Pokédollar = 1 DP");
      if(mode==="shop")list("Card shop  •  "+r.dp+" DP",D.prizes.map(id=>
        D.cards[id].name+"    "+(r.trunk[id]?"Owned":"100 DP")),"A  Buy     B  Back");
      if(mode==="packs")list("Booster packs  •  "+r.dp+" DP",club.packs.map(k=>YUGIOH_SETS[k].name),"A  Buy 9 cards for 300 DP     B  Back");
      if(mode==="rivals")list("Duel table",opponents,"A  Choose opponent     B  Back");
      if(mode==="rules")list("Practice duel",["Begin","Leave"],"7 rounds  •  Higher LP wins  •  50 DP prize");
      if(mode==="fight"){
        const foe=D.cards[duel.foes.at(-1)];
        panel(5,5,230,182);
        text("ROUND "+(8-duel.foes.length)+" / 7",120,20,gold,9);
        text("You  "+duel.lp+" LP                  Rival  "+duel.rival+" LP",120,34,mint,8);
        text(foe.name+"   •   "+foe.atk+" ATK",120,52,white,10);
        text(duel.last||"Choose a monster and stance",120,65,gold);
        duel.hand.forEach((id,i)=>{
          const c=D.cards[id],x=12+73*i;
          panel(x,74,70,66,i===cursor?mint:"#74688c");
          if(i===cursor)rect(x+2,76,66,62,"#304763");
          text(c.name,x+35,87,white,8,"center",63);
          text(c.type+"   Lv "+c.level,x+35,99,gold,6);
          text("ATK  "+c.atk,x+35,115,guard?white:mint,8);
          text("DEF  "+c.def,x+35,129,guard?mint:white,8);
        });
        text(guard?"Defend  •  Higher DEF counters, else block":"Attack  •  Lower ATK loses the difference",120,156,mint,8);
        text("← →  Card      ↑ ↓  Stance      A  Play      B  Quit",120,175);
      }
      if(notice){
        panel(6,139,228,48,mint);
        notice.split("\n").forEach((s,i)=>text(s,120,153+i*11,white,8,"center",216));
        text("A  Continue",120,180,gold);
      }
    }
    function change(next) { mode=next;cursor=0; }
    function input(k) {
      if(notice){if(k==="a"||k==="b")notice="";return;}
      if(mode==="walk"){
        const step=moves[k];
        if(step)facing=k;
        if(step && Realms.walkable(r.area,r.x+step[0],r.y+step[1])){
          r.x+=step[0];r.y+=step[1];
        }
        if(k==="start"||k==="b")change("menu");
        const site=Realms.nearby(r);
        if(k!=="a"||!site)return;
        if(site.id==="exchange"||site.id==="trunk")change(site.id);
        else if(site.id==="pokemon" && p.location.map==="PalletTown_TimeMachine")change("return");
        else if(site.id==="arena")change("rivals");
        else {Realms.enter(p,site.id);facing="down";}
        return;
      }
      if(k==="b"){change(mode==="confirm"?"amount":mode==="amount"?"exchange":"walk");return;}
      if(mode==="fight"){
        if(k==="left"||k==="right")cursor=(cursor+(k==="right"?1:2))%3;
        if(k==="up"||k==="down")guard=!guard;
        if(k==="a"){
          D.play(r,duel,cursor,guard);
          if(duel.result){
            notice=duel.result+"  •  "+duel.lp+" to "+duel.rival+" LP\n"+duel.last+"   +"+duel.reward+" DP";
            change("walk");
          }
        }
        return;
      }
      if(mode==="amount"){
        const max=Realms.limit(p,toDP);
        amount=k==="start"?max:Math.max(1,Math.min(max,amount+({left:-1,right:1,up:100,down:-100}[k]||0)));
        if(k==="a")change("confirm");
        return;
      }
      const count={menu:menu().length,rivals:opponents.length,packs:club.packs.length,shop:D.prizes.length}[mode]||2;
      if(k==="up"||k==="down")cursor=(cursor+count+(k==="down"?1:-1))%count;
      if(k!=="a")return;
      switch(mode){
        case "return":
          if(!cursor)Realms.enter(p,"pokemon");
          change("walk");break;
        case "menu":{
          const selected=menu()[cursor];
          if(selected==="Save"){
            const result=save();
            notice=result.ok?"Game saved.":result.error;
          }
          change(({Trunk:"trunk","Card shop":"shop","Booster packs":"packs","Card catalog":"catalog"})[selected]||"walk");
          break;
        }
        case "exchange":
          toDP=cursor===0;
          if(!Realms.limit(p,toDP)){notice="No funds available or wallet full.";break;}
          amount=1;change("amount");break;
        case "confirm":
          if(!cursor)notice=Realms.exchange(p,toDP,amount)?"Exchanged "+amount+" at 1 for 1.\n₽ "+p.money+"     "+r.dp+" DP":"Exchange cancelled.";
          change("walk");break;
        case "shop":{
          const id=D.prizes[cursor];
          notice=D.buy(r,id)?D.cards[id].name+" added to your Trunk.":r.trunk[id]?"Already in your Trunk.":"You need 100 DP.";
          break;
        }
        case "packs":
          opened=club.buy(r,club.packs[cursor]);
          if(opened)change("opened");
          else notice="You need 300 DP.";
          break;
        case "rivals":
          opponent=club.rivals[cursor];
          change(opponent?"match":cursor===club.rivals.length?"rules":"walk");
          break;
        case "rules":
          duel=cursor?null:D.start(r);guard=false;
          if(!cursor&&!duel)notice="You need nine different monsters.";
          change(duel?"fight":"walk");break;
      }
    }
    canvas.classList.remove("hidden");
    g.save();g.setTransform(2,0,0,2,0,0);
    const timer=setInterval(()=>{if(mode==="walk"&&!notice)draw();},120);
    try {
      draw();
      while(r.area!=="pokemon"){
        const next=await GbaMenus.keys(k=>{
          input(k);
          if(r.area==="pokemon")return "exit";
          if(["trunk","match","catalog","opened"].includes(mode))return mode;
          draw();
        });
        if(next==="exit")break;
        canvas.classList.add("hidden");
        try {
          await visitClub(next);
        } finally {
          TrunkScreen.close();
          DuelScreen.close();
          canvas.classList.remove("hidden");
          change("walk");
          draw();
        }
      }
    } finally {
      clearInterval(timer);g.restore();canvas.classList.add("hidden");
    }
  }
  return {open};
})();
