window.RealmScreen = (() => {
  "use strict";
  const gold="#ffda83",mint="#7ff5dd",ink="#10172e",white="#fff8e3";
  async function showProgress(progress,label){
    if(progress.dp)await Screen.read("You got "+progress.dp+" DP!");
    if(progress.tokens)await Screen.read("You got "+progress.tokens+" Pack Token"+(progress.tokens===1?"":"s")+"!");
    if(progress.exp)await Screen.read((label?label+"\n":"You got ")+progress.exp+" Duelist EXP!");
    if(progress.lv>progress.was)await Screen.read("Your Duelist Level went up to "+progress.lv+"!");
    for(const key of progress.opened)await Screen.read("New at Kame Game!\n"+YUGIOH_SETS[key].name+" packs");
  }
  async function open(canvas,p,mode,rival,round,series) {
    const r=p.realms,g=canvas.getContext("2d"),D=QuickDuel;
    let cursor=0,notice="",duel,guard=false;
    const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    function text(s,x,y,color=white,size=7,align="center",width=228) {
      g.fillStyle=color;g.font="bold "+(size*2)+"px sans-serif";g.textAlign=align;
      g.save();g.scale(.5,.5);g.fillText(s,x*2,y*2,width*2);g.restore();
    }
    function panel(x,y,w,h,c=gold) {
      rect(x,y,w,h,ink);rect(x+1,y+1,w-2,h-2,c);rect(x+2,y+2,w-4,h-4,ink);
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
    let opponent=rival;
    async function visitClub(screen) {
      club.prepare(r);
      const cards=YUGIOH_CARDS,deck=r.decks[r.deckSlot];
      if(screen==="catalog"){
        await TrunkScreen.open({cards,trunk:r.trunk,deck:{main:[],side:[]},mode:"list",
          rightTitle:"Owned",rarityValues:()=>{const counts={};for(const [id,n] of Object.entries(r.trunk)){const k=YUGIOH_RARITY[id];counts[k]=(counts[k]||0)+n;}return counts;},
          only:cards.cards.map((_,i)=>i),
          title:"Card catalog"});
      }else{
        if(club.mainCount(deck.main)<40){notice=r.gotPackTokens ? "Build a 40-card main deck in your Trunk." : "Visit Solomon at Kame Game for 10 Pack Tokens.";return;}
        const seat=rival=>({name:rival.name,deck:KameGame.opponentDeck(rival)});
        const foe=seat(opponent);
        const tag=opponent.tag?.map(seat);
        const opts={cards,deck:deck.main.slice(),foe,you:p.name,tag};
        const result=series?await series(opts,deck):await DuelScreen.open(opts);
        const student=!!opponent.nos;
        const progress=round?DuelArena.settle(p,round,result):KameGame.award(r,result,student);
        if(!progress)return result;
        if(result.winner===0){
          if(!round){
            progress.dp=Math.min(student?800:2000,Player.MAX_MONEY-r.dp);
            r.dp+=progress.dp;
            progress.tokens=progress.packToken?1:0;
          }
          const prizePool=tag ? foe.deck.concat(tag[1].deck) : foe.deck;
          const weighted=prizePool.map(no=>[no,KameGame.DUEL_DROP[KameGame.rarityOf(no)]]);
          const total=weighted.reduce((sum,[,weight])=>sum+weight,0);
          const prizes=new Map();
          for(let i=0;i<3;i++){
            let roll=Math.random()*total;
            const [no]=weighted.find(([,weight])=>(roll-=weight)<0)||weighted[0];
            if(!prizes.has(no))prizes.set(no,{no,isNew:!r.trunk[no],count:0});
            prizes.get(no).count++;
            club.gain(r,[no]);
          }
          await CardShop.results({title:(tag ? foe.name+" & "+tag[1].name : foe.name)+"'s cards",cards:[...prizes.values()]});
          CardShop.close();
        }
        await showProgress(progress);
        return result;
      }
    }
    function draw() {
      g.clearRect(0,0,240,192);
      rect(0,0,240,192,"#07081c99");
      if(mode==="shop")list("Card shop  •  "+r.dp+" DP",D.prizes.map(id=>
        D.cards[id].name+"    "+(r.trunk[id]?"Owned":"100 DP")),"A  Buy     B  Back");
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
      if(k==="b"){change("done");return;}
      if(mode==="fight"){
        if(k==="left"||k==="right")cursor=(cursor+(k==="right"?1:2))%3;
        if(k==="up"||k==="down")guard=!guard;
        if(k==="a"){
          D.play(r,duel,cursor,guard);
          if(duel.result){
            notice=duel.result+"  •  "+duel.lp+" to "+duel.rival+" LP\n"+duel.last+"   +"+duel.reward+" DP";
            change("done");
          }
        }
        return;
      }
      const count={rivals:opponents.length,shop:D.prizes.length}[mode]||2;
      if(k==="up"||k==="down")cursor=(cursor+count+(k==="down"?1:-1))%count;
      if(k!=="a")return;
      switch(mode){
        case "shop":{
          const id=D.prizes[cursor];
          notice=D.buy(r,id)?D.cards[id].name+" added to your Trunk.":r.trunk[id]?"Already in your Trunk.":"You need 100 DP.";
          break;
        }
        case "rivals":
          opponent=club.rivals[cursor];
          change(opponent?"match":cursor===club.rivals.length?"rules":"done");
          break;
        case "rules":
          duel=cursor?null:D.start(r);guard=false;
          if(!cursor&&!duel)notice="You need nine different monsters.";
          change(duel?"fight":"done");break;
      }
    }
    canvas.classList.remove("hidden");
    g.save();g.setTransform(2,0,0,2,0,0);
    try {
      for (;;) {
        if (["match","catalog"].includes(mode)) {
          canvas.classList.add("hidden");
          let result;
          try { result=await visitClub(mode); }
          finally { TrunkScreen.close(); DuelScreen.close(); }
          if (!notice) return result;
          canvas.classList.remove("hidden");
          change("done");
        }
        if (mode==="done" && !notice) return;
        draw();
        await GbaMenus.keys(k=>{input(k);return true;});
      }
    } finally {
      g.restore();canvas.classList.add("hidden");
    }
  }
  return {open,showProgress};
})();

// Spectator scenes use the overworld actors and the same card sheets as the duel field.
window.DominoStory = (() => {
  const actor = (sprite,x,y,facing) => ({sprite,x,y,width:32,height:32,frames:9,
    localId:sprite,movement:"face_"+facing});
  const kaiba = {...actor("rd_kaiba",9,5,"left"),script:"Domino_Kaiba",id:90};
  function guest(sprite,x,y,facing) {
    const look=actor(sprite,x,y,facing);
    if(Overworld.position().map==="SC_57") look.drawScale=arenaScale(sprite);
    Overworld.addObject(sprite,{x,y,facing},look);
  }
  async function speech(name,x,y,text,cards=[],tape=null,toss=false) {
    Screen.say("");
    const layer=document.createElement("div");
    layer.className="duel-speech";
    const bubble=document.createElement("div");
    bubble.className="duel-bubble";
    bubble.setAttribute("role","status");
    bubble.style.bottom=(100-(y*16-8)/192*100)+"%";
    bubble.style.setProperty("--speaker",((x+.5)*100/15-10)/.8+"%");
    if (Overworld.position().map==="SC_57") {
      layer.classList.add("duel-arena");
      bubble.style.bottom="76%";
      bubble.style.setProperty("--speaker",Math.max(4,Math.min(96,50+(x-7)*100/6))+"%");
    }
    const title=document.createElement("strong");
    title.textContent=name;
    bubble.append(title,text);
    layer.append(bubble);
    if (tape) {
      layer.classList.add("duel-tape");
      if (tape.live) layer.classList.add("kingdom-live");
      const tv=document.createElement("div");
      tv.className="tape-tv";
      const face=new Image();
      face.src="assets/yugioh/portraits-reshef/"+tape.portrait+".png";
      face.alt=tape.portrait==="grandpa" ? "Solomon" : "Pegasus";
      const clock=document.createElement("span");
      clock.textContent=tape.time;
      tv.append(face,clock);
      layer.append(tv);
      if (tape.portrait==="grandpa") layer.classList.add("tape-soul");
    }
    const C=YUGIOH_CARDS;
    for (const card of cards) {
      const no=DuelMonsters.numberOf(card);
      const pic=document.createElement("canvas");
      pic.width=pic.height=80;
      pic.setAttribute("aria-label",card);
      const img=new Image();
      const draw=()=>C.drawArt(pic.getContext("2d"),url=>{
        if(!img.src)img.src=url;
        return img;
      },no,0,0,80,80);
      img.onload=draw;
      draw();
      layer.append(pic);
    }
    document.querySelector(".screen").append(layer);
    try {
      window.GameAudio?.se?.("se_select");
      await Screen.waitForA();
      if (toss && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        bubble.remove();
        await Promise.all([...layer.querySelectorAll("canvas")].map((pic,i)=>{
          const dx=layer.clientWidth*(x+.5)/15-pic.offsetLeft-pic.offsetWidth/2;
          const dy=layer.clientHeight*(y+1)/12-pic.offsetTop-pic.offsetHeight/2;
          const pose=(u,v,r,scale)=>"translate("+u+"px,"+v+"px) rotate("+r+"deg) scale("+scale+")";
          return pic.animate([
            {transform:"none"},
            {transform:pose(dx,dy,0,.3),offset:.35},
            {transform:pose(dx+(i-2)*layer.clientWidth*.06,dy-layer.clientHeight*.34,220,.24),offset:.75},
            {transform:pose(dx+(i-2)*layer.clientWidth*.09,dy-layer.clientHeight*.22,390,.04),opacity:0}
          ],{duration:1050,delay:i*70,fill:"forwards"}).finished;
        }));
      }
    } finally { layer.remove(); }
  }

  const exodia=["Right Leg","Right Arm","Exodia","Left Arm","Left Leg"].map(part=>part==="Exodia"?"Exodia the Forbidden One":part+" of the Forbidden One");
  async function tower(f) {
    guest("rd_yugi",5,5,"right");
    guest("rd_kaiba",9,5,"left");
    guest("rd_joey",3,6,"up");
    guest("rd_tea",4,6,"up");
    guest("sc_person_49",10,6,"up");
    await Overworld.act([{who:"player",moves:["walk_up"]}]);
    const yugi=(line,cards)=>speech("Yugi",5,5,line,cards);
    const rival=(line,cards)=>speech("Kaiba",9,5,line,cards);
    await yugi("Where's my grandpa, Kaiba? Let him go!");
    await rival("Beat me and he walks out of here with you.");
    await yugi("Then deal. I'm using Grandpa's deck!");
    await rival("Blue-Eyes White Dragon! Attack!",["Blue-Eyes White Dragon"]);
    await yugi("I discard Kuriboh. Your attack deals no damage!",["Kuriboh"]);
    await rival("One turn bought you nothing. What could you possibly draw?");
    await yugi("The left arm! That's the fifth piece!",["Left Arm of the Forbidden One"]);
    await yugi("Exodia, obliterate!",exodia);
    await Overworld.shake(8,{x:2,y:1});
    await rival("Exodia... You actually did it. I lost.");
    // The passage on the right leads to the next cabin.
    await Overworld.act([{who:"rd_kaiba",moves:Array(5).fill("walk_right")}]);
    Overworld.removeObject("rd_kaiba");
    guest("rd_grandpa",7,4,"down");
    await Overworld.act([{who:"rd_grandpa",moves:["walk_down","face_left"]}]);
    await speech("Solomon",7,5,"I knew you'd take good care of my deck, Yugi. Let's go home.");
    f.duelSolomonHome=true;
    f.duelKaibaAway=true;
  }

  async function invitation(say) {
    guest("rd_joey",5,6,"right");
    guest("rd_yugi",6,5,"down");
    guest("rd_tea",7,5,"down");
    guest("sc_person_49",8,6,"left");
    await Overworld.act([{who:"player",moves:["walk_up","walk_up","face_up"]}]);
    await say(["Joey: You beat Kaiba, {PLAYER}?! I gotta hear how you pulled that off!",
      "Téa: Joey, the finals are about to start!",
      "Tristan: I'll get us seats. You two can talk decks on the way.",
      "Yugi: Meet us at the Tournament Arena, {PLAYER}! We'll save you a spot.",
      "Tournament Arena is now on your Domino City map."]);
    Overworld.refreshPeople();
  }

  async function finals(f) {
    guest("rd_yugi",5,6,"up");
    guest("rd_joey",9,6,"up");
    guest("rd_tea",4,6,"up");
    guest("sc_person_49",10,6,"up");
    guest("rd_weevil",5,4,"right");
    guest("rd_rex",9,4,"left");
    await speech("Joey",9,6,"Over here! We saved you a seat!");
    await speech("Téa",4,6,"It's the final! Weevil Underwood against Rex Raptor.");
    await speech("Tristan",10,6,"Rex tore through all those insects. Just one cocoon left!");
    await speech("Rex",9,4,"Two-Headed King Rex! Crack that cocoon!",["Two-Headed King Rex"]);
    await speech("Weevil",5,4,"Too late! My Great Moth just hatched!",["Great Moth"]);
    await speech("Rex",9,4,"My dinosaur! That was the last of my Life Points!");
    await speech("Announcer",7,4,"Your new tournament champion is Weevil Underwood!");
    await Overworld.act([
      {who:"rd_weevil",moves:["walk_right","walk_down","face_down"]},
      {who:"rd_rex",moves:["walk_left","walk_down","face_down"]}
    ]);
    await speech("Weevil",6,5,"Weevil Underwood. You and your friends picked the best seats to watch me win!");
    await speech("Rex",8,5,"I'm Rex Raptor. Enjoy that trophy, Weevil. I'll be back for it.");
    await speech("Yugi",5,6,"I'm Yugi. These are my friends. We all play!");
    await speech("Rex",8,5,"Then come talk to me. I've got time for another duel.");
    await Overworld.act([{who:"rd_yugi",moves:["face_right"]}]);
    await speech("Yugi",5,6,"Come back to Kame Game with me! Grandpa will want to hear how Weevil won.");
    await Overworld.act([
      {who:"rd_weevil",moves:["walk_up","walk_left","face_down"]},
      {who:"rd_rex",moves:["walk_up","walk_right","face_down"]}
    ]);
    f.duelFinalsSeen=true;
    Overworld.refreshPeople();
  }
  async function videotape(f,say) {
    guest("rd_yugi",5,5,"up");
    await Overworld.act([{who:"player",moves:["walk_up","walk_up","walk_left","face_up"]}]);
    await say(["Solomon: Yugi! This parcel came for you while you were at the finals.",
      "Yugi opens the parcel. Inside is a videotape addressed to him in gold ink.",
      "Yugi: Maximillion Pegasus? The creator of Duel Monsters sent me a tape?",
      "Yugi slides the tape into the player. The shop clock stops ticking."]);
    const play=(name,time,text,portrait="pegasus",card)=>speech(name,7,5,text,card?[card]:[],{time,portrait});
    await play("Pegasus","15:00","Hello, Yugi. I've set aside fifteen minutes for our duel. If time runs out, I win.","pegasus_2");
    await play("Yugi","15:00","A duel? How can you hear me through a recording?");
    await play("Pegasus","14:59","I can even see the Summoned Skull in your hand. Shall we begin?","pegasus_4");
    await play("Yugi","12:18","I'll put it on the field, then! Summoned Skull, attack!","pegasus","Summoned Skull");
    await play("Pegasus","12:17","My Illusionist Faceless Mage turns your own monster against you.","pegasus_1","Illusionist Faceless Mage");
    await play("Yugi","03:24","Spellbinding Circle! That should hold your mage.","pegasus_3","Spellbinding Circle");
    await play("Yugi","00:01","Dark Magician! One last attack!","pegasus_5","Dark Magician");
    await play("Pegasus","00:00","Time's up, Yugi. Your attack was a second too late. You lose.","pegasus_2");
    await play("Pegasus","00:00","And for my prize, I'll take your grandfather's soul.","pegasus_4");
    await Overworld.shake(8,{x:2,y:1});
    Overworld.removeObject("LOCALID_KAME_GAME_GRANDPA");
    await play("Solomon","00:00","Yugi! Can you hear me? I'm trapped inside the card!","grandpa");
    await play("Pegasus","00:00","Your grandfather's soul belongs to me now. Come to Duelist Kingdom if you want it back.","pegasus_2");
    await say(["The tape clicks to a stop. Solomon lies motionless behind the counter.",
      "Yugi: Grandpa! Please wake up!",
      "Yugi: {PLAYER}, I lost the duel. Pegasus took Grandpa's soul. I'm going to get it back."]);
    await Overworld.fadeToBlack();
    f.duelSolomonSoulTaken=true;
    Overworld.refreshPeople();
    await Overworld.fadeFromBlack();
    await say(["Clerk: Yugi took Solomon to the hospital. I'll look after the shop while they're away.",
      "Clerk: He asked you to meet him at Domino Docks. I've marked it on your map."]);
  }
  // The crossing temporarily replaces the pier backdrop, leaving its normal exits intact.
  let sailing=false, rescue=null;
  async function overboard(say) {
    const sheet=new Image();
    sheet.src="assets/world/sprites/rd_joey.png";
    await sheet.decode();
    Overworld.removeObject("rd_joey");
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    try {
      rescue={sheet,start:performance.now()};
      await wait(1150);
      await Overworld.act([{who:"sc_person_49",moves:["walk_up","walk_up","face_up"]}]);
      rescue.throwAt=performance.now();
      await wait(500);
      await say(["Téa: Joey! Grab the life ring!","Joey: Wait! I can see two of them!"]);
      rescue.pull=performance.now();
      await wait(1200);
    } finally {
      rescue=null;
      guest("rd_joey",5,4,"right");
    }
    await Overworld.act([{who:"rd_yugi",moves:["face_left"]}]);
    await say(["Joey: I got two, Yug. I tried to reach the others, but the current…",
      "Yugi: Joey, you scared me half to death! Give me your hand."]);
  }
  function drawRescue(g,x,y) {
    const {sheet,start,throwAt,pull}=rescue, now=performance.now();
    const t=Math.min(1,(now-start)/700), back=pull?Math.min(1,(now-pull)/1150):0;
    const u=88+Math.round(20*(t-back)), v=80-Math.round(44*(t-back)+40*Math.sin(t*Math.PI)+22*Math.sin(back*Math.PI));
    const swimming=t===1 && back<.5;
    g.save();
    g.translate(x,y);
    if(throwAt){
      const f=Math.min(1,(now-throwAt)/450);
      const rx=168+(u-168)*f, ry=70+(v-78)*f-18*Math.sin(f*Math.PI);
      g.strokeStyle="#ffe8ba";g.beginPath();g.moveTo(168,70);g.lineTo(rx,ry);g.stroke();
      g.lineWidth=3;
      for(let i=0;i<8;i++){
        g.strokeStyle=i%2?"#e3432c":"#fff7d9";
        g.beginPath();g.ellipse(rx,ry,10,4,0,i*Math.PI/4,(i+1)*Math.PI/4);g.stroke();
      }
      g.lineWidth=1;
    }
    const h=swimming?20:32;
    g.drawImage(sheet,throwAt?0:32,0,32,h,u-16,v-32+(swimming?Math.round(2*Math.sin(now/110)):0),32,h);
    if(swimming){
      g.strokeStyle="#b1f6ff";
      g.beginPath();g.ellipse(u,v-11,13,3,0,0,2*Math.PI);g.stroke();
      for(let i=0;i<2;i++){
        g.fillStyle="#ffe5a3"; g.fillRect(u-15+i*26,v-17,4,6);
      }
      const splash=(now-start-700)/450;
      if(splash<1)for(let i=-5;i<=5;i++){
        g.fillStyle="#dcffff";
        g.fillRect(u+Math.round(i*(1+3*splash)),v-10-Math.round((20-Math.abs(i)*2)*Math.sin(splash*Math.PI)),2,3);
      }
    }
    g.restore();
  }
  function drawDeck(g,x,y) {
    if (!sailing) return;
    const rect=(color,u,v,w,h)=>{ g.fillStyle=color; g.fillRect(x+u,y+v,w,h); };
    rect("#15365e",0,-16,240,80);
    rect("#294e78",0,-4,240,4);
    rect("#ffbe89",0,0,240,2);
    rect("#215582",0,2,240,12);
    rect("#174675",0,14,240,14);
    for(let i=0;i<5;i++) rect("#ffdfa5",40+i,2+i*3,13-i*2,1);
    const t=Math.floor(performance.now()/95);
    for(let i=0;i<76;i++) {
      const v=(i*31)%76-16;
      rect(v<0?"#88acca":i%2?"#285782":"#1c4873",(i*73+(v<0?0:t))%250-10,v,v<0?1:3+i%8,1);
    }
    for(let j=0;j<14;j++) {
      rect("#583e46",0,64+j*8,240,8);
      rect(j%2?"#a47253":"#b47f58",0,64+j*8,240,7);
      rect("#dca475",0,64+j*8,240,1);
      for(let u=j*27%64;u<240;u+=64) rect("#704a41",u,64+j*8,1,7);
    }
    for(const v of [45,55,64]) {
      rect("#34475e",0,v,240,4);
      rect("#d3e1dc",0,v,240,2);
    }
    for(let u=6;u<240;u+=32) {
      rect("#35445b",u,44,5,26);
      rect("#e1e7da",u,44,3,24);
    }
    if(rescue)drawRescue(g,x,y);
  }
  async function voyage(say,warp,docks) {
    await warp({map:docks.map,...docks.arrive});
    guest("rd_yugi",3,4,"down");
    guest("rd_joey",4,5,"down");
    guest("rd_tea",5,6,"down");
    guest("sc_person_49",6,7,"down");
    await say(["Yugi: {PLAYER}! Over here! This is the ship to Duelist Kingdom.",
      "Téa: Joey, Tristan and I are coming too. We're all going to help you get Grandpa back.",
      "All aboard! Last call for Duelist Kingdom!"]);
    for (const [who,n] of [["rd_yugi",0],["rd_joey",1],["rd_tea",2],["sc_person_49",3],["player",3]]) {
      await Overworld.act([{who,moves:[...Array(n).fill("walk_left"),...Array(who==="player"?5:n+2).fill("walk_up")]}]);
      if (who!=="player") Overworld.removeObject(who);
    }
    await Overworld.fadeToBlack();
    const pier=World.map(docks.map), top=pier.top;
    pier.top=false; // Hide the pier lamps and shrubs above the actors.
    sailing=true;
    try {
      await Overworld.teleport({map:docks.map,x:7,y:7,facing:"up"});
      guest("rd_yugi",6,5,"right");
      guest("rd_joey",5,6,"right");
      guest("rd_tea",9,6,"left");
      guest("sc_person_49",10,6,"left");
      guest("rd_weevil",11,5,"left");
      await say("Domino's lights fade into the distance. A familiar voice cuts through the wind.");
      await Overworld.act([{who:"rd_weevil",moves:["walk_left","walk_left","walk_left"]}]);
      await speech("Weevil",8,5,"Yugi! I heard you beat Kaiba with Exodia. Can I see all five cards together?");
      await speech("Yugi",6,5,"Sure. Grandpa spent years collecting these. Here, be careful with them.",exodia);
      await Overworld.act([{who:"rd_weevil",moves:["face_up"]}]);
      await speech("Weevil",8,5,"Five cards I won't have to worry about in the tournament!",exodia,null,true);
      await say(["Weevil flings all five pieces of Exodia over the railing. They scatter across the waves!",
        "Joey: Hey! Those are Yugi's cards!"]);
      await Overworld.act([{who:"rd_yugi",moves:["walk_up"]},{who:"rd_joey",moves:["walk_up","walk_up"]}]);
      await overboard(say);
      await say(["Yugi: Grandpa gave me those cards...","Téa: Yugi, look at me. You've still got us.",
        "Yugi: You're right. I'll find another way to beat Pegasus."]);
      await Overworld.fadeToBlack();
    } finally { sailing=false; pier.top=top; }
  }
  // Compensate for the closer camera, both during the finals and on return visits.
  const finalistScale = 16/32;
  const arenaScale = sprite => sprite==="rd_weevil" || sprite==="rd_rex" ? finalistScale : 18/32;
  const arena = [
    {...actor("rd_weevil",5,4,"down"),drawScale:finalistScale,script:"Domino_Practice_weevil",id:93},
    {...actor("rd_rex",9,4,"down"),drawScale:finalistScale,script:"Domino_Practice_rex",id:94}
  ];
  const island = [
    {...actor("rd_yugi",4,8,"right"), script:"Domino_KingdomYugi", id:91},
    {...actor("rd_weevil",10,8,"left"), script:"Domino_Weevil", id:92}
  ];
  const trail={
    phantom:["sc_kaiba",8,4,"Ghost of Kaiba","You look surprised. Who else could hold all three Blue-Eyes?","Will you face the ghost of Kaiba?","That dragon refused my order! Who interfered with the computer?"],
    mako:["sc_person_52",10,7,"Mako","You're standing on my fishing line!","The tide's turning. Care to test your sea legs?","You've earned a share of the catch. Save some for your friends!"],
    mai:["rd_mai",4,6,"Mai","That kid Joey thinks I can read a card through its back.","Could you spot my Harpies coming?","You saw through the perfume trick! Keep that between us."],
    rex:["rd_rex",8,6,"Rex","Mai sent me down here to knock Joey out. He wants to put his Time Wizard on the line!","How about a warm-up before I take him on?","That settles it. I'm bringing out Red-Eyes against Joey."],
    panik:["rd_person_030",4,4,"Panik","Your friend Mai left her chips with me. Hard to win when you can't see what's attacking.","Dare to play in the dark?","Take the chips! Just get that light out of my eyes!"],
    bakura:["sc_yami_bakura",11,5,"Bakura","That ring around my neck? Look closer. See your reflection moving in the cards?","Shall we play a Shadow Game?","Where am I? Last thing I remember, we were all sitting round the fire."],
    bonz:["sc_person_51",4,6,"Bonz","Keith helped me bury a few surprises in here.","Wanna see what crawls out of the ground?","Keith said my zombies couldn't lose. Where'd he go?"],
    para:["rd_person_023",8,7,"Para","Two brothers stand before the gate. Choose a friend to share your fate!","Can you escape our maze?","The way is clear. You beat us fair!"],
    dox:["rd_person_024",11,4,"Dox","Two against two, the choice is yours. Defeat us both to open the doors!","Can you escape our maze?","Both locks are open. Follow the torchlight to the steps."],
    keith:["sc_person_67",12,6,"Keith","Bonz lost his chips and you got past the brothers. Guess I have to do this myself.","Think you can take on a former champ?","You got lucky. I'll see you inside that castle."]
  };
  const castle={
    kaiba:["rd_kaiba",7,4,"Kaiba","Pegasus has Mokuba. I need to know you can stand up to him.","Show me what you've got!","You're ready. Take the stairs to the Duel Hall. I'll look for Mokuba."],
    mai:["rd_mai",7,5,"Mai","The draw put us together. No perfume this time. I promised a friend I'd play it straight.","Ready for the first round?","Joey's in the other bracket. If you meet him, give him a real fight."],
    keith:["sc_person_67",7,5,"Keith","That creator of yours made a fool of me once. I came here to settle the score.","Want to try and stop me?","What do you mean, check my sleeves?!"],
    joey:["rd_joey",7,5,"Joey","The prize money could pay for Serenity's eye operation. I can't hold anything back.","One last match for the title, pal?","I gave it everything. You're the champ, and you earned that shot at Pegasus."],
    pegasus:["rd_person_031",7,5,"Pegasus","Your friends are watching. So is my Millennium Eye.","Shall we play for their freedom?","I can't see the next card. How did you hide it from me?"]
  };
  function islandPeople(map,run) {
    const rules=Realms.kingdom, site=rules.sites.find(s=>s.map===map);
    const person=(key,[sprite,x,y],i)=>({...actor(sprite,x,y,"down"),id:100+i,script:"Domino_Island_"+key});
    const guide=person("travel",["rd_tea",12,7],0);
    if(map==="RD_40")return [...island,guide];
    if(map==="RD_42")return [guide];
    if(!site || !run)return [];
    if(site.foes)return site.foes.map((k,i)=>{
      const rival=person(k,trail[k],i);
      if(run.wins[k] && k==="phantom")rival.sprite="rd_rare_hunter";
      if(run.wins[k] && k==="bakura")rival.sprite="sc_bakura";
      return rival;
    });
    const stage=run.stage||0;
    const current=map==="DK_Gate"?"kaiba":map==="DK_Hall"?rules.bracket[Math.min(3,Math.max(1,stage))]:"pegasus";
    const people=[person("castle",castle[current],0)];
    if(map==="DK_Hall" || map==="DK_Throne")people.push(person("support",["rd_yugi",map==="DK_Throne"?3:4,7],1));
    return people;
  }
  function drawExit(g,map,x,y){
    if(!map.startsWith("DK_"))return;
    const exit=WORLD_MAPS[map].triggers[0];
    x+=exit.x*16+8;y+=exit.y*16+7+Math.round(Math.sin(performance.now()/220)*2);
    for(let i=0;i<5;i++){
      g.fillStyle="#27213d";g.fillRect(x-6+i,y+i,13-2*i,3);
      g.fillStyle="#ffde63";g.fillRect(x-5+i,y+i,11-2*i,1);
    }
  }
  async function islandScene(key,say) {
    const lines={
      DK_Beach:["Joey: Smell that? Somebody's cooking fish!","Mai: You can have lunch after you earn a few chips. Rex is looking for you, Wheeler."],
      DK_Woods:["A campfire flickers between the trees. A whistle cuts through the dark.","Mai: That eliminator took my chips. Watch the shadows behind his castle!"],
      DK_Cave:["Tristan: Joey! Can you hear me?","Joey: Down here! Some guys in bandannas shoved me into this cave.","Yugi: Para and Dox duel as a team. Pick one of us to back you up!"],
      DK_Gate:["Yugi: There's the castle. Kaiba's been waiting on the steps since we got here.","Téa: He says his little brother went missing inside."],
      DK_Hall:["Croquet: Your ten Star Chips are verified. No further wagers. The winner may challenge Mr. Pegasus.","Joey: Rex's Red-Eyes got me through the qualifiers. See you in the finals!"],
      DK_Throne:["Yugi: I found Kaiba's deck on the stairs. There were two new cards on top.","The faces of Kaiba and Mokuba stare out from the cards.","Yugi: He took their souls too. Let me help you, {PLAYER}."]
    };
    const guests={
      DK_Beach:[["rd_joey",4,8,"right"]],
      DK_Woods:[["rd_mai",5,6,"right"],["sc_person_49",9,6,"left"]],
      DK_Cave:[["sc_person_49",1,7,"right"],["rd_joey",6,7,"left"],["rd_yugi",4,8,"left"]],
      DK_Gate:[["rd_yugi",5,8,"right"],["rd_tea",10,8,"left"]],
      DK_Hall:[["rd_joey",11,7,"left"]]
    };
    const cast=guests[key]||[];
    for(const args of cast)guest(...args);
    try{
      if(cast.length){
        const [who,,,dir]=cast[0];
        await Overworld.act([{who,moves:["walk_"+dir,"face_"+dir]}]);
      }
      if(key==="DK_Throne")await Overworld.act([{who:"rd_yugi",moves:["face_right"]},{who:"player",moves:["face_left"]}]);
      if(lines[key])await say(lines[key]);
      if(key==="DK_Woods"){
        await Overworld.act([{who:"sc_person_49",moves:["face_up"]},{who:"player",moves:["face_up"]}]);
        await speech("Tristan",9,6,"Kaiba? Here? I thought he was back in Domino!");
        await speech("Mai",6,6,"Look at his glove. He's one of Pegasus's eliminators. That's a stolen deck!",["Blue-Eyes White Dragon"]);
      }
      if(key==="DK_Beach")await speech("Joey",5,8,"If I can win that Red-Eyes, I've got a real shot at the prize.",["Time Wizard","Red-Eyes Black Dragon"]);
    }finally{
      for(const [who] of cast)Overworld.removeObject(who);
    }
  }
  async function triumph(say) {
    await speech("Pegasus",7,5,"One moment I could read your thoughts. The next, I saw a different hand entirely!",[],{portrait:"pegasus_4",time:"DUELIST KINGDOM",live:true});
    guest("rd_joey",11,8,"left");
    guest("rd_kaiba",10,7,"down");
    await Overworld.act([{who:"rd_joey",moves:["walk_left","walk_left","face_left"]},
      {who:"rd_kaiba",moves:["walk_right","face_right"]}]);
    await say(["Yugi: Every time you looked, one of us was thinking about the cards the other would play.",
      "The portraits on the three cards fade. A boy calls out from the corridor.",
      "Mokuba: Seto! Wake up!","Kaiba: I'm here, Mokuba. Let's go home.",
      "The phone rings. Yugi holds it so close you can hear the voice on the other end.",
      "Solomon: Yugi? The nurse says I've been asleep for days. Did I miss the tournament?",
      "Yugi: Grandpa! We've got quite a story for you.",
      "You hand Joey the tournament prize check.","Joey: For Serenity? I don't know what to say. Wait till I call her!",
      "Duelist Kingdom complete! Solomon is back at Kame Game."]);
  }
  async function opening(say) {
    const {start,goal}=Realms.kingdom;
    const broadcast=(portrait,text)=>speech("Pegasus",7,5,text,[],{portrait,time:"DUELIST KINGDOM",live:true});
    await say(["Joey: Look up there! That screen just lit up!"]);
    await broadcast("pegasus_2","Welcome, duelists! See that castle on the hill? I'll be waiting inside.");
    await broadcast("pegasus","Your glove holds "+start+" Star Chips. Win "+goal+" in total to earn a place in my castle.");
    await broadcast("pegasus_4","Each side stakes one chip per duel. Lose or concede and it goes to your opponent. Draw and you both keep your chips.");
    await broadcast("pegasus_3","Beat a duelist once and move on. Rematches are for practice. Lose your last chip and you're out!");
    await say(["You received a dueling glove and "+start+" Star Chips!",
      "Yugi: Check your Star Chips in the Trunk's Inventory. If you lose them all, come see me here on the left.",
      "Joey: Weevil is on the right! Talk to Téa by the lift to explore the island."]);
  }
  async function weevilIntro(say) {
    await speech("Weevil",10,8,"Looking for Exodia? Try the bottom of the ocean!");
    await say("Yugi: You took those cards because you were afraid to face them.");
    await speech("Weevil",10,8,"Afraid? I won the finals! Just wait until my little friend here grows wings.",["Petit Moth","Cocoon of Evolution","Great Moth"]);
    await say("Joey: Remember the finals, {PLAYER}? Don't give that cocoon time to hatch!");
  }
  return {speech,kaiba,tower,invitation,finals,videotape,voyage,drawDeck,arena,trail,castle,islandPeople,drawExit,islandScene,triumph,opening,weevilIntro};
})();
