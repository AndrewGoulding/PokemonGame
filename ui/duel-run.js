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
    market:["Market","#f7be70","Buy cards, packs, relics or repairs."],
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
  function panel(canvas,repaint){
    const c=canvas.getContext("2d"),images={},white="#f1f7ff",mint="#67f7dc",gold="#ffda81",blue="#accbe0";
    const image=url=>{
      if(!images[url]){
        const img=images[url]=new Image();
        img.onload=repaint;
        img.src=url;
      }
      return images[url];
    };
    const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    function text(str,x,y,size,color=white,max=450,right=false){
      c.font="bold "+size+"px sans-serif";c.textAlign=right?"right":"left";c.fillStyle=color;c.fillText(str,x,y,max);
    }
    function lines(str,width){
      const out=[];
      c.font="bold 15px sans-serif";
      for(const word of str.split(/\s+/)){
        const next=out.length?out.at(-1)+" "+word:word;
        if(!out.length||c.measureText(next).width>width)out.push(word);
        else out[out.length-1]=next;
      }
      return out;
    }
    return {c,box,text,lines,image,white,mint,gold,blue};
  }
  function cardInfo(no){
    const data=YUGIOH_CARDS;
    const [name,description,kind,type,attribute,level,atk,def,icon]=data.cards[no];
    const monster=DuelMonsters.card.isMonster(no);
    const info=monster?[data.attributes[attribute],data.types[type],kind.toUpperCase(),"Lv. "+level]:
      [data.icons[icon]||"Normal",kind.toUpperCase()];
    return {name,description,monster,info:info.filter(Boolean).join(" • "),atk,def,
      rarity:KameGame.RARITY_NAME[KameGame.rarityOf(no)]};
  }
  function thumbnail(view,no,name,x,y,w,h,size,on){
    const {c,box,text,image,white,mint,blue}=view;
    box(x,y,w,h,on?mint:"#203957");
    box(x+2,y+2,w-4,h-4,on?"#194563":"#11263f");
    YUGIOH_CARDS.drawArt(c,image,no,x+(w-size)/2,y+(h-size-17)/2,size,size);
    c.font="bold 13px sans-serif";
    let short=name;
    if(c.measureText(short).width>w-8){
      while(short && c.measureText(short+"…").width>w-8)short=short.slice(0,-1);
      short+="…";
    }
    text(short,x+4,y+h-6,13,on?white:blue,w-8);
  }
  async function starterGrid(canvas,r,tally,main){
    const draft=r.draft,pack=draft.pack,allowed=new Set(R.starterChoices(r));
    let cursor=draft.cursor??pack.findIndex(no=>allowed.has(no)),reading=false,offset=0,limit=0,visible=true;
    const view=panel(canvas,()=>{if(visible)paint();});
    const {c,box,text,lines,white,mint,gold,blue}=view;
    function paint(){
      c.save();c.setTransform(canvas.width/480,0,0,canvas.height/384,0,0);
      c.imageSmoothingEnabled=false;
      box(0,0,480,384,"#091528");
      text(YUGIOH_SETS[draft.key].name,10,26,17,white,213);
      text("M "+tally.monsters,236,26,15,gold);
      text("S "+tally.spells,282,26,15,mint);
      text("T "+tally.traps,326,26,15,"#ff9ed9");
      text("Main "+main+"/40",470,26,15,white,96,true);
      for(const [i,no] of pack.entries()){
        const x=8+i%3*93,y=39+Math.floor(i/3)*103;
        thumbnail(view,no,YUGIOH_CARDS.cards[no][0],x,y,89,99,74,cursor===i);
        if(!allowed.has(no)){
          box(x+3,y+3,83,75,"rgba(6,12,30,.7)");
          text("LIMIT",x+23,y+45,15,"#ff9ed9");
        }
      }
      const no=pack[cursor],card=cardInfo(no);
      box(290,39,182,305,"#142844");
      const title=lines(card.name,164);
      title.slice(0,2).forEach((line,i)=>text(i?title.slice(1).join(" "):line,299,62+i*18,15,white,164));
      text(card.rarity,299,103,14,gold,106);
      text("×"+(r.trunk[no]||0)+" / 3",463,103,14,mint,54,true);
      const info=lines(card.info,164);
      info.forEach((line,i)=>text(line,299,125+i*17,14,blue,164));
      let top=125+info.length*17;
      if(card.monster){text("ATK "+card.atk+"   DEF "+card.def,299,top+3,14,gold,164);top+=21;}
      box(299,top-6,164,1,reading?mint:"#38506d");
      const desc=lines(card.description,164),rows=Math.floor((323-top)/18);
      limit=Math.max(0,desc.length-rows);
      desc.slice(offset,offset+rows).forEach((line,i)=>text(line,299,top+12+i*18,15,white,164));
      if(limit)text(reading?"↑ ↓ Scroll":"START  Read more",299,332,13,mint);
      box(0,350,480,34,"#142844");
      text(reading?"↑ ↓ Scroll     B Back to pack":"D-pad Move     A Pick     START Details     B Options",12,372,14,blue);
      c.restore();
    }
    canvas.classList.remove("hidden");
    try{
      paint();
      return await GbaMenus.keys(k=>{
        if(reading){
          if(k==="up"||k==="down")offset=Math.min(limit,Math.max(0,offset+(k==="up"?-1:1)));
          if(k==="b"||k==="start"){reading=false;offset=0;}
        }else if(k==="b"){draft.cursor=cursor;return "menu";}
        else if(k==="a"&&allowed.has(pack[cursor]))return pack[cursor];
        else if(k==="start")reading=true;
        else if(k==="left"||k==="right")cursor=cursor-cursor%3+(cursor+(k==="left"?2:1))%3;
        else if(k==="up"||k==="down")cursor=(cursor+(k==="up"?6:3))%9;
        paint();
      });
    }finally{visible=false;canvas.classList.add("hidden");}
  }
  // All card rewards share the same preview. Browsing never credits the run.
  async function rewardView(canvas,r,options,kind,progress){
    const packs=kind==="pack",gift=kind==="gift";
    let cursor=0,offset=0,limit=0,visible=true;
    const view=panel(canvas,()=>{if(visible)paint();});
    const {c,box,text,lines,white,mint,gold,blue}=view;
    const data=YUGIOH_CARDS;
    const entries=options.map(value=>{
      const set=packs?YUGIOH_SETS[value]:null;
      const no=set?DuelMonsters.numberOf(set.cover):value;
      const card=data.cards[no];
      return {no,card,set,name:set?set.name:card[0]};
    });
    function paint(){
      c.save();c.setTransform(canvas.width/480,0,0,canvas.height/384,0,0);
      c.imageSmoothingEnabled=false;
      box(0,0,480,384,"#091528");
      text(packs?"Pack Scanner":gift?"Signal Amplifier":"Collector's Binder",14,27,19);
      text(packs?"Choose a pack":gift?"Three-card gift":progress,466,27,15,mint,190,true);
      for(const [i,e] of entries.entries()){
        thumbnail(view,e.no,e.name,240-77*entries.length+154*i,41,148,127,94,i===cursor);
      }
      const {no,card,set,name}=entries[cursor];
      const {monster,info,atk,def,rarity}=cardInfo(no);
      text(name,14,193,18,white,330);
      text(packs?"9 cards":rarity,466,193,14,gold,113,true);
      text(packs?set.text:info,14,216,14,blue,308);
      if(!packs){
        text("In run  ×"+(r.trunk[no]||0),466,216,14,mint,110,true);
        if(monster)text("ATK "+atk+"     DEF "+def,14,238,15,gold);
      }
      const desc=lines(packs?"Eight Commons and one Rare or better. Opens when selected.":card[1],437);
      const rows=monster&&!packs?5:6;
      limit=Math.max(0,desc.length-rows);
      desc.slice(offset,offset+rows).forEach((line,i)=>text(line,14,340-(rows-1-i)*20,15,white,437));
      if(offset)text("▲",456,259,12,mint);
      if(offset<limit)text("▼",456,339,12,mint);
      box(0,350,480,34,"#142844");
      text("← → Browse"+(limit?"    ↑ ↓ Scroll":""),14,372,14,blue);
      text(gift?"A Take all    B Back":packs?"A Open pack":"A Take card",466,372,14,mint,205,true);
      c.restore();
    }
    canvas.classList.remove("hidden");
    try{
      paint();
      return await GbaMenus.keys(k=>{
        if(k==="a")return cursor;
        if(k==="b"&&gift)return -1;
        if(k==="left"||k==="right"){
          cursor=(cursor+(k==="left"?-1:1)+entries.length)%entries.length;
          offset=0;
        }
        if(k==="up"||k==="down")offset=Math.min(limit,Math.max(0,offset+(k==="up"?-1:1)));
        paint();
      });
    }finally{visible=false;canvas.classList.add("hidden");}
  }
  async function market(canvas,r,confirm,say,persist,show,clear){
    const tabs=["card","pack","relic","hp"],titles=["Cards","Packs","Relics","Repair"];
    let tab=0,row=0,visible=false,detail=false,offset=0,limit=0;
    const {c,box,text,lines,image,white,mint,gold,blue}=panel(canvas,()=>{if(visible)paint();});
    const stock=()=>tab===3?["Repair 1,500 LP"]:r.market[tabs[tab]];
    const name=item=>tab===0?YUGIOH_CARDS.cards[item][0]:tab===1?YUGIOH_SETS[item].name:item;
    function paint(){
      const items=stock(),item=items[row],type=tabs[tab];
      c.save();c.setTransform(canvas.width/480,0,0,canvas.height/384,0,0);
      c.imageSmoothingEnabled=false;
      box(0,0,480,384,"#091528");
      text("Circuit market",14,27,19);text(r.lp+" LP",314,27,16,mint,130,true);text(r.dp+" DP",466,27,16,gold,142,true);
      if(detail){
        const card=YUGIOH_CARDS.cards[item];
        box(12,44,456,298,"#142844");
        text(card[0],24,74,18,mint,428);
        const desc=lines(card[1],425);
        limit=Math.max(0,desc.length-11);
        desc.slice(offset,offset+11).forEach((line,i)=>text(line,24,103+i*21,15,white,425));
        text((limit?"↑ ↓ Scroll      ":"")+"B Back",14,368,14,blue);
        c.restore();return;
      }
      titles.forEach((title,i)=>{
        box(12+i*115,42,111,30,i===tab?mint:"#1b3856");
        text(title+(i<3?"  "+r.market[tabs[i]].length:""),22+i*115,62,15,i===tab?"#091528":white);
      });
      box(286,82,182,261,"#142844");
      items.forEach((key,i)=>{
        const y=82+i*29,price=R.marketPrice(r,type,key);
        box(12,y,266,27,i===row?"#276080":"#142844");
        if(i===row)box(12,y,4,27,mint);
        text(name(key),22,y+19,14,white,199);
        text(price,269,y+19,14,price>r.dp?"#ff98a1":gold,44,true);
      });
      if(!items.length)text("Sold out",20,109,17,blue);
      else if(tab<2){
        const pack=tab===1?YUGIOH_SETS[item]:null;
        const no=pack?DuelMonsters.numberOf(pack.cover):item,card=YUGIOH_CARDS.cards[no];
        box(319,96,116,116,pack?gold:mint);
        YUGIOH_CARDS.drawArt(c,image,no,321,98,112,112);
        text(name(item),297,236,15,white,160);
        text(pack?pack.text:KameGame.RARITY_NAME[KameGame.rarityOf(no)],297,260,14,gold,160);
        if(pack){
          text("9 cards per pack",297,287,14,blue);
          text("Opens on purchase",297,313,14,mint,160);
        }else{
          text(card[5]?YUGIOH_CARDS.types[card[3]]+" • Lv. "+card[5]:card[2].toUpperCase(),297,283,14,blue,160);
          if(card[5])text("ATK "+card[6]+"  DEF "+card[7],297,305,13,white,160);
          text("In run  ×"+(r.trunk[no]||0),297,328,14,mint);
        }
      }else{
        text(tab===2?R.rarity[item]:"Repair",298,111,16,gold);
        const desc=tab===2?R.relics[item]:"Recover 1,500 LP, up to "+R.maxLP(r)+" LP. Repeat as needed.";
        lines(desc,158).forEach((line,i)=>text(line,298,143+i*21,15,white,158));
      }
      text("← → Tabs    ↑ ↓ Item    A Buy    B Leave"+(tab===0&&item?"    START Details":""),12,369,14,blue);
      c.restore();
    }
    while(true){
      clear();canvas.classList.remove("hidden");visible=true;
      let buy;
      try{
        paint();
        buy=await GbaMenus.keys(k=>{
          if(detail){
            if(k==="b"||k==="start"){detail=false;offset=0;}
            if(k==="up"||k==="down")offset=Math.max(0,Math.min(limit,offset+(k==="up"?-1:1)));
          }else if(k==="b")return false;
          else if(k==="a"&&stock().length)return true;
          else if(k==="start"&&!tab&&stock().length)detail=true;
          else if(k==="left"||k==="right"){tab=(tab+(k==="left"?3:1))%4;row=0;}
          else if((k==="up"||k==="down")&&stock().length)row=(row+stock().length+(k==="up"?-1:1))%stock().length;
          paint();
        });
      }finally{visible=false;canvas.classList.add("hidden");}
      if(!buy){delete r.market;await persist();return;}
      const type=tabs[tab],item=stock()[row],cost=R.marketPrice(r,type,item);
      if(tab===3&&r.lp>=R.maxLP(r)){await say("Your LP is full.");continue;}
      if(cost>r.dp){await say("You need more circuit DP.");continue;}
      if(!await confirm("Buy "+name(item)+" for "+cost+" DP?"))continue;
      const drop=R.buy(r,type,item);
      if(!drop){await say("That item is unavailable.");continue;}
      row=Math.max(0,Math.min(row,stock().length-1));
      await persist();await show([drop]);
    }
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
  const puzzleName=i=>"Puzzle "+String(i+1).padStart(2,"0");
  async function puzzleGrid(canvas,rows,tier,cleared,cursor){
    let visible=true;
    const view=panel(canvas,()=>{if(visible)paint();});
    const {c,box,text,white,mint,gold,blue}=view;
    function paint(){
      c.save();c.setTransform(canvas.width/480,0,0,canvas.height/384,0,0);
      c.imageSmoothingEnabled=false;
      box(0,0,480,384,"#091528");
      text(tier+" puzzles",12,25,19,white);
      const start=Math.max(0,Math.floor(cursor/5)-2)*5;
      const end=Math.min(rows.length,start+15);
      text("Win this turn   "+(cursor+1)+"/"+rows.length,466,25,16,mint,192,true);
      for(let i=start;i<end;i++){
        const row=rows[i];
        const x=12+i%5*92,y=39+Math.floor((i-start)/5)*91;
        const side=row.players[0],no=side.hand[0]||side.zones[0][1];
        thumbnail(view,no,puzzleName(i),x,y,88,87,62,cursor===i);
        if(cleared[row.id]){
          box(x+43,y+4,41,17,"#123635");
          text("CLEAR",x+45,y+17,11,mint,37);
        }
      }
      const [you,foe]=rows[cursor].players;
      text("You   "+you.lp+" LP",12,336,17,gold);
      text("Opponent   "+foe.lp+" LP",466,336,17,white,218,true);
      text("A  Play      B  Back      START during duel  •  Puzzle menu",12,369,15,blue);
      c.restore();
    }
    canvas.classList.remove("hidden");
    try{
      paint();
      return await GbaMenus.keys(k=>{
        if(k==="a")return cursor+1;
        if(k==="b")return -1;
        if(k==="left"||k==="right"){
          cursor=(cursor+rows.length+(k==="left"?-1:1))%rows.length;
        }else if(k==="up"||k==="down"){
          // Wrap within this column, skipping the empty cells in the last row.
          const first=cursor%5,last=first+5*Math.floor((rows.length-1-first)/5);
          if(k==="up")cursor=cursor===first?last:cursor-5;
          else cursor=cursor===last?first:cursor+5;
        }else return;
        paint();
      });
    }finally{visible=false;canvas.classList.add("hidden");}
  }
  async function puzzles(player,{menu,clear,persist,canvas}){
    const cleared=player.flags.duelPuzzles ||= {};
    const groups=DuelPuzzles.groups();
    let tier=0;
    for(;;){
      const labels=groups.map((rows,i)=>DuelPuzzles.tiers[i]+"  "+rows.filter(r=>cleared[r.id]).length+"/"+rows.length);
      tier=await menu("Duel Puzzles • Win in one turn.",[...labels,"Back"],{cursor:tier});
      if(!groups[tier])return;
      const rows=groups[tier];
      let cursor=Math.max(0,rows.findIndex(r=>!cleared[r.id]));
      for(;;){
        clear();
        const choice=await puzzleGrid(canvas,rows,DuelPuzzles.tiers[tier],cleared,cursor);
        if(!(choice>0))break;
        cursor=choice-1;
        const puzzle=rows[cursor];
        for(;;){
          clear();
          let result;
          try{
            result=await DuelScreen.open({cards:YUGIOH_CARDS,you:player.name,puzzle,
              foe:{name:puzzleName(cursor)},startLP:puzzle.players.map(p=>p.lp)});
          }finally{DuelScreen.close();}
          if(result.puzzleAction==="retry")continue;
          if(result.puzzleAction==="exit")break;
          if(result.winner===0){
            const prize=DuelPuzzles.reward(player,puzzle,result);
            if(prize){
              await persist();
              await RealmScreen.showProgress(prize,"First clear!");
            }
            if(cursor<rows.length-1)cursor++;
            break;
          }
          if(await menu(puzzleName(cursor)+" • Try again?",["Retry","Exit"])!==0)break;
        }
      }
    }
  }
  async function open(player,ui){
    const {say,menu,confirm,persist,clear,canvas}=ui;
    const f=player.flags;
    R.refreshRelics(f);
    let r=f.duelRun;
    while(!r){
      const index=await menu("Duel Computer",["Draft starter deck","Circuit rules","Records","Duel Puzzles","Exit"]);
      if(index===3){await puzzles(player,ui);continue;}
      if(index===1){
        await say(["Clear three sectors. Choose a route and defeat each boss. Lose one duel and the run ends.",
          "Draft one card per pack until you have 40 Main Deck cards. Start with 8,000 LP and 0 DP. Your regular Trunk is offline. LP carries between duels.",
          "Relic odds are 55% Common, 30% Rare, 12% Epic and 3% Legendary. Elites drop Rare or better. Bosses drop Epic or better.",
          "Earn 40 Duelist EXP for a win, 75 for an elite, 125 for a boss or 15 for a loss.",
          "At the end, earn 10 more EXP per win, 50 per sector cleared and 100 for a full clear.",
          "Clear all three sectors to keep your starter deck and get your entry fee back.",
          "Win or lose, keep cards earned after the draft and all DP earned, even DP spent in shops. Relic powers last for one run.",
          "Use B on the map to pause. Save normally outside and return here to resume."]);
        continue;
      }
      if(index===2){
        const {clears=0,relics=[]}=f.circuitRecord||{};
        await say("Circuit victories: "+clears+"\nRelics found: "+relics.length+"/"+Object.keys(R.relics).length);
        if(relics.length){clear();await inventory(canvas,relics,true);}
        continue;
      }
      if(index!==0)return;
      if(player.realms.dp<R.entryFee)return say("Entry costs "+R.entryFee+" DP. You have "+player.realms.dp+" DP.");
      if(!await confirm("Pick one card per random pack until you have 40 Main Deck cards. Win the circuit to keep your picks and get your fee back. Enter for "+R.entryFee+" DP?"))return;
      r=R.start(player);
      await persist();
    }
    while(r.draft){
      clear();
      const main=DuelClub.mainCount(r.deck.main);
      const spells=r.deck.main.filter(DuelMonsters.card.isSpell).length;
      const traps=r.deck.main.filter(DuelMonsters.card.isTrap).length;
      const tally={monsters:main-spells-traps,spells,traps};
      let choice=await starterGrid(canvas,r,tally,main);
      if(choice==="menu"){
        const action=await menu("Monsters "+tally.monsters+"   Spells "+spells+"   Traps "+traps+
          "\nLow-level "+r.deck.main.filter(ArenaDraft.starter).length+"   Fusion "+(r.deck.main.length-main)+"/20",
          ["Back to pack","Picks & filters","Pause draft","Duel Puzzles"]);
        if(action===3){await puzzles(player,ui);continue;}
        if(action===2)choice="pause";
        else if(action===1){
          clear();
          choice=await TrunkScreen.open({mode:"draft",cards:YUGIOH_CARDS,trunk:r.trunk,deck:r.deck,
            draft:r.draft,only:R.starterChoices(r),title:YUGIOH_SETS[r.draft.key].name,
            draftCounts:tally,rightTitle:"Main "+main+"/40"});
          if(choice==="grid")continue;
        }else continue;
      }
      if(choice==="pause"){
        if(await confirm("Pause here and resume with this pack later?"))return persist();
        continue;
      }
      R.draftCard(r,choice);
      await persist();
    }
    async function edit(){
      clear();
      await TrunkScreen.open({cards:YUGIOH_CARDS,trunk:r.trunk,deck:r.deck,title:"Run cards"});
      await persist();
    }
    async function show(drops){
      const total=drops.filter(d=>d.choice==="card").length;
      let pick=0;
      for(let drop of drops){
        while(drop){
          if(drop.messages.length)await say(drop.messages);
          if(!drop.choice)break;
          const {choice,options}=drop;
          let index;
          if(choice==="event"){
            index=await menu("Signal Amplifier • Pick a reward.",options.map(o=>o[3]),{ignoreB:true});
            if(options[index][1]==="gift"){
              clear();
              if(await rewardView(canvas,r,drop.gift,"gift")===-1)continue;
            }
          }else{
            clear();
            index=await rewardView(canvas,r,options,choice,choice==="card"?"Pick "+(++pick)+" / "+total:"");
          }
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
        if(r.market===true){r.market=R.stock(r);await persist();}
        await market(canvas,r,confirm,say,persist,show,clear);
        continue;
      }
      if(r.encounter){
        const {foe}=r.encounter;
        const choice=await menu(foe.name+" • "+foe.lp+" LP\nYou • "+R.entryLP(r)+" LP",["Duel","Edit deck","Pause","End run","Duel Puzzles"]);
        if(choice===4){await puzzles(player,ui);continue;}
        if(choice===1){await edit();continue;}
        if(choice===3){
          if(await confirm("Retire with earned cards and all DP earned? You give up the starter deck and entry fee."))r.end="retired";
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
        const stage=r.stage,{drops,progress}=R.finishDuel(player,r,result);
        await persist();
        if(progress)await RealmScreen.showProgress(progress);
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
        const action=await menu("Duel Circuit • "+r.lp+" LP",["Continue","Edit deck","Inventory","Pause","End run","Duel Puzzles"]);
        if(action===5){await puzzles(player,ui);continue;}
        if(action===1)await edit();
        if(action===2){clear();await inventory(canvas,r.relics);}
        if(action===3)return persist();
        if(action===4&&await confirm("Retire with earned cards and all DP earned? You give up the starter deck and entry fee."))r.end="retired";
        continue;
      }
      const drops=R.visit(r,node);
      await persist();await show(drops);
    }
    const prize=R.bank(player,r);
    await persist();
    if(prize.progress)await RealmScreen.showProgress(prize.progress,"Circuit bonus");
    await say([r.end==="won"?"All three sectors cleared! Circuit victories: "+f.circuitRecord.clears:
      r.end==="lost"?"Defeat. The circuit has ended.":"You retired from the circuit.",
      ...(r.end==="won"?[prize.refund?"You won your starter deck and a "+prize.refund+" DP entry refund!":"Your starter deck is yours to keep!"]:[]),
      ...(prize.capped?["Your DP reached the wallet limit. Excess DP could not be added."]:[]),
      "You kept "+prize.count+" cards and "+prize.dp+" DP. Your regular Trunk is online again."]);
  }
  return {open,terminal,inventory};
})();
