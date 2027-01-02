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
        if(!round && opponent===YUGIOH_DUELISTS.phantom && p.location.map==="DK_Arena146" && p.flags.duelKingdom?.phantomDuelSeen)
          foe.name="Impostor";
        // Keep the registered opponent identity and the regular deck intact.
        if(!round && opponent===YUGIOH_DUELISTS.rex && p.location.map==="DK_Ridge" && p.flags.duelKingdom?.story?.joeyWon){
          const red=DuelMonsters.numberOf("Red-Eyes Black Dragon");
          foe.deck=foe.deck.map(id=>id===red?DuelMonsters.numberOf("Giant Rat"):id);
        }
        const tag=opponent.tag?.map(seat);
        const opts={cards,deck:deck.main.slice(),foe,you:p.name,tag};
        const result=series?await series(opts,deck):await DuelScreen.open(opts);
        const student=!!opponent.nos;
        const progress=round?DuelArena.settle(p,round,result):KameGame.award(r,result,student);
        if(!progress)return result;
        if(result.winner===0){
          if(!round){
            progress.dp=Math.min(student?800:KameGame.characterDP(p.flags,opponent.name),Player.MAX_REALM_BALANCE-r.dp);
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
  const kaiba = {...actor("rd_kaiba",11,4,"left"),script:"Domino_Kaiba",id:90};
  function guest(sprite,x,y,facing) {
    const look=actor(sprite,x,y,facing);
    if(Overworld.position().map==="SC_57") look.drawScale=arenaScale(sprite);
    Overworld.addObject(sprite,{x,y,facing},look);
  }
  // These are spectator scenes. Each runs inside a one-time story transition
  // (boarding, a first victory or first entering the hall), never a duel reward.
  const cutaways={
    friendship:["DK_Gate",["Téa","rd_tea"],["Mai","rd_mai"],[
      [0,"Yugi lost his chips to Kaiba. He's afraid to pick up his deck again. Let me earn him a way in."],
      [1,"My spare chips against your best effort. Let's see it!", "Harpie Lady","Petit Angel"],
      [0,"Losing my first monster doesn't mean I have to give up. Waboku buys me another turn.", "Waboku"],
      [0,"Yugi, remember how many times you told me to look at my whole hand? I finally did.", "Shining Friendship","Silver Bow and Arrow","Elf's Light"],
      [1,"I could sweep those spells away with the card I set...", "Harpie's Feather Duster"],
      [1,"But look at him. He's picking up his deck. I concede, Téa. Take the chips."],
      [0,"If you draw Mai in the finals, watch out for Mirror Wall. It can cut your attacking monster's ATK in half.", "Mirror Wall"],
      [0,"Come on, Yugi. We're walking through those doors together."]
    ]],
    creator:["DK_Hall",["Kaiba","rd_kaiba"],["Pegasus","rd_person_031"],[
      [0,"Put Mokuba's soul on the line. You can have mine if I lose."],
      [1,"How generous! Even your dragon wants to join my little cartoon.", "Toon World","Blue-Eyes Toon Dragon"],
      [0,"Read my mind all you like. I'll play straight from the top of my deck.", "Blue-Eyes White Dragon"],
      [1,"Then let's see how many cards you have left once your own virus gets into that deck.", "Dragon Piper","Crush Card Virus"],
      [0,"One card left. Monster Reborn! Bring back Saggi!", "Monster Reborn","Saggi the Dark Clown"],
      [1,"Bickuribox takes the clown. Your turn, Kaiba. Go ahead and draw.", "Bickuribox"],
      [0,"The deck's empty... Mokuba, I'm sorry."],
      [1,"Two brothers, two portraits. I'll keep you side by side."]
    ]],
    eye:["DK_Study",["Bakura","sc_yami_bakura"],["Pegasus","rd_person_031"],[
      [1,"The guests have gone home. How did you get into my study?"],
      [0,"I followed the Ring. Every needle points to the same thing. Your Millennium Eye."],
      [1,"Then you know what it can do. I can see the move you're about to make."],
      [0,"Look deeper. Which of the minds inside this body did you read?"],
      [0,"I stake my Ring against your Eye. Let's see which of us can find the real soul first."],
      [1,"The light from the Ring... It's swallowing the Eye's power!"]
    ]]
  };
  // Supply the whole cast before the fade-in so regular NPCs never overlap
  // the duelists. The study scene takes place after the party has left.
  let stagedDuel=null;
  // These scenes use the regular map camera. A private scene has no
  // player avatar. Restore the precise starting tile on the way back.
  async function tableau(map,cast,play,view=null){
    const start=Overworld.position(), previous=stagedDuel;
    stagedDuel={map,cast};
    try{
      await Overworld.teleport({map,x:7,y:7,facing:"up",hidden:!view,...view});
      await play();
    }finally{
      stagedDuel=previous;
      await Overworld.teleport({...start,hidden:start.map==="DK_Study"});
    }
  }
  const walk=(who,...moves)=>Overworld.act([{who,moves}]);
  async function exchange(lines){
    for(const [name,text,...cards] of lines)await speech(name,text,cards);
  }
  const stories={
    bakura:async()=>tableau("DK_Woods",[["rd_yami_yugi",4,5,"right"],["sc_yami_bakura",10,5,"left"]],async()=>{
      await exchange([
        ["Bakura","See those tiny faces in the cards? Send one to the Graveyard and your friend goes with it."],
        ["Yugi","Joey! Get behind the shield before the Reaper reaches you!", "Flame Swordsman","Reaper of the Cards"],
        ["Bakura","Your little magician looks familiar. Care to tell me who's playing your hand now?", "Dark Magician"],
        ["Yugi","Téa, we need that spell back!","Magician of Faith","Monster Reborn"],
        ["Bakura","I'll take your magician for myself! Change of Heart!", "Change of Heart"],
        ["Ryou","Yugi! I'm inside the angel. I'll take one of my own monsters. Get that spirit out of my body!"],
        ["Yugi","Now! Dark Magician, send the spirit to the Graveyard!", "Dark Magician"]
      ]);
      await Overworld.shake(6,{x:2,y:1});
      await speech("Ryou","I can hear the others again! There's still one more card on the table...");
    }),
    labyrinth:async()=>tableau("DK_Labyrinth",[["rd_person_023",5,3,"down"],["rd_person_024",9,3,"down"],
      ["rd_yugi",6,6,"up"],["rd_joey",8,6,"up"],["rd_tea",4,7,"up"],["sc_person_49",10,7,"up"]],async()=>{
      await exchange([
        ["Para","Each turn you move a little more. Reach our side to find the door!", "Labyrinth Wall"],
        ["Joey","My Axe Raider can make it through there. Hey! Something's moving inside the wall!", "Axe Raider","Wall Shadow"],
        ["Yugi","Leave the maze to me. Joey, keep your Red-Eyes ready!", "Magical Hats"],
        ["Dox","Thunder, water, wind unite! Gate Guardian, end this fight!", "Gate Guardian"],
        ["Joey","Yug, your Summoned Skull and my Red-Eyes. Think they'll get along?", "Polymerization"],
        ["Yugi","Let's find out. Black Skull Dragon, attack!", "Black Skull Dragon"]
      ]);
      await Overworld.shake(5,{x:1,y:2});
      await speech("Para","The two of you have won your way. Your friend must pick a team to play!");
    },{x:7,y:7}),
    steps:async()=>tableau("DK_Gate",[["rd_yugi",6,5,"right"],["rd_kaiba",10,5,"left"],["rd_tea",5,7,"up"],
      ["rd_joey",6,7,"up"],["sc_person_49",8,7,"up"]],async()=>{
      await exchange([
        ["Kaiba","Pegasus promised me one chance to get Mokuba back. All I have to do is beat you, Yugi."],
        ["Yugi","Five chips each. Deal."],
        ["Kaiba","All three Blue-Eyes, joined together. Let's see you get past my Ultimate Dragon!", "Blue-Eyes Ultimate Dragon"],
        ["Yugi","Living Arrow lets me use Polymerization on your side. I fuse Mammoth Graveyard with your dragon!", "Spell Shattering Arrow","Mammoth Graveyard"],
        ["Joey","The heads are falling apart! One more attack, Yug!"]
      ]);
      await walk("rd_kaiba","walk_right","face_left");
      await speech("Kaiba","If your next attack knocks me off this ledge, who's going to save my brother?");
      await speech("Yugi","Celtic Guardian... stop! I won't risk Kaiba's life.",["Celtic Guardian"]);
      await speech("Kaiba","Then my last head attacks. I win.");
      await walk("rd_yugi","face_down");
      await speech("Téa","Yugi, look at me. You saved his life. There's no shame in that.");
    },{x:7,y:7}),
    night:async()=>tableau("DK_Study",[["sc_person_49",3,5,"right"],["sc_bakura",4,6,"right"],
      ["rd_tea",4,4,"right"],["rd_person_031",10,5,"left"]],async()=>{
      await speech("Téa","Tristan, I thought we were looking for a trick mirror. What are all these stone tablets doing under the castle?");
      await speech("Tristan","Look at the carvings. That's the same game Pegasus just played with Kaiba!");
      await walk("rd_person_031","walk_left","walk_left");
      await speech("Pegasus","Three little spies. Shall I find three more cards for my collection?");
      Overworld.removeObject("sc_bakura");guest("sc_yami_bakura",4,6,"right");
      await speech("Bakura","You forget, Pegasus. Yours isn't the only Millennium Item in this room.");
      await Overworld.shake(7,{x:2,y:1});
      Overworld.removeObject("rd_person_031");
      await speech("Bakura","Back to bed, both of you. By morning, this will seem like a dream.");
    }),
    rescue:async()=>tableau("DK_Study",[["sc_person_49",3,5,"right"],["sc_bakura",4,6,"right"],
      ["rd_person_055",10,5,"left"],["rd_rare_hunter",11,4,"left"]],async()=>{
      await speech("Tristan","That's Mokuba! He's breathing, but he won't wake up.");
      await speech("Bakura","Stand back. The guards have found us.");
      Overworld.removeObject("sc_bakura");guest("sc_yami_bakura",4,6,"right");
      await speech("Bakura","A card can hold a soul. What do you suppose it can do to a guard?",["Man-Eater Bug"]);
      await Overworld.shake(5,{x:1,y:1});Overworld.removeObject("rd_rare_hunter");
      await speech("Bakura","An empty body. Just what I need for a new host.");
      await walk("sc_person_49","walk_down","face_right");
      await speech("Tristan","Get away from him! It's that Ring again!");
      Overworld.removeObject("sc_yami_bakura");guest("sc_bakura",4,6,"left");
      await speech("Tristan","Out the window it goes. Let's get Mokuba someplace safe.");
    }),
    mai:async()=>tableau("DK_Hall",[["rd_yugi",5,5,"right"],["rd_mai",9,5,"left"],
      ["rd_tea",5,7,"up"],["rd_joey",6,7,"up"],["sc_person_49",8,7,"up"]],async()=>{
      await exchange([
        ["Mai","You're so scared of what you nearly did to Kaiba that you're barely looking at my field. Look again!", "Mirror Wall"],
        ["Yugi","My attack points are halved every time I attack!"],
        ["Mai","And my dragon grows with every Harpie. Are you going to give me a real duel?", "Harpie's Pet Dragon"],
        ["Yugi","You're right, Mai. I can't shut my other self out. We'll finish this together."]
      ]);
      Overworld.removeObject("rd_yugi");guest("rd_yami_yugi",5,5,"right");
      await speech("Yugi","I offer my monsters for the Black Luster Ritual. Black Luster Soldier, attack!",["Black Luster Ritual","Black Luster Soldier"]);
      await speech("Mai","I concede. That's the Yugi I wanted to face. Now, who's next?");
    },{x:7,y:7}),
    champion:async()=>{
      await tableau("DK_Hall",[["dk_keith",5,5,"right"],["rd_person_031",10,5,"left"],["rd_person_112",9,6,"left"]],async()=>{
        await speech("Keith","At the American championship I had Pegasus cornered. Then he called a kid down from the crowd.");
        await speech("Pegasus","Sam, read this note and play the card I've written down.");
        await speech("Sam","I play Flying Elephant!",["Flying Elephant"]);
        await speech("Keith","He'd predicted my whole turn. A kid beat me in front of the whole country.");
      });
    },
    keith:async(run)=>{
      await tableau("DK_Hall",[["rd_joey",5,5,"right"],["dk_keith",9,5,"left"],["rd_mai",10,7,"up"],
        ["rd_yugi",6,7,"up"],["rd_tea",5,7,"up"]],async()=>{
        if(!run.story?.pass){
          await speech("Joey","My entry card! I left it right under my pillow!");
          await speech("Mai","Catch, Wheeler. I won't need mine anymore. Give that creep a duel he'll remember.");
          (run.story ||= {}).pass=true;
        }
        await exchange([
          ["Keith","Your sword won't scratch my machines.", "Barrel Dragon"],
          ["Joey","Then I'll borrow one of your tricks. Graverobber, bring me Metalmorph!", "Graverobber","Metalmorph"],
          ["Keith","Time for another Seven Completed!", "7 Completed"],
          ["Joey","Time Machine! My dragon's back, and your machine's history!", "Time Machine","Red-Eyes Black Metal Dragon"],
          ["Keith","Wheeler beat me? No way. I've still got one match left."]
        ]);
      },{x:7,y:7});
    },
    joey:async()=>tableau("DK_Hall",[["rd_yugi",5,5,"right"],["rd_joey",9,5,"left"],
      ["rd_tea",5,7,"up"],["sc_person_49",8,7,"up"]],async()=>{
      await exchange([
        ["Joey","No holding back, Yug. I want to know how far I've come since those games at school."],
        ["Yugi","You taught me to trust my friends. Today I'll trust you to give me your best duel."],
        ["Joey","Your Summoned Skull and my Red-Eyes, together on my side of the field!","Black Skull Dragon"],
        ["Yugi","You found the right hat, Joey, but you also found my trap. Spellbinding Circle!","Magical Hats","Spellbinding Circle"],
        ["Joey","Then here's the first card you ever gave me. Time Wizard, spin!", "Time Wizard","Baby Dragon"],
        ["Téa","Baby Dragon grew up... but so did Yugi's magician!", "Thousand Dragon"],
        ["Yugi","After a thousand years of study, Dark Sage can give me the spell I need.", "Dark Sage","Monster Reborn"],
        ["Joey","My Life Points are gone. I guess it's up to you to save Grandpa."],
        ["Yugi","We made it here together, Joey. And you still have a chance at the prize for Serenity."]
      ]);
    },{x:7,y:7}),
    pegasus:async()=>tableau("DK_Throne",[["rd_yugi",4,5,"right"],["rd_person_031",10,5,"left"],
      ["rd_joey",6,7,"up"],["rd_tea",5,7,"up"],["sc_person_49",8,7,"up"]],async()=>{
      await exchange([
        ["Pegasus","Your friend may have won the prize, but the souls are still mine. Can you beat the Eye, Yugi-boy?", "Toon World"],
        ["Yugi","I'll set a card. My other self will play it without knowing what it is."]
      ]);
      Overworld.removeObject("rd_yugi");guest("rd_yami_yugi",4,5,"right");
      await speech("Pegasus","A mind shuffle! Let's see how long little Yugi can endure a Shadow Game.",["Relinquished"]);
      Overworld.removeObject("sc_person_49");
      stagedDuel.cast=stagedDuel.cast.filter(([id])=>id!=="sc_person_49");
      stagedDuel.cast[0][0]="rd_yami_yugi";
      await stories.rescue();
      await speech("Téa","Everyone, remember the mark on our hands. Stay with Yugi!");
      await speech("Yugi","My partner left me one last face-down card. Dark Magic Ritual!",["Dark Magic Ritual","Magician of Black Chaos"]);
      await speech("Pegasus","A thousand eyes, and every one of them is watching you!",["Thousand-Eyes Restrict"]);
      await speech("Yugi","Then let them all absorb my Kuriboh. Multiply!",["Kuriboh","Multiply"]);
      await Overworld.shake(6,{x:2,y:1});
      await speech("Yugi","The eyes are blinded. Magician of Black Chaos, finish the duel!",["Magician of Black Chaos"]);
      await speech("Pegasus","You win. I'll release all three souls.");
    },{x:7,y:7})
  };
  async function storyOnce(run,key){
    if(run.scenes?.[key])return;
    await stories[key](run);
    (run.scenes ||= {})[key]=true;
  }
  // The study camera stays on both actors during the transfer. Coordinates
  // below are in the map's 240 x 160 pixel space.
  let theft=null;
  function drawTheft(g,x,y){
    if(!theft)return;
    const t=theft.progress, motion=!theft.reduced, pulse=motion?Math.sin(12*t):0;
    const u=motion?t*t*(3-2*t):Number(t>.5);
    const cx=164-60*u,cy=72-(motion?38*Math.sin(Math.PI*u):0);
    g.save();g.translate(x,y);
    g.fillStyle="rgba(20,5,42,.52)";g.fillRect(0,0,240,160);
    const glow=(a,b,r,color)=>{
      const light=g.createRadialGradient(a,b,1,a,b,r);
      light.addColorStop(0,color);light.addColorStop(1,"rgba(61,15,100,0)");
      g.fillStyle=light;g.fillRect(a-r,b-r,r*2,r*2);
    };
    glow(104,85,46+3*pulse,"#c34cec66");
    g.strokeStyle="#ffd368";g.lineWidth=1.5;
    g.beginPath();g.arc(104,85,6,0,Math.PI*2);g.stroke();
    for(let i=0;i<5;i++){
      const angle=Math.PI*i/4;
      g.beginPath();g.moveTo(104+6*Math.cos(angle),85+6*Math.sin(angle));
      g.lineTo(104+11*Math.cos(angle),85+11*Math.sin(angle));g.stroke();
    }
    glow(cx,cy,34+2*pulse,"#fff1a6");
    g.translate(cx,cy);g.scale(1+.45*Math.sin(t*Math.PI),1+.45*Math.sin(t*Math.PI));
    g.fillStyle="#542b10";g.beginPath();g.arc(0,0,9,0,Math.PI*2);g.fill();
    g.fillStyle="#f9b633";g.beginPath();g.arc(0,0,8,0,Math.PI*2);g.fill();
    g.fillStyle="#fff1a8";g.beginPath();g.arc(-1,-1,6,0,Math.PI*2);g.fill();
    g.fillStyle="#4a2861";g.beginPath();g.moveTo(-7,0);g.quadraticCurveTo(0,-8,7,0);
    g.quadraticCurveTo(0,8,-7,0);g.fill();
    g.fillStyle="#fff";g.fillRect(-1,-2,2,2);g.restore();
  }
  async function stealEye(){
    await walk("sc_yami_bakura","walk_right","face_right");
    await walk("rd_person_031","face_down");
    theft={progress:0,reduced:matchMedia("(prefers-reduced-motion: reduce)").matches};
    try{
      await new Promise(resolve=>{
        const start=performance.now();
        function tick(now){
          theft.progress=Math.max(0,Math.min(1,(now-start)/2000));
          if(theft.progress===1)resolve();else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      await speech("Bakura","The Eye is mine. Now the Ring can lead me to the other Items.");
    }finally{theft=null;}
    await walk("sc_yami_bakura","walk_up","walk_left","walk_left","face_down");
  }
  async function cutaway(id){
    const [map,left,right,turns]=cutaways[id], start=Overworld.position();
    const study=id==="eye", hall=id==="creator";
    const cast=[
      [left[1],study?3:hall?4:5,5,"right"],[right[1],study?11:10,5,"left"]
    ];
    if(!study){
      cast.push(["rd_yugi",6,7,"up"],["rd_joey",8,7,"up"],["sc_person_49",9,7,"up"]);
      if(hall)cast.push(["rd_tea",5,7,"up"]);
    }
    stagedDuel={map,cast};
    try{
      await Overworld.teleport({map,x:7,y:7,facing:"up",hidden:study});
      await Overworld.act([{who:left[1],moves:["walk_right"]},{who:right[1],moves:["walk_left"]}]);
      for(const [index,[side,text,...cards]] of turns.entries()){
        if(!study)await Overworld.act([{who:"player",moves:[side?"face_right":"face_left"]}]);
        if(study && index===turns.length-1){
          await Overworld.act([{who:left[1],moves:["walk_right"]},{who:right[1],moves:["face_left"]}]);
          await Overworld.shake(6,{x:1,y:1});
        }
        if(id==="friendship" && index===6){
          await Overworld.act([{who:left[1],moves:["walk_down","walk_right","face_down"]},
            {who:"player",moves:["face_up"]}]);
        }
        await speech(side?right[0]:left[0],text,cards);
        if(hall && index===5)await Overworld.shake(5,{x:2,y:1});
      }
      if(study)await stealEye();
    }finally{
      stagedDuel=null;
      if(!study)await Overworld.teleport(start);
    }
  }

  // The castle uses a stepladder. A loss means a rematch at the same
  // step, so show the opponent's win without advancing the saved bracket.
  async function castleBracket(player,stage,winner){
    const opponents=Realms.kingdom.bracket.slice(1,4).map(key=>castle[key][3]);
    const current=stage-1,won=winner===0,draw=winner!==0&&winner!==1;
    const name=player.name || "You", victor=won?name:opponents[current];
    const result=draw?"Draw":victor+" wins";
    const caption=won?(current===2?"Tournament champion":"Advances to the "+(current===0?"semifinal":"final")):"Rematch available";
    const canvas=document.createElement("canvas");
    canvas.className="castle-bracket";
    canvas.width=720;canvas.height=480;
    canvas.setAttribute("role","img");
    canvas.setAttribute("aria-label","Duelist Kingdom · "+name+" vs "+opponents[current]+" · "+result+" · "+caption);
    canvas.dataset.round=stage;
    canvas.dataset.winner=draw?"draw":victor;
    const g=canvas.getContext("2d");g.scale(2,2);
    const gold="#ffda75",white="#f6f6ff",muted="#93a4c8";
    function text(str,x,y,size,color,max=320){
      g.fillStyle=color;g.font="bold "+size+"px sans-serif";g.textAlign="center";g.textBaseline="middle";
      g.fillText(str,x,y,max);
    }
    function slot(x,y,label,active,win){
      g.fillStyle=win?gold:active?"#d7ecff":"#566281";g.fillRect(x-45,y-13,90,26);
      g.fillStyle=win?"#815021":active?"#293f71":"#182340";g.fillRect(x-43,y-11,86,22);
      text(label,x,y+1,13,win?gold:active?white:muted,78);
    }
    function frame(t){
      const bg=g.createLinearGradient(0,0,360,240);
      bg.addColorStop(0,"#24365d");bg.addColorStop(.6,"#101733");bg.addColorStop(1,"#391d41");
      g.fillStyle=bg;g.fillRect(0,0,360,240);
      g.strokeStyle="#a9844d";g.strokeRect(5,5,350,230);
      text("✦   DUELIST KINGDOM   ✦",180,23,18,gold);
      g.fillStyle="#987642";g.fillRect(17,39,326,1);
      for(let i=0;i<3;i++){
        const x=62+i*118,y=79+i*18,live=i===current,done=i<current;
        const revealed=done || (live && t>.23);
        const advanced=i<=current || (i===current+1 && won && t>=1);
        text(["ROUND 1","SEMIFINAL","FINAL"][i],x,y-24,10,live?gold:muted);
        slot(x,y,advanced?name:"—",advanced,done || (revealed&&won));
        slot(x,y+38,opponents[i],!done,revealed&&live&&winner===1);
        if(i===2)continue;
        const progress=done?1:live&&won?t:0;
        g.strokeStyle="#546388";g.lineWidth=2;g.beginPath();
        g.moveTo(x+45,y);g.lineTo(x+59,y);g.lineTo(x+59,y+38);g.lineTo(x+45,y+38);
        g.moveTo(x+59,y+18);g.lineTo(x+73,y+18);g.stroke();
        if(progress){
          g.strokeStyle=gold;g.lineWidth=3;g.beginPath();g.moveTo(x+45,y);
          g.lineTo(x+45+Math.min(14,progress*46),y);
          if(progress*46>14)g.lineTo(x+59,y+Math.min(18,progress*46-14));
          if(progress*46>32)g.lineTo(x+59+progress*46-32,y+18);
          g.stroke();
        }
      }
      g.fillStyle="#0b1128";g.fillRect(7,176,346,57);
      g.globalAlpha=Math.min(1,t*2);
      text(result,180,195,19,gold);
      text(caption,180,218,13,white);
      g.globalAlpha=1;g.lineWidth=1;
    }
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    frame(reduced?1:0);
    document.querySelector(".screen").append(canvas);
    try{
      if(!reduced)await new Promise(resolve=>{
        const start=performance.now();
        function tick(now){
          const t=Math.min(1,Math.max(0,(now-start)/900));
          frame(t);
          if(t===1)resolve();else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      await new Promise(resolve=>setTimeout(resolve,1800));
    }finally{canvas.remove();}
  }
  async function speech(name,text,cards=[],tape=null,toss=null) {
    Screen.say("");
    const layer=document.createElement("div");
    layer.className="duel-speech";
    if(Overworld.position().map==="SC_57")layer.classList.add("finals");
    if (tape) {
      layer.classList.add("duel-tape");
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
      await Screen.read(name+": "+text);
      Screen.say("");
      if (toss && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        await Promise.all([...layer.querySelectorAll("canvas")].map((pic,i)=>{
          const dx=layer.clientWidth*(toss.x+.5)/15-pic.offsetLeft-pic.offsetWidth/2;
          const dy=layer.clientHeight*(toss.y+1)/12-pic.offsetTop-pic.offsetHeight/2;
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
    await walk("player","set_invisible");
    try{
      guest("rd_grandpa",3,4,"right");
      guest("rd_kaiba",11,4,"left");
      await speech("Solomon","Three Blue-Eyes on the field... I can't stop that attack.",["Blue-Eyes White Dragon"]);
      await speech("Kaiba","That's the duel, old man. Hand over the fourth Blue-Eyes.");
      await speech("Solomon","You're tearing it in half! That card was a gift from a dear friend!");
      await speech("Kaiba","And now it can never be played against me.");
    }finally{
      Overworld.removeObject("rd_grandpa");
      Overworld.removeObject("rd_kaiba");
      await walk("player","set_visible");
    }
    guest("rd_yugi",4,6,"right");
    guest("rd_joey",5,6,"left");
    guest("rd_tea",6,6,"left");
    guest("sc_person_49",7,6,"left");
    guest("rd_kaiba",11,4,"left");
    const yugi=(line,cards)=>speech("Yugi",line,cards);
    const rival=(line,cards)=>speech("Kaiba",line,cards);
    await speech("Téa","Hands in. You too, before you head over there, Yugi.");
    await speech("Joey","Is that a marker? Hey, I just washed this hand!");
    await speech("Téa","See the smile? We each get a piece. If you get scared out there, look down and remember who's got the rest.");
    await yugi("I think I got the crooked part.");
    await speech("Joey","That's my good side!");
    await speech("Tristan","Kaiba's already at the other end. Go get him, Yugi!");
    await Overworld.act([
      {who:"rd_yugi",moves:["walk_left","walk_up","walk_up","face_right"]},
      {who:"sc_person_49",moves:["walk_right","face_up"]},
      ...["rd_joey","rd_tea"].map(who=>({who,moves:["face_up"]})),
      {who:"player",moves:["walk_up"]}
    ]);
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
    guest("rd_grandpa",14,5,"left");
    await Overworld.act([{who:"rd_grandpa",moves:["walk_left","walk_left","walk_left","walk_down","walk_left","face_left"]}]);
    await speech("Solomon","I knew you'd take good care of my deck, Yugi. Let's go home.");
    f.duelSolomonHome=true;
    f.duelKaibaStunned=true;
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
    guest("rd_yugi",6,2,"down");
    guest("rd_joey",8,2,"down");
    guest("rd_tea",5,2,"down");
    guest("sc_person_49",9,2,"down");
    guest("rd_weevil",5,4,"right");
    guest("rd_rex",9,4,"left");
    await speech("Joey","Quick, over here! You can see Rex's whole field from this row!");
    await speech("Téa","Rex Raptor and Weevil Underwood. Whoever wins this duel takes the national title.");
    await speech("Rex","Take a good look, bug boy. Two-Headed King Rex!",["Two-Headed King Rex"]);
    await speech("Weevil","How about a little company for your dinosaur? I summon Basic Insect. In Attack Position.",["Basic Insect"]);
    await speech("Joey","Five hundred attack points? I could beat that bug with my shoe!");
    await speech("Yugi","Joey, look at Weevil's face-down card. He's been waiting for Rex to draw that dinosaur.");
    await speech("Rex","King Rex, flatten that pest!");
    await speech("Weevil","Right into my Vortex! Let's see those two heads agree on which way is up!");
    await speech("Tristan","Rex lost his attack. But what's that little guy gonna do when he gets another shot?");
    await speech("Weevil","Who says he gets another shot? Basic Insect, suit up! Insect Armor with Laser Cannon!",["Insect Armor with Laser Cannon"]);
    await speech("Rex","Hey! Where'd that cannon come from?!");
    await speech("Weevil","Fire!",["Basic Insect","Insect Armor with Laser Cannon"]);
    await Overworld.shake(6,{x:2,y:1});
    await speech("Joey","That little bug just blew both heads off my pick to win the tournament.");
    await speech("Téa","Good thing you didn't bet your shoes.");
    await speech("Announcer","Rex Raptor has zero Life Points! Your national champion is Weevil Underwood!");
    guest("rd_person_031",7,4,"down");
    await speech("Pegasus","A delightful upset, Weevil! Along with this trophy, you have the first invitation to my Duelist Kingdom tournament.");
    await speech("Yugi","Duelist Kingdom? That's the first I've heard of it.");
    Overworld.removeObject("rd_person_031");
    await speech("Rex","Enjoy that trophy, Weevil. Next time, I'll be ready for that trap.");
    await Overworld.act([{who:"rd_yugi",moves:["face_right"]}]);
    await speech("Tristan","I kept waiting for Weevil to play his best monster. He had it out there the whole time.");
    await speech("Joey","Come on, nobody sees a Basic Insect and thinks, 'Better save my trap for that guy.'");
    await speech("Yugi","That's why it worked. Rex saw an easy attack. Weevil knew exactly what he'd do next.");
    await speech("Téa","So the next time Joey tells us he's got an easy win, we're all going to worry.");
    await speech("Joey","Next time I'm checking the back row first!");
    await speech("Yugi","Come back to Kame Game with me! Grandpa will want to hear how Weevil won.");
    f.duelFinalsSeen=true;
  }
  // Counter phone above the glass case. The receiver follows the call state.
  function drawPhone(g,x,y,ringing,inCall){
    g.save();
    g.translate(x+120,y+60);
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    const dark="#351d30",red="#bf2639",light="#ff735b";
    rect(-8,-1,17,2,"#31232b88");
    rect(-7,-9,14,10,dark);
    rect(-6,-9,12,8,red);
    rect(-6,-8,12,1,light);
    rect(-4,-6,8,5,dark);
    for(let i=0;i<9;i++)rect(-3+i%3*2,-6+2*Math.floor(i/3),1,1,"#fff1ce");
    if(inCall){
      for(let i=0;i<19;i++)rect(7+Math.round(i/6)+i%2,i-8,2,2,dark);
      g.translate(-1,16);
      g.rotate(Math.PI/2);
    }else if(ringing && Math.floor(performance.now()/115)%2){
      for(const side of [-1,1]){
        rect(side*11,-14,2,5,"#fff5a8");rect(side*14,-16,1,8,"#fff5a8");
      }
      g.translate(0,-2);
    }
    rect(-8,-13,16,4,dark);rect(-7,-12,14,2,red);rect(-6,-12,12,1,light);
    for(const dx of [-9,4]){
      rect(dx,-12,5,6,dark);rect(dx+1,-11,3,4,red);rect(dx+1,-11,3,1,light);
    }
    g.restore();
  }
  // A CRT and front-loading VCR on the back-room desk.
  // Upholstered seats on stepped terraces. The front rail covers the seated
  // spectators' feet, with an aisle on either side of the playing field.
  function drawStands(g,x,y,front=false){
    const box=(u,v,w,h,c)=>{g.fillStyle=c;g.fillRect(x+u,y+v,w,h);};
    for(const [left,count,base] of [[3,9,46],[2,11,29],[1,2,66],[12,2,66],[1,2,84],[12,2,84],[2,2,102],[11,2,102]]){
      const start=left*16;
      if(front){
        box(start,base-2,count*16,3,"#283449");
        box(start,base-2,count*16,1,"#d2e0e7");
        continue;
      }
      box(start,base-16,count*16,17,"#47576b");
      for(let i=0;i<count;i++){
        const u=start+16*i;
        box(u+1,base-15,14,14,"#301e36");
        box(u+2,base-14,12,9,"#97324b");
        box(u+3,base-14,10,2,"#fa8879");
        box(u+3,base-11,10,5,"#ba404f");
        box(u+2,base-5,12,3,"#651f42");
        box(u+3,base-5,10,1,"#ec6b61");
        for(const a of [1,13])box(u+a,base-8,2,5,"#9aaabd");
      }
    }
  }
  let tapeStart=null;
  function drawTV(g,x,y){
    const rect=(dx,dy,w,h,color)=>{g.fillStyle=color;g.fillRect(x+dx,y+dy,w,h);};
    g.save();
    rect(102,19,39,36,"#231f28");
    rect(103,20,37,27,"#5d6067");
    rect(104,21,35,1,"#a2a8aa");
    rect(105,23,29,22,"#161922");
    rect(106,24,27,20,"#374252");
    rect(107,25,25,18,"#293444");
    rect(108,26,17,1,"#546170");
    for(let i=0;i<6;i++)rect(135,25+2*i,4,1,"#30323b");
    rect(136,42,2,1,"#94fb97");
    rect(104,49,35,5,"#484853");
    rect(107,50,21,2,"#0e0e14");
    rect(132,51,5,1,"#7fe7c0");
    if(tapeStart!==null){
      const elapsed=performance.now()-tapeStart;
      const depth=Math.max(0,Math.min(6,Math.floor((elapsed-180)/65)));
      rect(108,51,19,6-depth,"#181821");
      if(depth<4)rect(111,Math.max(51,53-depth),13,Math.min(2,4-depth),"#f3e0ad");
    }
    g.restore();
  }
  async function videotape(f,say) {
    guest("rd_yugi",5,5,"up");
    await Overworld.act([{who:"player",moves:["walk_up","walk_up","walk_left","face_up"]}]);
    await say(["Solomon: Yugi! This parcel came for you while you were at the finals.",
      "Yugi opens the parcel. Inside is a videotape addressed to him in gold ink.",
      "Yugi: Maximillion Pegasus? The creator of Duel Monsters sent me a tape?",
      "Solomon: There's a TV in the back. Come on, let's see what he wants."]);
    const counter="LOCALID_KAME_GAME_GRANDPA";
    await Overworld.act([{who:counter,moves:["walk_up"]}]);
    Overworld.removeObject(counter);
    await Overworld.act([{who:"rd_yugi",moves:["walk_up","walk_up"]},
      {who:"player",moves:["walk_left","walk_up"]}]);
    Overworld.removeObject("rd_yugi");
    await Overworld.act([{who:"player",moves:["walk_up","walk_up","walk_up"]}]);
    await Overworld.teleport({map:"RD_KameTV",x:6,y:9,facing:"up"});
    guest("rd_grandpa",5,7,"up");
    guest("rd_yugi",6,8,"up");
    await Overworld.act([
      {who:"rd_grandpa",moves:["walk_up","face_right"]},
      {who:"rd_yugi",moves:["walk_up","walk_up","walk_up","walk_right","face_up"]},
      {who:"player",moves:["walk_up","walk_up","walk_up","face_up"]}
    ]);
    await say("Yugi: It's just my name on the label. Here goes...");
    tapeStart=performance.now();
    try{
      await Overworld.act([{who:"rd_yugi",moves:["delay_48","walk_down","face_up"]}]);
    }finally{tapeStart=null;}
    await say("The VCR clicks. A face appears through the static.");
    const play=(name,time,text,portrait="pegasus",card)=>speech(name,text,card?[card]:[],{time,portrait});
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
    Overworld.removeObject("rd_grandpa");
    Overworld.addObject("rd_grandpa",{x:5,y:6,facing:"down"},{...actor("rd_grandpa",5,6,"down"),prone:true});
    await play("Solomon","00:00","Yugi! Can you hear me? I'm trapped inside the card!","grandpa");
    await play("Pegasus","00:00","Your grandfather's soul belongs to me now. Come to Duelist Kingdom if you want it back.","pegasus_2");
    await say(["The tape clicks to a stop. Solomon lies motionless beside the TV.",
      "Yugi: Grandpa! Please wake up!",
      "Yugi: {PLAYER}, I lost the duel. Pegasus took Grandpa's soul. I'm going to get it back."]);
    await Overworld.fadeToBlack();
    f.duelSolomonSoulTaken=true;
    await Overworld.teleport({map:"RD_07",x:5,y:5,facing:"up"});
    await say(["Clerk: Yugi took Solomon to the hospital. I'll look after the shop while they're away.",
      "Clerk: He asked you to meet him at Domino Docks. I've marked it on your map."]);
  }
  // The crossing temporarily replaces the pier backdrop, leaving its normal exits intact.
  let rescue=null;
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
  function drawDeck(g,x,y,ready) {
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
    // Cabin, brass portholes, door and the gangway at the stern.
    rect("#20314d",8,31,52,65);
    rect("#f5e1bd",10,34,48,57);
    rect("#aab4ba",10,79,48,12);
    rect("#6b3441",6,28,56,8);
    rect("#ea805c",7,28,54,3);
    for(const u of [13,48]){
      rect("#655448",u,49,8,10);
      rect("#82d2ea",u+1,50,6,7);
      rect("#e1f8eb",u+1,50,5,2);
    }
    rect("#442739",29,49,18,45);
    rect("#94443c",31,51,14,40);
    rect("#c5734f",32,52,12,2);
    rect("#f9cd66",34,58,8,6);
    rect("#ffdc75",41,74,3,3);
    rect("#cbc1ad",28,91,21,4);
    for(let i=0;i<5;i++){
      rect("#4c4151",106,139+i*5,28,5);
      rect("#d8c4ae",108,139+i*5,24,2);
    }
    for(const u of [104,133])rect("#e6ebdb",u,136,3,24);
    if(!ready){
      rect("#34273a",104,137,32,6);
      for(let i=0;i<4;i++)rect("#ffbd55",106+i*8,138,4,4);
    }
    if(rescue)drawRescue(g,x,y);
  }
  async function voyage(say,warp,docks) {
    await warp({map:docks.map,...docks.arrive});
    const party=["rd_yugi","rd_joey","rd_tea","sc_person_49"];
    party.forEach((sprite,i)=>guest(sprite,3+i,5,"down"));
    await say(["Yugi: {PLAYER}! Over here! This is the ship to Duelist Kingdom.",
      "Joey: They won't let me on without a Star Chip. Guess I'll have to cheer you on from here.",
      "Yugi: Here. One of mine. Now we're both entered.",
      "Joey: But if you lose even one duel... All right, Yug. We'll make them count.",
      "Téa: Tristan, see that gangway behind the cargo? We can slip aboard while they're checking the chips.",
      "All aboard! Last call for Duelist Kingdom!"]);
    // Board from the gangway end of the row so nobody walks through a friend.
    for(const [i,who] of party.entries()){
      await Overworld.act([{who,moves:[...Array(i).fill("walk_left"),...Array(3).fill("walk_up")]}]);
      Overworld.removeObject(who);
    }
    await Overworld.act([{who:"player",moves:["walk_up","walk_up","walk_left","walk_up","walk_up","walk_up"]}]);
    await Overworld.teleport({map:"RD_Ship",x:7,y:7,facing:"up"});
    await speech("Joey","Serenity sent me a tape. She's scared she'll forget what I look like before I can pay for the operation.");
    await Overworld.act([{who:"rd_joey",moves:["face_down","delay_24"]},
      {who:"rd_yugi",moves:["face_left"]},{who:"player",moves:["face_left"]}]);
    await speech("Joey","Last time I saw her, she was six. I told her I'd always be there for her. Some big brother, huh?");
    await speech("Téa","Joey, she sent that tape because she knows she can count on you.");
    await speech("Tristan","Remember how you used to carry her picture in your lunch box? Every kid at school knew that smile.");
    await speech("Joey","I still carry it. I just don't want her to know how scared I am.");
    await speech("Yugi","You can tell us, Joey. We'll help you get her that operation.");
    await speech("Tristan","And when you call her, tell her we're all rooting for her.");
    await Overworld.act([{who:"rd_joey",moves:["delay_16","face_right"]}]);
    await speech("Joey","Thanks, guys. I'm gonna win that prize money and bring it home to her.");
    await speech("Yugi","Then I've got something for your deck. Time Wizard. Even when you're down to your last chance, it can turn a duel around.",["Time Wizard"]);
    await speech("Joey","Your Time Wizard? Thanks, Yug. I'll make it count.");
    await say("Joey carefully slips the card into his deck, then puts Serenity's tape back in his pocket.");
    await speech("Tristan","Hey, isn't that Rex Raptor's voice? Sounds like it's coming from the cabin on the left.");
  }

  function shipPeople(ready){
    return [
      ["rd_yugi",6,5,"right","Yugi: I hope Joey gets a chance to play it.","Yugi: Grandpa always said there's more than one way to win."],
      ["rd_joey",5,6,"right","Joey: Think Rex would trade his cabin for a bunk in steerage?","Joey: I'm soaked! Let's get ashore."],
      ["rd_tea",9,6,"left","Téa: Someone's talking behind that door. Go listen.","Téa: Joey, take my jacket. You're shivering!"],
      ["sc_person_49",10,6,"left","Tristan: That's the cabin on the left, by the rail.","Tristan: The gangway's open. Ready?"]
    ].map(([sprite,x,y,dir,before,after],i)=>({...actor(sprite,x,y,dir),id:80+i,script:"Domino_ShipFriend",text:ready?after:before}));
  }

  async function cabin(say){
    await say("Two voices carry through the cabin door.");
    await speech("Rex","A private cabin with a view. That's what you get for making the national finals!");
    await speech("Mai","A shame to waste it on someone who'll be up all night thinking about that bug. Duel me for it?");
    await speech("Rex","You're on! Out on deck. I want witnesses.");
    guest("rd_rex",2,5,"right");
    await Overworld.act([{who:"rd_rex",moves:["walk_right","walk_right","walk_down","walk_down",...Array(4).fill("walk_right"),"face_left"]}]);
    guest("rd_mai",2,5,"right");
    await Overworld.act([{who:"rd_mai",moves:["walk_right","walk_right","walk_down","walk_down","face_right"]},
      ...["rd_yugi","rd_joey","rd_tea","sc_person_49"].map(who=>({who,moves:["face_down"]})),
      {who:"player",moves:["face_right"]}]);
    await speech("Mai","Shuffle my deck, Rex. Then put it down right here.");
    await speech("Mai","My first draw? Harpie Lady.",["Harpie Lady"]);
    await speech("Rex","Lucky guess. Let's see her get past my Two-Headed King Rex!",["Two-Headed King Rex"]);
    await speech("Mai","Next up, Cyber Shield. And now, Rose Whip. Harpie Lady, attack!",["Cyber Shield","Rose Whip"]);
    await speech("Joey","How's she calling every card before she even looks at it?");
    await speech("Yugi","Rex shuffled them himself. Watch what she does just before she draws.");
    await speech("Rex","Zero?! Where am I supposed to sleep?");
    await speech("Mai","I hear there's a lovely sea breeze on deck. Don't forget your pillow.");
    for(const [who,n] of [["rd_rex",6],["rd_mai",10]]){
      await Overworld.act([{who,moves:Array(n).fill("walk_right")}]);
      Overworld.removeObject(who);
    }
    guest("rd_weevil",11,5,"left");
    await say("Domino's lights fade into the distance. A familiar voice cuts through the wind.");
    await Overworld.act([{who:"rd_weevil",moves:["walk_left","walk_left","walk_left"]}]);
    await speech("Weevil","Yugi! I heard you beat Kaiba with Exodia. Can I see all five cards together?");
    await speech("Yugi","Sure. Grandpa spent years collecting these. Here, be careful with them.",exodia);
    await Overworld.act([{who:"rd_weevil",moves:["face_up"]}]);
    await speech("Weevil","Five cards I won't have to worry about in the tournament!",exodia,null,{x:8,y:5});
    await say(["Weevil flings all five pieces of Exodia over the railing. They scatter across the waves!",
      "Joey: Hey! Those are Yugi's cards!"]);
    await Overworld.act([{who:"rd_yugi",moves:["walk_up"]},{who:"rd_joey",moves:["walk_up","walk_up"]}]);
    await overboard(say);
    await say(["Yugi: Grandpa gave me those cards...","Téa: Yugi, look at me. You've still got us.",
      "Yugi: You're right. I'll find another way to beat Pegasus."]);
    await say("The ferry pulls alongside Duelist Kingdom. The crew lowers the gangway at the bottom of the deck.");
  }
  // Compensate for the closer camera, both during the finals and on return visits.
  const finalistScale = 16/32;
  const arenaScale = sprite => sprite==="rd_weevil" || sprite==="rd_rex" ? finalistScale : 18/32;
  const trail={
    weevil:["rd_weevil",10,5,"Weevil","","Yugi beat me, but you don't stand a chance! Ready to duel?","My insects lost?! Fine. Take my Star Chip."],
    phantom:["rd_kaiba",4,5,"Impostor","So you saw through my disguise. I've still got Kaiba's deck!","One Star Chip. Think you can beat me too?","Here's your Star Chip. Take the deck, too."],
    // The Sacred Cards (AY7E), overworld sheet and palette index 20.
    mako:["sc_person_20",10,7,"Mako","","Yugi caught me at low tide. Think you can do it too?","You've earned a share of the catch. Save some for your friends!"],
    mai:["rd_mai",10,5,"Mai","","Joey had Time Wizard. What have you got? Care to duel?","You saw through the perfume trick! Keep that between us."],
    rex:["rd_rex",8,6,"Rex","Wheeler got my Red-Eyes, but I still have a deck full of dinosaurs!","Think you can beat me without his Time Wizard?","Twice in one day? Mai is never gonna let me hear the end of this."],
    panik:["dk_panik",4,4,"Panik","Yugi won his duel. If you want Mai's eight chips, you have to beat me yourself.","Dare to play in the dark?","Here! Take Mai's chips and get that light out of my eyes!"],
    bakura:["sc_yami_bakura",11,5,"Bakura","That ring around my neck? Look closer. See your reflection moving in the cards?","Shall we play a Shadow Game?","Where am I? Last thing I remember, we were all sitting round the fire."],
    bonz:["sc_person_51",4,6,"Bonz","Wheeler got lucky. Keith showed me a few more tricks.","Wanna see what crawls out of the ground?","Keith said my zombies couldn't lose. Where'd he go?"],
    para:["rd_person_023",5,3,"Para","Two brothers stand before the gate. Choose a friend to share your fate!","Can you escape our maze?","The way is clear. You beat us fair!"],
    dox:["rd_person_024",9,3,"Dox","Two against two, the choice is yours. Defeat us both to open the doors!","Can you escape our maze?","Both locks are open. Follow the torchlight to the steps."],
  };
  const afterDuel={
    weevil:"Weevil: You know how long it takes to raise a Great Moth? Now I have to start from a caterpillar again!",
    mai:"Mai: Next time I buy perfume, I'm keeping it away from my cards. Joey's got a better nose than I thought.",
    mako:"Mako: Sit down and have some fish. My father always said a good catch is meant to be shared.",
    phantom:"Eliminator: All three Blue-Eyes, and I still couldn't make that deck listen to me.",
    rex:"Rex: If Wheeler so much as bends a corner of my Red-Eyes, he'll hear from me!",
    bakura:"Bakura: Everyone says I was playing cards. The last thing I remember is sitting down by the fire.",
    panik:"Panik: I spent all that time building a fortress. One crack in the wall and the whole thing came down.",
    bonz:"Bonz: Keith left me here with the zombies. At least they stick around.",
    para:"Para: Two doors, one trail. Our finest trick was bound to fail!",
    dox:"Dox: The maze is done, the way is clear. The castle steps are very near!",
    kaiba:"Kaiba: You made it past me. Now find out how Pegasus reads your cards.",
    keith:"Keith: Give me a break. Since when does Croquet check sleeves?",
    joey:"Joey: You won fair and square. Now go get Grandpa back!",
    pegasus:"Pegasus: For once, I had no idea what card was coming next. I'd forgotten how exciting that could be."
  };
  const castle={
    kaiba:["rd_kaiba",7,4,"Kaiba","Pegasus has Mokuba. I need to know you can stand up to him.","Show me what you've got!","You're ready. Take the stairs to the Duel Hall. I'll look for Mokuba."],
    mai:["rd_mai",7,5,"Mai","The draw put us together. No perfume this time. I promised a friend I'd play it straight.","Ready for the first round?","Joey's in the other bracket. If you meet him, give him a real fight."],
    keith:["dk_keith",7,5,"Keith","That creator of yours made a fool of me once. I came here to settle the score.","Want to try and stop me?","What do you mean, check my sleeves?!"],
    joey:["rd_joey",7,5,"Joey","The prize money could pay for Serenity's eye operation. I can't hold anything back.","One last match for the title, pal?","I gave it everything. You're the champ, and you earned that shot at Pegasus."],
    pegasus:["rd_person_031",7,5,"Pegasus","Your friends are watching. So is my Millennium Eye.","Shall we play for their freedom?","I can't see the next card. How did you hide it from me?"]
  };
  // Keep friends on the island between duels. Their conversations never
  // wager chips or add the cards shown in a story scene to the trunk.
  const friends={
    DK_Woods:["sc_person_49",9,6],
    DK_Labyrinth:["rd_tea",4,7],
    DK_Gate:["rd_yugi",5,8]
  };
  async function conversation(map,run,say,choose,deck){
    const story=run.story||{}, stage=run.stage||0;
    const save=(key,value)=>{(run.story ||= {})[key]=value;return true;};
    if(map==="DK_Woods"){
      if(run.wins.bakura && !run.wins.panik)return say("Tristan: Someone's watching us from the northern clearing. Mai needs our help.");
      if(run.wins.bakura)return say("Tristan: Bakura asked why I was sitting on his Ring. I told him I was keeping it warm.");
      if(story.card)return say("Tristan: Your "+story.card+" just moved. Please tell me you saw it too.");
      await say(["Tristan: Bakura wants us to put our favorite cards on the table. I picked Cyber Commander.",
        "Téa: Magician of Faith for me. Joey, get your elbow off my card!",
        "Joey: Sorry, Téa! I'm going with Flame Swordsman.",
        "Yugi: I'll pick Dark Magician. How about you, {PLAYER}?"]);
      const cards=[...new Set(deck||[])].filter(id=>DuelMonsters.card.isMonster(id)).map(id=>YUGIOH_CARDS.cards[id]?.[0]).filter(Boolean);
      if(!cards.length)return say("Tristan: You'll need a monster in your active deck. Check your Trunk first.");
      const pick=await choose("Which monster would you be?",0,0,cards.map(name=>"{FONT_SMALL}"+name),{shown:5});
      if(!Number.isInteger(pick)||!cards[pick])return;
      await speech("Tristan","Look at the picture. That's your face in there!",[cards[pick]]);
      await say(["The fire burns blue. One of the points on Bakura's Ring swings toward your card.",
        "Bakura: How thoughtful. You've all chosen your own pieces."]);
      return save("card",cards[pick]);
    }
    if(map==="DK_Labyrinth"){
      if(run.wins.para&&run.wins.dox)return say("Téa: Listen. You can hear the waves through both doors. The brothers were bluffing!");
      if(story.door)return say("Téa: Keep what we found between us. Let the brothers think we're still guessing.");
      await say(["Téa: Para says one door leads outside and the other traps us here forever.",
        "Téa: Dox said the same thing. Funny how they both left out which door they came in through."]);
      const pick=await choose("What do you check?",0,0,["Footprints","Torch flames","Later"]);
      if(pick!==0&&pick!==1)return;
      await say(pick===0?["Two sets of muddy footprints lead in from opposite doors.","Téa: And both sets have sand in them. I think we've caught them!"]:
        ["You hold a torch between the doors. A salty draft from each side bends the flame.","Téa: Sea air on both sides? Let's see what they say when we win."]);
      return save("door",pick===0?"sand":"air");
    }
    if(map==="DK_Gate"){
      if(stage)return say("Yugi: Kaiba left his briefcase here. He must have gone straight after Mokuba.");
      if(story.brother)return say("Yugi: If Kaiba asks, tell him his brother never gave up on him.");
      await say(["Yugi: We met a kid down at the dock. He'd stolen another duelist's glove to get back into the tournament.",
        "Yugi: It was Mokuba. He figured if he beat me, he could save his brother's company.",
        "Yugi: He gave the glove back. Then Pegasus's men took him away. Kaiba deserves to know what he did."]);
      return save("brother",true);
    }
    if(map==="DK_Hall"){
      if(stage>=4)return say("Yugi: Grandpa's counting on us. Take the gold arrow to Pegasus Castle.");
      if(stage===3)return say("Yugi: Joey's been practicing that shuffle all night. He still drops a card whenever he sees you.");
      if(story.pass)return say("Yugi: Joey's keeping Mai's entry card in his shoe now. I hope he remembers which one.");
      await say(["Joey: My entry card! I had it when I went to bed. I put it right under my pillow!",
        "Tristan: Keith was coming out of our room this morning. He said he was looking for the ice machine.",
        "Mai: Here, Wheeler. My spare. You can pay me back by making it to the finals.",
        "Joey: Mai, you kept saying friends just get in the way.",
        "Mai: They do. You're standing on my foot."]);
      return save("pass",true);
    }
    if(story.signal)return say("Yugi: Remember our signal. I'll take over the moment he tries to read you. Watch out for Toon World.");
    await say(["Yugi: On that tape, Pegasus knew my next move before I played it. But he never said a word about what you were thinking.",
      "Yugi: Let's take turns planning our moves. How will I know when to take over?"]);
    const pick=await choose("Choose a signal for Yugi.",0,0,["Tap the deck","Touch the glove","Later"]);
    if(pick!==0&&pick!==1)return;
    await say(["You practice once. Yugi turns a card face down without letting you see it.",
      "Yugi: Quick, what's my plan?","You have no idea. Yugi grins."]);
    return save("signal",pick===0?"deck":"glove");
  }

  // Only the opposing duelist is permanent. Stage the same row of spectators
  // for a first visit and for saves made before the beach duel was introduced.
  async function assemble(foe){
    const pos=Overworld.position(), joey=foe==="mai" || foe==="rex";
    if(foe==="bonz"){
      if(pos.x!==3 || pos.y!==8)await Overworld.teleport({map:pos.map,x:3,y:8,facing:"up"});
      guest("rd_joey",1,6,"right");
      guest("rd_yugi",2,7,"up");
      guest("rd_tea",1,7,"up");
      guest("sc_person_49",0,7,"up");
      await Overworld.act([{who:"player",moves:["walk_up"]}]);
      await Overworld.act([{who:trail.bonz[0],moves:["face_left"]}]);
      return;
    }
    if(pos.x===7 && pos.y===8)await Overworld.act([{who:"player",moves:["walk_up"]}]);
    else if(pos.x===8 && pos.y===7)await Overworld.act([{who:"player",moves:["walk_left","face_up"]}]);
    else if(pos.x!==7 || pos.y!==7)await Overworld.teleport({map:pos.map,x:7,y:7,facing:"up"});
    const right=foe==="phantom" || foe==="panik";
    guest(joey?"rd_joey":"rd_yugi",right?10:foe==="rex"?5:4,foe==="panik"?4:5,right?"left":"right");
    guest(joey?"rd_yugi":"rd_joey",6,7,"up");
    guest("rd_tea",5,7,"up");
    guest("sc_person_49",4,7,"up");
    await Overworld.act([{who:trail[foe][0],moves:[right?"face_right":"face_left"]}]);
  }

  async function handoff(foe){
    const advice={
      panik:["Yugi","Save your strongest attacker for Metal Guardian. It has 2150 DEF, and Yami makes it even tougher.",["Metal Guardian","Yami"]],
      bonz:["Joey","Keep an eye on his Graveyard. Destroy Call of the Haunted once it brings a monster back and the monster goes with it!",["Call of the Haunted"]],
      weevil:["Yugi","Watch for Petit Moth. If Weevil equips it with Cocoon of Evolution, destroy the Cocoon before the moth hatches.",["Petit Moth","Cocoon of Evolution"]],
      mai:["Joey","Forget the perfume. Get Harpie Lady off the field fast, or Mai can use Elegant Egotist to bring out the Sisters!",["Harpie Lady","Elegant Egotist"]],
      mako:["Yugi","Save a Spell removal card for Umi. Without it, Mako's Tornado Wall can't protect his Life Points.",["Umi","Tornado Wall"]],
      phantom:["Yugi","Watch out for Lord of D. Take it off the field before he can use The Flute of Summoning Dragon to call out two Blue-Eyes!",["Lord of D.","The Flute of Summoning Dragon"]],
      rex:["Joey","He may have lost Red-Eyes, but his dinosaurs still get a boost from Wasteland. Get rid of it before you attack!",["Wasteland","Two-Headed King Rex"]]
    };
    const [name,line,cards]=advice[foe], who=name==="Joey"?"rd_joey":"rd_yugi";
    const party=[who,who==="rd_joey"?"rd_yugi":"rd_joey","rd_tea","sc_person_49"];
    if(foe==="bonz"){
      await Overworld.act([{who,moves:["walk_right","walk_right","face_down"]}]);
      await speech(name,line,cards);
      await speech(name,"We'll look for a way out. Meet us past the bones!");
      await Overworld.act([{who:"player",moves:["walk_down","face_up"]}]);
      await Overworld.act(party.map((who,i)=>({who,moves:i
        ? ["delay_18",...Array(8+i).fill("walk_right")]
        : ["walk_down",...Array(8).fill("walk_right")]})));
      for(const id of party)Overworld.removeObject(id);
      await Overworld.act([{who:"player",moves:["walk_up","walk_right","face_up"]}]);
      return;
    }
    const {x,y}=Overworld.personPosition(who);
    await Overworld.act([{who,moves:[...Array(6-y).fill("walk_down"),...Array(Math.abs(7-x)).fill(x>7?"walk_left":"walk_right"),"face_down"]}]);
    await speech(name,line,cards);
    await speech(name,foe==="panik"?"We'll take Mai back to camp. Bring her chips there.":foe==="rex"?"We'll meet you at the campfire!":"We'll scout ahead. Catch up when you're done!");
    await Overworld.act([{who:"player",moves:["walk_right","face_left"]}]);
    // Follow the winner down the central aisle, one tile apart.
    await Overworld.act(party.map((who,i)=>({who,moves:i
      ? ["delay_18",...Array(i).fill("walk_right"),...Array(3).fill("walk_down")]
      : Array(4).fill("walk_down")})));
    for(const id of party)Overworld.removeObject(id);
    await Overworld.act([{who:"player",moves:foe==="rex"?["face_up"]:["walk_left","face_up"]}]);
  }

  async function joeyVsRex(run,say){
    const story=run.story ||= {};
    if(story.joeyWon || run.wins.rex)return;
    await assemble("rex");
    guest("rd_mai",11,4,"left");
    await speech("Mai","There he is, Rex. Joey Wheeler. You wanted to meet the guy who beat me.");
    await Overworld.act([{who:"rd_mai",moves:["walk_right","walk_right","walk_right"]}]);
    Overworld.removeObject("rd_mai");
    await speech("Rex","Wheeler, your Warriors can have the grassland. My dinosaurs get the wasteland!",["Two-Headed King Rex"]);
    await speech("Joey","Tristan, remember those two guys we could never get along with? Turns out they make a pretty good team!",["Swamp Battleguard","Lava Battleguard"]);
    await speech("Rex","Let's see how tough they are against my Red-Eyes!",["Red-Eyes Black Dragon"]);
    await say(["Rex slides Red-Eyes across the table. Joey sets down Time Wizard. Neither of them lets go.",
        "Rex: Winner keeps both. Still feeling lucky, Wheeler?"]);
    await Overworld.act([{who:"rd_joey",moves:["walk_right","face_down"]}]);
    await speech("Joey","Yug, what if I lose? That Time Wizard was the first card you ever gave me.");
    await speech("Yugi","Joey, I gave you that card because I trust you. What do you think you should play?");
    await speech("Joey","Baby Dragon. Only he's about a thousand years too young to take on Red-Eyes.");
    await speech("Yugi","Then it's a good thing you've got time on your side!");
    await Overworld.act([{who:"rd_joey",moves:["walk_left","face_right"]}]);
    await speech("Joey","Here goes that thousand-year plan of ours!",["Baby Dragon","Time Wizard"]);
    await say(["The pointer ticks past the skull. It slows, wobbles, and stops on the castle.",
        "Rex: My dinosaurs! They're nothing but bones!"]);
    await speech("Joey","And would ya look who grew up! Thousand Dragon, finish it!",["Thousand Dragon"]);
    await speech("Rex","A deal's a deal. Take care of him, Wheeler.",["Red-Eyes Black Dragon"]);
    await say("Joey: Yug, look at my hands. I can't even get the card in the sleeve.");
    await handoff("rex");
    story.joeyWon=true;
  }
  async function stolenGlove(say){
    const yugi="rd_yugi", mokuba="rd_person_055";
    // Keep the eastern half of the beach clear for Mako and the player,
    // who can approach him from any side when retrying the duel.
    guest(yugi,7,9,"up");
    guest(mokuba,0,5,"right");
    try{
      await Overworld.act([
        {who:"player",moves:["face_left"]},
        {who:yugi,moves:["walk_up","walk_up","walk_up","face_left"]},
        {who:mokuba,moves:["walk_right","walk_right","walk_right","walk_down","walk_right"]}
      ]);
      await speech("Yugi","Stop! That boy at the dock says you took his dueling glove. Without it they'll send him home!");
      await speech("Mokuba","I need it to challenge you! If I beat you, maybe Pegasus will leave my brother's company alone.");
      await speech("Yugi","Mokuba? What did Pegasus tell you?");
      await speech("Mokuba","The Big Five promised him Kaiba Corp if he could beat you. They even sent men after Seto!");
      await speech("Mokuba","Just duel me! I summon Man-Eating Plant!",["Man-Eating Plant"]);
      await speech("Yugi","Winged Dragon, Guardian of the Fortress! Attack!",["Winged Dragon, Guardian of the Fortress #1"]);
      await Overworld.shake(4,{x:1,y:1});
      await speech("Mokuba","My plant's gone! Fine, I'll send Krokodilus after your dragon!",["Krokodilus"]);
      await speech("Yugi","Look at that boy. What would Seto do if someone took your deck?");
      await Overworld.act([{who:mokuba,moves:["face_down","delay_24"]}]);
      await speech("Mokuba","...He'd come get it back. Put your cards away, Yugi. I'll return the glove myself.");
      await speech("Yugi","We'll go together. There's still time to catch him.");
      await Overworld.act([
        {who:yugi,moves:Array(4).fill("walk_down")},
        {who:mokuba,moves:["walk_right","walk_right","walk_right",...Array(4).fill("walk_down")]}
      ]);
    }finally{
      Overworld.removeObject(yugi);
      Overworld.removeObject(mokuba);
    }
    await say(["At the dock, Mokuba returns the glove. Two of Pegasus's guards seize him.",
      "Guard: Meet us at Arena 146 if you want the boy back. Your opponent is already waiting."]);
  }

  async function islandAfter(key,run,say){
    const story=run.story||{};
    if(key==="mako"){
      await say(["Mako: My father tied that knot. We were caught in a storm, and he lashed me to the mast.",
        "Mako: When I woke up, he was gone. So was the lifeboat. That's why I'm saving for a boat of my own.",
        "Mako: I'll find him one day. Now turn those fish before you burn our lunch!"]);
      await stolenGlove(say);
    }
    if(key==="panik"){
      await say(["Mai steps into the firelight. You hand her the eight Star Chips you recovered from Panik.",
        "Mai: You went after him for me? I thought I was out of the tournament.",
        "Téa: Count them, Mai. Every last one is there.",
        "Mai: Thanks, {PLAYER}. I'll see you at the castle."]);
      await say(["Bakura: Yugi, look at the needles on my Ring. They're all pointing at the castle.",
        "Yugi: The Millennium Eye! Your Ring must be sensing the other Items.",
        "A helicopter passes overhead and lands beyond the trees.",
        "Yugi: It's Kaiba! Come on, we can give him his deck back!"]);
      const camp=Overworld.position();
      try{
        await Overworld.teleport({map:"DK_DiskField",x:7,y:7,facing:"up"});
        guest("rd_kaiba",10,5,"left");
        guest("rd_joey",4,5,"right");
        guest("rd_yugi",6,7,"up");
        guest("rd_tea",5,7,"up");
        guest("sc_person_49",4,7,"up");
        await speech("Yugi","Kaiba! We got your cards back. Your Blue-Eyes helped us find out you were alive.");
        await speech("Kaiba","I'm here for Mokuba. I'm going straight to Pegasus.");
        await speech("Joey","Hold it! You can't just barge into that castle. Where are your Star Chips?");
        await speech("Kaiba","You want to stop me, Wheeler? Put this on. With my Duel Disks, we can duel right here.");
        await speech("Joey","Five hundred points left and I finally got the hang of it. Red-Eyes, take down that Horseman!",["Red-Eyes Black Dragon","Rabid Horseman"]);
        await speech("Kaiba","One good throw. Now what do you have left to protect your dragon?",["Blue-Eyes White Dragon"]);
        await Overworld.shake(6,{x:2,y:1});
        await speech("Joey","Red-Eyes! Six hundred points of damage... That's the duel.");
        await speech("Kaiba","Keep the lesson. I'll take the disk. I've got a brother to find.");
        await Overworld.act([{who:"rd_kaiba",moves:["walk_right","walk_right","walk_right","walk_right"]}]);
        Overworld.removeObject("rd_kaiba");
        await speech("Yugi","Joey, you had the courage to challenge Kaiba. You can learn from this.");
        await speech("Joey","Next time I'll have a follow-up. You can count on it.");
      }finally{await Overworld.teleport(camp);}
      await speech("Joey","Hey, I know that guy by the cave. That's Bandit Keith! I saw him in the American championship.");
      await stories.champion();
    }
    if(key==="bakura"){
      if(story.card)await speech("Tristan","That's more like it. Your face is back where it belongs.",[story.card]);
      await say(["Bakura: Did I fall asleep? Why's everyone looking at me like that?",
        "Téa: You asked us to pick our favorite cards. Do you remember anything after that?",
        "Bakura: Just a voice. It sounded like mine, but it was coming from the Ring."]);
      const camp=Overworld.position();
      try{
        await Overworld.teleport({map:"DK_Clearing",x:7,y:8,hidden:true});
        guest("rd_mai",10,4,"left");
        await Overworld.act([{who:"dk_panik",moves:["face_right"]}]);
        await speech("Mai","Harpie Lady, attack! He's wide open!",["Harpie Lady"]);
        await speech("Panik","Look again. My Castle of Dark Illusions has hidden my entire army in the shadows!",["Castle of Dark Illusions"]);
        await speech("Mai","Harpie Lady! Pull back!");
        await speech("Panik","Too late! Reaper of the Cards, finish her!",["Reaper of the Cards"]);
        await Overworld.shake(6,{x:2,y:1});
        await say("Mai's Life Points drop to zero. Panik steps through the flames.");
        await Overworld.act([{who:"dk_panik",moves:Array(5).fill("walk_right")}]);
        await speech("Mai","We only bet one chip! Get your hands off my glove!");
        await say("Panik strips all eight Star Chips from Mai's glove.");
        await speech("Panik","Pegasus hired me to clear this island of duelists. Now, who's down by that fire?");
        await Overworld.act([{who:"dk_panik",moves:["face_down"]}]);
      }finally{
        await Overworld.teleport(camp);
      }
      await say(["Tristan: Keep your voices down. Someone's watching us from the trees to the north.",
        "Joey: That was Mai I heard! Come on, there's a trail just past the fire!"]);
    }
    if(key==="bonz"){
      await tableau("DK_Cave",[["dk_keith",7,7,"up"],["sc_person_51",7,5,"down"],
        ["rd_rare_hunter",5,5,"down"],["rd_person_033",9,5,"down"]],async()=>{
        await speech("Bonz","We did what you said, Keith. Take us to the castle with you!");
        await walk("dk_keith","walk_up");
        await speech("Keith","Hand over the rest of your chips. Between the three of you, I've got my way in.");
        await walk("dk_keith","walk_down","walk_down","walk_down");
        Overworld.removeObject("dk_keith");
        await Overworld.shake(6,{x:2,y:1});
      });
      await say(["A slab of stone grinds across the entrance.",
      "Bonz: Keith! We're still in here!","Bonz: Your friends went through the tunnel past the skeleton. It leads to the labyrinth."]);
    }
    if(key==="para"||key==="dox")await say(["Para: One path is freedom. Choose with care!",
      "Dox: The other ends in deep despair!",
      story.door==="sand"?"Téa: Then how did you both get beach sand on your shoes?":story.door==="air"?"Téa: We felt the sea breeze under both doors!":"Téa: Open both doors together. I'll watch this side.",
      "Both doors swing open onto the same sunlit path.","Joey: All that rhyming for a lousy fork in the road!"]);
  }

  function islandPeople(map,run,cleared=false) {
    const rules=Realms.kingdom, site=rules.sites.find(s=>s.map===map);
    const person=(key,[sprite,x,y],i)=>({...actor(sprite,x,y,"down"),id:100+i,script:"Domino_Island_"+key});

    if(stagedDuel?.map===map)return stagedDuel.cast.map(([sprite,x,y,facing],i)=>({...actor(sprite,x,y,facing),id:120+i}));
    if(map==="RD_40" && !run)return ["rd_joey","rd_yugi","rd_tea","sc_person_49"].map((sprite,i)=>({
      ...actor(sprite,[5,6,8,9][i],6,"up"),id:91+i
    }));
    if(map==="DK_Clearing"){
      if(!run?.wins.bakura || !(run.wins.panik || (!cleared && rules.official(run,"panik"))))return [];
      return [person("panik",trail.panik,0)];
    }
    if(!site || !run || map==="RD_40" || !rules.accessible(run,site))return [];
    const present=k=>run.wins[k] || (!cleared && rules.official(run,k));
    const companion=friends[map]?[person("support",friends[map],10)]:[];
    if(map==="DK_Woods"){
      companion.push(person("tea",["rd_tea",9,5],11),person("campJoey",["rd_joey",5,5],12),
        person("campYugi",["rd_yugi",6,3],13));
      if(run.wins.panik)companion.push(person("campMai",["rd_mai",5,6],14));
    }
    if(site.foes)return site.foes.filter(k=>k!=="panik" && present(k)).map((k,i)=>{
      const rival=person(k,trail[k],i);
      if(["weevil","mai","mako"].includes(k))rival.movement="face_left";
      if(k==="phantom"){
        rival.movement="face_right";
        if(run.phantomDuelSeen || run.wins[k])rival.sprite="rd_rare_hunter";
      }
      if(run.wins[k] && k==="bakura")rival.sprite="sc_bakura";
      return rival;
    }).concat(companion);
    const stage=run.stage||0;
    const current=map==="DK_Gate"?"kaiba":map==="DK_Hall"?rules.bracket[Math.min(3,Math.max(1,stage))]:"pegasus";
    const done=rules.bracket.indexOf(current)<stage;
    const people=[person(done?"after_"+current:"castle",castle[current],0),...companion];
    if(map==="DK_Hall" && stage>=2)people.push(person("after_mai",["rd_mai",10,6],2));
    if(map==="DK_Hall" || map==="DK_Throne")people.push(person("support",["rd_yugi",map==="DK_Throne"?3:4,7],1));
    return people;
  }
  function drawLabyrinth(g,x,y){
    const walls=WORLD_MAPS.DK_Labyrinth.collision;
    g.save();g.translate(x,y);
    for(let i=0;i<150;i++){
      const a=i%15*16,b=Math.floor(i/15)*16;
      g.fillStyle="#111724";g.fillRect(a,b,16,16);
      if(!walls[i]){
        g.fillStyle=["#536073","#4c566a","#485368"][(i*13+(i>>2))%3];g.fillRect(a,b,15,15);
        g.fillStyle="#697588";g.fillRect(a,b,15,1);
        g.fillStyle="#374253";g.fillRect(a,b+14,15,1);
        if(walls[i-15]){g.fillStyle="#11162988";g.fillRect(a,b,16,5);}
        continue;
      }
      for(let k=0;k<2;k++){
        g.fillStyle=k?"#29283e":"#39384e";g.fillRect(a+1,b+k*8,15,7);
        g.fillStyle="#4d4c62";g.fillRect(a+1,b+k*8,15,1);
      }
      g.fillStyle="#78708b";g.fillRect(a,b,16,4);
      g.fillStyle="#a59bb0";g.fillRect(a,b,16,1);
      g.fillStyle="#ae854b";g.fillRect(a,b+5,16,1);
    }
    for(const cx of [88,152]){
      g.fillStyle="#151322";g.fillRect(cx-15,3,30,29);
      for(let k=-12;k<12;k+=4){
        g.fillStyle="#6f4336";g.fillRect(cx+k,7,3,25);
      }
      g.fillStyle="#bc9357";g.fillRect(cx-13,10,26,2);g.fillRect(cx-13,24,26,2);
      g.fillStyle="#ffda88";g.fillRect(cx-1,5,2,27);
      for(const dx of [-18,18]){
        const glow=g.createRadialGradient(cx+dx,20,1,cx+dx,20,23);
        glow.addColorStop(0,"#ff912bbb");glow.addColorStop(1,"#ff712200");
        g.fillStyle=glow;g.fillRect(cx+dx-23,-3,46,46);
        g.fillStyle="#ffac31";g.fillRect(cx+dx-2,15,5,8);
        g.fillStyle="#ffffb4";g.fillRect(cx+dx-1,17,3,5);
      }
    }
    g.restore();
  }
  function drawExit(g,map,x,y){
    if(map!=="RD_40" && !map.startsWith("DK_"))return;
    if(map==="RD_40")drawLanding(g,x,y);
    if(map==="DK_Labyrinth")drawLabyrinth(g,x,y);
    if(map==="DK_Cave"){
      for(let i=0;i<5;i++){
        g.fillStyle="#ffde63";g.fillRect(x+168-i,y+51+i,1+i*2,1);
      }
    }
    if(map==="DK_DiskField"){
      g.save();g.translate(x,y);
      const dusk=g.createLinearGradient(0,0,0,160);
      dusk.addColorStop(0,"#040f38ee");dusk.addColorStop(.64,"#10194799");dusk.addColorStop(1,"#040820df");
      g.fillStyle=dusk;g.fillRect(0,0,240,160);
      g.fillStyle="#fcf4c9";
      for(let i=0;i<30;i++)g.fillRect((47*i)%240,(11*i)%22,1,1);
      g.beginPath();g.arc(178,15,8,0,Math.PI*2);g.fill();
      for(const cx of [94,146]){
        g.fillStyle="#313554";g.fillRect(cx-8,95,17,5);
        g.fillStyle="#bde5fa";g.fillRect(cx-7,94,15,4);
        g.fillStyle="#515788";g.fillRect(cx-4,94,9,3);
        g.fillStyle="#ff5475";g.fillRect(cx-1,94,3,2);
      }
      g.restore();
    }
    if(map==="DK_Clearing"){
      g.save();
      g.translate(x,y);
      g.fillStyle="rgba(10,7,42,.75)";
      g.fillRect(0,0,240,160);
      const t=performance.now()/135;
      for(const cx of [25,56,88,120,152,184,215]){
        for(const cy of (cx===120?[48]:[48,127])){
          const h=13+Math.round(3*Math.sin(t+cx+cy));
          const glow=g.createRadialGradient(cx,cy,1,cx,cy,26);
          glow.addColorStop(0,"rgba(255,109,8,.7)");
          glow.addColorStop(1,"rgba(255,64,0,0)");
          g.fillStyle=glow;g.fillRect(cx-26,cy-26,52,52);
          for(let i=0;i<h;i++){
            const w=Math.round(5*(1-i/h)),dx=Math.round(2*Math.sin(t+i/4+cx));
            g.fillStyle="#ff5115";g.fillRect(cx+dx-w,cy-i,2*w+1,1);
            if(w>1){g.fillStyle=i<5?"#fff69c":"#ffb320";g.fillRect(cx+dx-w+2,cy-i,2*w-3,1);}
          }
        }
      }
      g.restore();
    }
    if(map==="DK_Woods"){
      g.save();
      // A pair of trail lights marks the gap north of the fire.
      for(const cx of [107,149]){
        g.fillStyle="#372021";g.fillRect(x+cx,y+39,4,11);
        g.fillStyle="#ff932a";g.fillRect(x+cx-1,y+35,6,7);
        g.fillStyle="#ffef92";g.fillRect(x+cx,y+36,4,5);
      }
      for(let i=0;i<5;i++){
        g.fillStyle="#ffde63";g.fillRect(x+127-i,y+37+i,1+2*i,1);
      }
      g.translate(x,y);
      const t=performance.now()/130;
      const glow=g.createRadialGradient(120,76,6,120,76,64+3*Math.sin(t));
      glow.addColorStop(0,"rgba(255,161,48,.38)");
      glow.addColorStop(1,"rgba(255,118,24,0)");
      g.fillStyle=glow;g.fillRect(48,8,144,136);
      for(const [cx,base,height,width] of [[-6,76,13,4],[6,76,15,4],[0,77,23,6]]){
        const h=height+Math.round(3*Math.sin(t+cx/2));
        for(let i=0;i<h;i++){
          const w=Math.round(width*(1-i/h));
          const x=120+cx+Math.round(Math.sin(t+i/4)*i/7);
          g.fillStyle=i>h*.65?"#ff5921":"#ff9526";
          g.fillRect(x-w,base-i,2*w+1,1);
          if(w>1){g.fillStyle=i<h*.3?"#ffffb6":"#ffdf44";g.fillRect(x-w+2,base-i,2*w-3,1);}
        }
      }
      g.fillStyle="#ffd76b";
      for(let i=0;i<5;i++)g.fillRect(120+Math.round(9*Math.sin(i*4+t*.24)),62-Math.floor((2*t+i*7)%21),1,2);
      g.restore();
    }
    const exit=WORLD_MAPS[map].triggers[0];
    if(!exit)return; // Private scenes have no travel arrow.
    x+=exit.x*16+8;y+=exit.y*16+7+Math.round(Math.sin(performance.now()/220)*2);
    for(let i=0;i<5;i++){
      g.fillStyle="#27213d";g.fillRect(x-6+i,y+i,13-2*i,3);
      g.fillStyle="#ffde63";g.fillRect(x-5+i,y+i,11-2*i,1);
    }
  }
  const openingDuels={DK_Glade:"weevil",DK_Meadow:"mai",DK_Beach:"mako",DK_Arena146:"phantom",DK_Ridge:"rex",DK_Clearing:"panik",DK_Cave:"bonz"};
  async function islandScene(key,say,run) {
    const foe=openingDuels[key];
    if(foe){
      if(!Realms.kingdom.official(run,foe))return;
      if(foe==="rex")return joeyVsRex(run,say);
      await assemble(foe);
      if(foe==="panik"){
        await speech("Yugi","I saw what you did to Mai. Put those chips down and face me!");
        await speech("Panik","You're inside my ring of fire now. My Castle of Dark Illusions keeps my monsters hidden!",["Castle of Dark Illusions"]);
        await speech("Joey","How's Yugi supposed to fight what he can't see?");
        await speech("Yugi","Swords of Revealing Light! Now I can see what's keeping that castle in the air!",["Swords of Revealing Light"]);
        await speech("Yugi","I launch Gaia the Dragon Champion with Catapult Turtle. Break the castle's flotation ring!",["Catapult Turtle","Gaia the Dragon Champion"]);
        await speech("Panik","Your own swords are still holding it up!");
        await speech("Téa","Look! The swords are fading!");
        await Overworld.shake(7,{x:2,y:2});
        await speech("Tristan","The whole castle just came down on his monsters!");
        await speech("Panik","You beat me, Yugi. But I'm keeping the chips I took from Mai!");
      }else if(foe==="bonz"){
        await speech("Tristan","Joey! We've been looking all over for you!");
        await speech("Joey","Keith's pals dragged me down here. Now this guy wants my Star Chips!");
        await speech("Bonz","Go ahead and destroy my monsters. This graveyard's where they belong!",["Crawling Dragon","Zanki"]);
        await speech("Joey","You asked for it! Flame Swordsman, cut 'em down!",["Flame Swordsman"]);
        await speech("Bonz","Call of the Haunted! Rise, my zombies!",["Call of the Haunted","Dragon Zombie"]);
        await speech("Téa","Every time they come back, Pumpking makes them stronger!",["Pumpking the King of Ghosts"]);
        await speech("Yugi","Joey! Look at their defense points!");
        await speech("Joey","A big fat zero! Shield & Sword swaps their attack and defense. Now let's see 'em take a hit!",["Shield & Sword"]);
        await Overworld.shake(5,{x:2,y:1});
        await speech("Bonz","My zombies! Keith never told me what to do if that happened!");
      }else if(foe==="weevil"){
        await speech("Joey","There's the creep who threw Exodia overboard!");
        await speech("Yugi","You were so afraid of those five cards that you threw them away. I'll beat you without them.");
        await speech("Weevil","See that silk between the trees, Yugi? Every turn you waste gets me closer to Great Moth!",["Petit Moth","Cocoon of Evolution"]);
        await speech("Téa","He's keeping Yugi busy while that cocoon grows!");
        await speech("Tristan","And every time Yugi attacks, there's another insect in the way.");
        await speech("Yugi","I can see the cocoon. What I couldn't see was where you'd hidden the rest of your insects.");
        await speech("Weevil","You broke the cocoon early, but Great Moth can still cover the forest in poison!",["Great Moth"]);
        await speech("Yugi","Then I'll wash it away with Makiu. Look at those soaking wet wings, Weevil!",["Makiu, the Magical Mist"]);
        await speech("Yugi","Summoned Skull, lightning strike!",["Summoned Skull"]);
        await Overworld.shake(5,{x:1,y:1});
        await speech("Weevil","My Great Moth! Fine, Yugi. Take your Star Chip!");
      }else if(foe==="mai"){
        await speech("Joey","Open grassland! My Warriors are gonna love this field.");
        await speech("Mai","See those mountains past the ridge, Wheeler? My Harpies will feel right at home.");
        await speech("Mai","This next card is Harpie Lady. Want to bet a chip on it, Wheeler?");
        await speech("Joey","You haven't even drawn it yet!");
        await speech("Mai","Then you'll be very surprised when I play it.",["Harpie Lady"]);
        await say("A breeze stirs the wildflowers. Joey leans across the field and sniffs.");
        await speech("Joey","Wait a minute. That's the same perfume I smelled the last time you played a Harpie!");
        await speech("Joey","Your trick's up, Mai. Time Wizard, let's see what Baby Dragon grows into!",["Time Wizard","Thousand Dragon"]);
        await speech("Mai","Well played, Wheeler. Take your chip. Next time I'll leave the perfume at home.");
      }else if(foe==="phantom"){
        await speech("Yugi","Kaiba! Where's Mokuba?");
        await speech("Kaiba","Still looking for my brother? You're looking at a ghost, Yugi. I've come back for one last duel!");
        await speech("Joey","A ghost? Then how come he's got Kaiba's deck?");
        await speech("Yugi","I'll duel you. And when I win, you're going to tell me what happened to Kaiba!");
        await speech("Kaiba","You remember my Blue-Eyes White Dragon! Attack!",["Blue-Eyes White Dragon"]);
        await Overworld.shake(5,{x:1,y:1});
        await speech("Téa","Wait! The dragon's breaking apart!");
        await say(["In a hidden control room, Seto Kaiba watches the duel through the satellite feed.",
          "Kaiba: They're using my deck against Yugi. Let's see what happens when that dragon's attack points hit zero."]);
        await speech("Tristan","Look at the terminal! Someone's shutting down the hologram from Kaiba Corp!");
        await speech("Yugi","Kaiba's alive! And now I can bring back the very dragon you sent to the Graveyard!",["Monster Reborn","Blue-Eyes White Dragon"]);
        await speech("Yugi","Blue-Eyes, attack your master's impostor!");
        await Overworld.shake(6,{x:2,y:1});
        await say("The last of his Life Points vanish. The man on the other platform pulls off his mask.");
        Overworld.removeObject("rd_kaiba");
        guest("rd_rare_hunter",4,5,"right");
        await speech("Impostor","Pegasus sent me to eliminate you, Yugi. How did Kaiba get into the system?");
      }else{
        await say(["Joey: Smell that? Somebody's cooking fish!", "Mako: Aye. And somebody's eating my lunch!"]);
        await speech("Yugi","I'm sorry. Let us make it up to you.");
        await speech("Mako","Then give me a duel! With Umi on my field, you'll have to find my monsters before you can fight them.",["Umi","Kairyu-Shin"]);
        await speech("Téa","The water's rising! Yugi's running out of land!");
        await speech("Yugi","I equip my Giant Soldier of Stone with Mystical Moon!",["Giant Soldier of Stone","Mystical Moon"]);
        await speech("Tristan","A moon? That's what's pulling the tide in!");
        await speech("Yugi","Exactly. Giant Soldier of Stone, strike the moon!");
        await Overworld.shake(6,{x:2,y:1});
        await speech("Joey","The water's draining away! Look at all those fish stuck on the rocks!");
        await speech("Yugi","Curse of Dragon, finish this with Burning Land!",["Curse of Dragon","Burning Land"]);
        await speech("Mako","You turned the tide against me, Yugi. The duel and the chip are yours.");
      }
      await handoff(foe);
      return;
    }
    if(key==="DK_Hall" && run.stage===1){
      await say("Croquet: Before the first round, Mr. Pegasus has a challenge to settle. Gather around the dueling platform.");
      await cutaway("creator");
      await storyOnce(run,"night");
      await speech("Yugi","Kaiba gave us a clue. If we can destroy Toon World, Pegasus could lose his whole field.",["Toon World"]);
    }
    const lines={
      DK_Labyrinth:["Téa: Two doors, and a maze between us and the exit.","Para: A partner you must choose to play!","Dox: Defeat us both to find your way!"],
      DK_Woods:["A campfire flickers between the trees. A whistle cuts through the dark.","Tristan: Bakura has a game set up by the fire. Come help me pick a card."],
      DK_Gate:["Yugi: There's the castle. Kaiba's been waiting on the steps since we got here.","Téa: He says his little brother went missing inside."],
      DK_Hall:["Croquet: Watch the finalists first. Then you will face them in our challenger's bracket. Win all three matches to challenge Mr. Pegasus.","Joey: Ten chips! I counted 'em three times. See you in the finals!"],
      DK_Throne:["Yugi: I found Kaiba's deck on the stairs. There were two new cards on top.","The faces of Kaiba and Mokuba stare out from the cards.","Yugi: He took their souls too. Let me help you, {PLAYER}."]
    };
    const guests={

      DK_Gate:[["rd_tea",10,8,"left"]],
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
      if(key==="DK_Gate")await say("Yugi: Before you face Kaiba, come talk to me. There's something you should know about Mokuba.");
      if(key==="DK_Hall")await say("Yugi: {PLAYER}, over here. Joey's turned his room upside down looking for something.");
      if(key==="DK_Throne")await say("Yugi: I think I've figured out a way around the Millennium Eye. Come here so I can whisper it.");
    }finally{
      for(const [who] of cast)Overworld.removeObject(who);
    }
  }
  async function triumph(say,story) {
    if(story?.signal)await say(story.signal==="deck"?"You tap your deck twice. This time, Yugi taps back.":"You touch your glove. Across the room, Yugi mirrors the gesture.");
    await speech("Pegasus","One moment I could read your thoughts. The next, I saw a different hand entirely!");
    await stories.pegasus();
    guest("rd_joey",11,8,"left");
    guest("rd_tea",4,8,"right");
    guest("sc_person_49",5,9,"up");
    guest("rd_kaiba",10,7,"down");
    await Overworld.act([{who:"rd_joey",moves:["walk_left","walk_left","face_left"]},
      {who:"rd_kaiba",moves:["walk_right","face_right"]}]);
    await say(["Yugi: Every time you looked, one of us was thinking about the cards the other would play.",
      "Téa holds out her hand. One by one, everyone puts a hand beside hers.",
      "Joey: The ink washed off back on the boat.","Yugi: I can still see it. Even the crooked part.",
      "The portraits on the three cards fade. A boy calls out from the corridor.",
      "Mokuba: Seto! Wake up!","Kaiba: I'm here, Mokuba. Let's go home.",
      "The phone rings. Yugi holds it so close you can hear the voice on the other end.",
      "Solomon: Yugi? The nurse says I've been asleep for days. Did I miss the tournament?",
      "Yugi: Grandpa! We've got quite a story for you.",
      "You hand Joey the tournament prize check.","Joey: For Serenity? I don't know what to say. Wait till I call her!",
      "As the others head for the ferry, a door closes in the east wing."]);
    await cutaway("eye");
    await say(["Yugi finds Pegasus slumped beside a portrait. Téa picks up the open diary on his desk.",
      "Téa: The woman in the portrait was Cecelia. After she died, Pegasus went to Egypt hoping to see her again.",
      "Téa: A man named Shadi gave him the Millennium Eye. For one moment, he saw her.",
      "Joey: So that's why he wanted Kaiba Corp. He wanted to bring her back with the holograms."]);
    await tableau("DK_Study",[["rd_yugi",4,5,"right"],["rd_person_032",10,5,"left"]],async()=>{
      await exchange([
        ["Yugi","His Eye is gone! Who are you?"],
        ["Shadi","I am Shadi. My Millennium Key opens the rooms of the mind. One of the other bearers has stolen the Eye."],
        ["Yugi","There are two doors in here. That second room belongs to my other self."],
        ["Shadi","A maze of staircases and traps... and a stone tablet. The magician on it is coming to life!", "Dark Magician"],
        ["Yugi","Dark Magician, wait! He's looking for the thief."],
        ["Shadi","The magician obeyed you. I was wrong about you, Yugi. Guard both your souls."]
      ]);
      await walk("rd_person_032","walk_right","walk_right","walk_right");
      Overworld.removeObject("rd_person_032");
    });
    await say(["On the ferry, Bakura wakes up with no memory of leaving the group.",
      "Duelist Kingdom complete! Solomon is back at Kame Game."]);
  }
  let broadcastFace=null, preview;
  function drawLanding(g,x,y){
    g.save();
    g.translate(x,y);
    const rect=(u,v,w,h,c)=>{g.fillStyle=c;g.fillRect(u,v,w,h);};
    // Granite apron and the two floodlit supports along the original railings.
    for(let row=0;row<5;row++){
      const v=75+row*8;
      rect(16,v,208,8,"#a59d97");
      for(let u=16-(row%2)*12;u<224;u+=24){
        const start=Math.max(16,u),w=Math.min(224,u+23)-start;
        rect(start,v,w,7,row%2?"#c8c1bb":"#cec7c0");
        rect(start,v,w,1,"#e0dad0");
      }
    }
    rect(32,0,176,88,"#212738");
    for(const u of [32,194]){
      rect(u,0,14,90,"#505c6c");
      rect(u+2,0,3,90,"#c6cfc9");
      for(let v=4;v<89;v+=12){
        rect(u+6,v,6,3,"#f6d47c");rect(u+6,v,5,1,"#fffad6");
      }
    }
    rect(46,3,148,81,"#ac8041");
    rect(48,5,144,77,"#18182f");
    for(let i=0;i<12;i++)rect(51+i*3,8+i,138-i*6,71-i*2,"rgb("+(31+3*i)+",31,"+(65+4*i)+")");
    for(const u of [68,172]){
      for(let i=0;i<=11;i++){
        rect(u-11+i,36+2*i,23-2*i,2,i<2?"#ffdb83":"#c38e40");
        if(i>=2 && i<=8)rect(u-8+i,36+2*i,17-2*i,2,"#40234a");
      }
      for(let i=-3;i<=3;i++)rect(u-5+Math.abs(i),44+i,11-2*Math.abs(i),1,"#ffe49a");
      rect(u-1,42,3,5,"#271731");rect(u,42,1,1,"#fffde2");
    }
    if(broadcastFace?.naturalWidth)g.drawImage(broadcastFace,88,11,64,64);
    else{
      g.fillStyle="#ffdf92";g.textAlign="center";g.font="bold 10px sans-serif";
      g.fillText("DUELIST",120,42);g.fillText("KINGDOM",120,54);
    }
    g.restore();
  }
  function labyrinthPreview(){
    const c=document.createElement("canvas");c.width=240;c.height=160;
    drawLabyrinth(c.getContext("2d"),0,0);
    return c.toDataURL();
  }
  function landingPreview(){
    if(!preview){
      const c=document.createElement("canvas");c.width=240;c.height=160;
      const g=c.getContext("2d");g.fillStyle="#aca59c";g.fillRect(0,0,240,160);
      drawLanding(g,0,15);preview=c.toDataURL();
    }
    return preview;
  }
  async function opening(say) {
    const {start,goal}=Realms.kingdom;
    const broadcast=async(portrait,text)=>{
      const face=new Image();
      face.src="assets/yugioh/portraits-reshef/"+portrait+".png";
      await face.decode();
      broadcastFace=face;
      await speech("Pegasus",text);
    };
    const pos=Overworld.position();
    if(pos.map!=="RD_40" || pos.x!==7 || pos.y!==6)
      await Overworld.teleport({map:"RD_40",x:7,y:6,facing:"up"});
    await say(["Yugi: We've made it to Duelist Kingdom, {PLAYER}. Hang on, Grandpa!",
      "Joey: Hey, look up there! We're on the air!"]);
    try{
      await broadcast("pegasus_2","Welcome, duelists! See that castle on the hill? I'll be waiting inside.");
      await broadcast("pegasus","You'll each start with "+start+" Star Chips. Take a good look at the empty spaces on your glove.");
      await broadcast("pegasus_4","Every victory earns you a Star Chip. Once you have "+goal+", come and see me at the castle!");
    }finally{broadcastFace=null;}
    await say(["You received a dueling glove and "+start+" Star Chips!",
      "Téa: Yugi, over there! Isn't that Weevil?",
      "Tristan: He's heading into the woods. Come on!",
      "Joey: Take the gold arrow to the island map. We'll meet you in Moth Glade!"]);
    await Overworld.act([{who:"player",moves:["walk_down","walk_down"]}]);
  }
  return {speech,cutaway,storyOnce,drawTheft,castleBracket,openingDuels,conversation,islandAfter,afterDuel,kaiba,tower,invitation,finals,videotape,voyage,cabin,shipPeople,drawStands,drawDeck,drawPhone,drawTV,trail,castle,islandPeople,drawExit,islandScene,triumph,opening,landingPreview,labyrinthPreview};
})();
