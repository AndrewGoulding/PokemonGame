// The circuit is modal. All deck edits use the run's inventory exclusively.
window.DuelCircuit=(()=>{
  "use strict";
  const R=DuelRun;
  const info={
    duel:["Duel","#79dcff",r=>R.cardCount(r)+" cards and DP. "+R.boosterChance(r)+"% chance of a booster."],
    elite:["Elite","#ff9773","A tougher duel for a relic and a booster."],
    event:["Signal","#cfadff","Investigate an unexpected transmission."],
    cache:["Cache","#ffd278","Open a free nine-card booster."],
    rest:["Rest","#6df8ba",r=>r.relics.includes("Coolant cell")?"Restore 4,000 LP.":"Restore 2,500 LP."],
    market:["Market","#f7be70","Spend run DP on packs, repairs or relics."],
    boss:["Boss","#ff6584","Win to clear this sector."]
  };
  function terminal(g,x,y){
    const rect=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(x+80+a,y+80+b,w,h);};
    g.save();
    rect(0,12,16,4,"#342f4b");rect(2,4,12,11,"#142745");rect(3,5,10,8,"#566c90");
    rect(0,-8,16,13,"#111c39");rect(1,-7,14,11,"#9cb7d5");rect(2,-6,12,9,"#004e78");
    rect(3,-5,10,1,"#5cfcff");rect(7,-3,3,5,"#64faff");rect(5,-1,7,1,"#64faff");
    rect(1,5,14,4,"#1b2848");rect(2,5,12,2,"#8faac7");rect(4,6,6,1,"#294668");rect(11,6,2,1,"#55ffff");
    rect(5,11,6,1,"#152440");g.restore();
  }
  function draw(canvas,r,selected){
    const c=canvas.getContext("2d"),white="#f1f7ff",mint="#67f7dc",muted="#97afc9";
    const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    function text(str,x,y,size,color=white,align="left",max=460){
      c.font="bold "+size+"px sans-serif";c.textAlign=align;c.fillStyle=color;c.fillText(str,x,y,max);
    }
    function line(points,color,width=2,fill=false){
      c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
      if(fill){c.closePath();c.fillStyle=color;c.fill();}
      else {c.lineWidth=width;c.strokeStyle=color;c.stroke();}
    }
    const pos=n=>[36+68*n.col, r.map[n.col].length===1?168:96+72*n.lane];
    const active=R.routes(r);
    c.save();c.setTransform(canvas.width/480,0,0,canvas.height/384,0,0);
    c.lineJoin="round";c.lineCap="round";
    const bg=c.createLinearGradient(0,0,480,384);
    bg.addColorStop(0,"#102d48");bg.addColorStop(1,"#0b0b24");box(0,0,480,384,bg);
    for(let i=8;i<480;i+=12)for(let j=70;j<276;j+=12)box(i,j,1,1,"#34506b");
    box(0,0,480,60,"#091528");box(0,58,480,2,"#285677");
    text("KC   /   DUEL CIRCUIT   "+(r.stage+1)+" OF 3",15,19,12,mint);
    text(R.titles[r.stage],14,45,21);
    text(r.lp+" LP",306,24,17,mint,"right");text(r.dp+" DP",462,24,17,"#ffda81","right");
    box(211,34,95,6,"#293955");box(211,34,95*r.lp/R.maxLP(r),6,r.lp<=2000?"#ff6687":mint);
    text(r.relics.length+" relics   /   "+r.wins+(r.wins===1?" win":" wins"),462,45,13,muted,"right");
    for(const row of r.map)for(const n of row)for(const j of n.next){
      const m=r.map[n.col+1][j], [x,y]=pos(n),[xx,yy]=pos(m);
      const on=r.path[n.col]===n.lane;
      const done=on&&r.path[m.col]===j,lit=on&&active.includes(m);
      line([[x,y],[x+19,y],[xx-19,yy],[xx,yy]],done?mint:lit?"#b4ecff":"#365272",done||lit?3:1.5);
    }
    for(const row of r.map)for(const n of row){
      const [x,y]=pos(n),[name,color]=info[n.kind];
      const done=r.path[n.col]===n.lane,chosen=n===selected,live=active.includes(n);
      c.save();c.translate(x,y);
      if(n.col<r.path.length&&!done)c.globalAlpha=.32;
      const hex=(radius,paint)=>line(Array.from({length:6},(_,i)=>[Math.sin(i*Math.PI/3)*radius,Math.cos(i*Math.PI/3)*radius]),paint,0,true);
      if(chosen){c.shadowColor=color;c.shadowBlur=13;hex(25,white);c.shadowBlur=0;}
      hex(21,done?mint:live?color:"#45617c");hex(18,chosen?"#233b59":"#101d35");
      const stroke=pts=>line(pts,done?mint:color,2.5);
      if(done)stroke([[-8,0],[-2,6],[9,-6]]);
      else if(n.kind==="rest"){box(-3,-9,6,18,color);box(-9,-3,18,6,color);}
      else if(n.kind==="boss"){stroke([[-10,-5],[-5,0],[0,-9],[5,0],[10,-5],[7,6],[-7,6],[-10,-5]]);stroke([[-5,9],[5,9]]);}
      else if(n.kind==="cache"){stroke([[-6,-9],[6,-9],[6,9],[-6,9],[-6,-9]]);stroke([[-5,-5],[5,-5]]);stroke([[-5,5],[5,5]]);}
      else if(n.kind==="event"||n.kind==="market")text(n.kind==="event"?"?":"DP",0,6,n.kind==="event"?20:13,color,"center");
      else {stroke([[-8,8],[8,-8]]);stroke([[8,8],[-8,-8]]);stroke([[-9,2],[-2,9]]);stroke([[9,2],[2,9]]);if(n.kind==="elite")stroke([[-3,-9],[3,-9]]);}
      text(name,0,37,12,chosen?white:done?mint:color,"center");
      c.restore();
    }
    box(0,286,480,98,"#091528");
    const [name,color,hint]=info[selected.kind],boss=YUGIOH_DUELISTS[r.map.at(-1)[0].boss];
    text(name,16,311,18,color);text("Boss  /  "+boss.name,464,311,15,"#ff91a8","right",330);
    text(typeof hint==="function"?hint(r):hint,16,334,15);
    text("↑ ↓ Route    A Enter    B Menu    START Deck    SELECT Relics",16,368,14,muted);
    c.restore();
  }
  async function inventory(canvas,keys,records=false){
    const colors={Common:"#acd5ec",Rare:"#60edc8",Epic:"#d2a2ff",Legendary:"#ffce68"};
    const list=keys.slice().sort((a,b)=>a.localeCompare(b));
    const pages=Math.max(1,Math.ceil(list.length/5));
    let page=0;
    const c=canvas.getContext("2d");
    function paint(){
      c.save();c.setTransform(canvas.width/480,0,0,canvas.height/384,0,0);
      function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
      function label(str,x,y,size,color,right=false,width=440){
        c.font="bold "+size+"px sans-serif";c.fillStyle=color;
        c.textAlign=right?"right":"left";c.fillText(str,x,y,width);
      }
      box(0,0,480,384,"#091528");
      box(0,0,480,48,"#102d48");
      label(records?"Relic records":"Relic inventory",16,31,21,"#f1f7ff");
      label(list.length+(records?" discovered":" active"),464,30,15,"#67f7dc",true);
      if(!list.length){
        label("No relics yet",20,177,20,"#f1f7ff");
        label("Defeat an elite, visit a market or follow a signal.",20,205,15,"#acd5ec");
      }
      list.slice(page*5,page*5+5).forEach((key,i)=>{
        const y=56+i*58,tier=R.rarity[key],color=colors[tier];
        box(12,y,456,54,"#142844");box(12,y,4,54,color);
        label(key,26,y+21,16,"#f1f7ff",false,310);
        label(tier,456,y+21,13,color,true);
        label(R.relics[key],26,y+43,14,"#c7dbed",false,430);
      });
      if(pages>1)label("←  →   Page "+(page+1)+" / "+pages,16,369,15,"#acd5ec");
      label("B   Back",464,369,15,"#67f7dc",true);
      c.restore();
    }
    canvas.classList.remove("hidden");
    try{
      paint();
      await GbaMenus.keys(k=>{
        if(k==="b"||k==="select")return true;
        if(["up","down","left","right"].includes(k)){
          page=(page+(k==="up"||k==="left"?-1:1)+pages)%pages;
          paint();
        }
      });
    }finally{canvas.classList.add("hidden");}
  }
  async function route(canvas,r){
    const choices=R.routes(r);
    let i=0;
    canvas.classList.remove("hidden");
    try{
      draw(canvas,r,choices[i]);
      return await GbaMenus.keys(k=>{
        if(k==="b"||k==="start"||k==="select")return k;
        if(k==="a")return choices[i];
        if(["up","down","left","right"].includes(k)){
          i=(i+(k==="up"||k==="left"?-1:1)+choices.length)%choices.length;
          draw(canvas,r,choices[i]);
        }
      });
    }finally{canvas.classList.add("hidden");}
  }
  async function open(player,{say,menu,confirm,persist,clear,canvas}){
    const f=player.flags;
    R.refreshRelics(f);
    let r=f.duelRun;
    while(!r){
      const index=await menu("Duel Computer • Start a circuit?",["Yugi Evolution","Kaiba","Rules","Records","Exit"]);
      if(index===2){
        await say(["Clear three sectors. Choose a route and defeat each boss. Lose one duel and the run ends.",
          "Start with a loaner deck, 8,000 LP and 0 DP. Your regular Trunk is offline. LP carries between duels.",
          "Relic odds are 55% Common, 30% Rare, 12% Epic and 3% Legendary. Elites drop Rare or better. Bosses drop Epic or better.",
          "Clear all three sectors to keep all 50 cards from your original starter deck.",
          "Keep every card you find and your unspent DP, even after a loss. Relic powers last for one run.",
          "Use B on the map to pause. Save normally outside and return here to resume."]);
        continue;
      }
      if(index===3){
        const {clears=0,relics=[]}=f.circuitRecord||{};
        await say("Circuit victories: "+clears+"\nRelics found: "+relics.length+"/"+Object.keys(R.relics).length);
        if(relics.length){clear();await inventory(canvas,relics,true);}
        continue;
      }
      if(index!==0&&index!==1)return;
      if(!await confirm("Borrow Starter Deck: "+(index?"Kaiba":"Yugi Evolution")+"? Start with 8,000 LP and 0 DP. A loss ends the run."))return;
      r=f.duelRun=R.start(index?"kaiba":"yugi");
      await persist();
    }
    async function edit(){
      clear();
      await TrunkScreen.open({cards:YUGIOH_CARDS,trunk:r.trunk,deck:r.deck,title:"Run cards"});
      await persist();
    }
    async function show(drops){
      for(let drop of drops){
        while(drop){
          if(drop.messages.length)await say(drop.messages);
          if(!drop.choice)break;
          const {choice,options}=drop;
          const title={card:"Collector's Binder • Pick a card.",pack:"Pack Scanner • Pick a set.",event:"Signal Amplifier • Pick a reward."}[choice];
          const labels=options.map(o=>choice==="card"?YUGIOH_CARDS.cards[o][0]:choice==="pack"?YUGIOH_SETS[o].name:o[3]);
          const index=await menu(title,labels,{ignoreB:true});
          drop=R.choose(r,drop,index);
          await persist();
        }
        const cards=drop.cards;
        if(cards.length){
          clear();
          try{await CardShop.results({title:"Circuit rewards",cards:cards.map(no=>({no,count:1}))});}
          finally{CardShop.close();}
        }
      }
    }
    while(!r.end){
      if(r.market){
        const costs=[650,400,1000].map(n=>R.price(r,n));
        const choice=await menu("Market • "+r.dp+" DP • "+r.lp+" LP",["Pack "+costs[0],"Heal 1500 LP "+costs[1],"Relic "+costs[2],"Leave"]);
        if(choice<0||choice===3){delete r.market;continue;}
        const drop=R.buy(r,["pack","hp","relic"][choice]);
        if(!drop){await say(r.dp<costs[choice]?"You need more circuit DP.":choice===1?"Your LP is full.":"You have every relic.");continue;}
        await persist();await show([drop]);continue;
      }
      if(r.encounter){
        const {foe}=r.encounter;
        const choice=await menu(foe.name+" • "+foe.lp+" LP\nYou • "+R.entryLP(r)+" LP",["Duel","Edit deck","Pause","End run"]);
        if(choice===1){await edit();continue;}
        if(choice===3){
          if(await confirm("End this run and collect your rewards?"))r.end="retired";
          continue;
        }
        if(choice!==0)return persist();
        if(DuelClub.mainCount(r.deck.main)<40){await say("Build a main deck of at least 40 cards.");await edit();continue;}
        clear();
        let result;
        try{
          result=await DuelScreen.open({cards:YUGIOH_CARDS,deck:r.deck.main.slice(),you:player.name,
            foe:{name:foe.name,deck:foe.deck.slice()},startLP:[R.entryLP(r),foe.lp],circuitRelics:r.relics});
        }finally{DuelScreen.close();}
        const stage=r.stage,drops=R.settle(r,result);
        await persist();
        if(r.encounter)await say("Draw! Replay this encounter.");
        await show(drops);
        if(stage!==r.stage)await say("Sector clear! Next stop is "+R.titles[r.stage]+".");
        continue;
      }
      clear();
      const node=await route(canvas,r);
      if(node==="select"){await inventory(canvas,r.relics);continue;}
      if(node==="start"){await edit();continue;}
      if(node==="b"){
        const action=await menu("Duel Circuit • "+r.lp+" LP",["Continue","Edit deck","Inventory","Pause","End run"]);
        if(action===1)await edit();
        if(action===2){clear();await inventory(canvas,r.relics);}
        if(action===3)return persist();
        if(action===4&&await confirm("End this run and collect your rewards?"))r.end="retired";
        continue;
      }
      const drops=R.visit(r,node);
      await persist();await show(drops);
    }
    const prize=R.bank(player,r);
    await persist();
    await say([r.end==="won"?"All three sectors cleared! Circuit victories: "+f.circuitRecord.clears:
      r.end==="lost"?"Defeat. The circuit has ended.":"You retired from the circuit.",
      ...(r.end==="won"?["You earned all 50 cards from Starter Deck: "+(r.starter==="kaiba"?"Kaiba":"Yugi Evolution")+"!"]:[]),
      "You kept "+prize.count+" cards and "+prize.dp+" DP. Your regular Trunk is online again."]);
  }
  return {open,terminal};
})();
