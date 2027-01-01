window.PokemonDuelScreen = (() => {
  "use strict";
  const D=PokemonDuel, {row,quad,shape,centre}=DuelMat;
  const navy="#101d38", white="#f5f7ec", mint="#76ebd2", gold="#ffda74", pale="#c0d4ec";
  const colors={Fire:"#ef865f",Fighting:"#d9a065",Water:"#71c5ff",Colorless:"#eae5d7",Grass:"#8ce899",Lightning:"#ffec68",Psychic:"#e3acff"};
  const benches=[
    row(184,235,[45,123,201,279,357,435],[35,117,199,281,363,445]),
    row(35,81,[60,132,204,276,348,420],[55,129,203,277,351,425]).reverse()
  ];
  const active=[quad(172,308,134,169,311,180),quad(175,305,85,172,308,131)];
  const faces=["You","CPU"];
  async function open(canvas,clubDeck) {
    const g=canvas.getContext("2d");
    let game,menu,cursor,scroll,detail,detailTop,finished=false;
    function box(x,y,w,h,fill) { g.fillStyle=fill; g.fillRect(x,y,w,h); }
    function text(str,x,y,width,color=white,size=14,align="left",bold=true) {
      g.fillStyle=color;
      g.font=(bold?"bold ":"")+size+"px sans-serif";
      g.textAlign=align;
      g.fillText(str,x,y,width);
    }
    function zone(q,m,focus,big) {
      const [x,y]=centre(q), w=big?119:62;
      const fill=m?colors[D.type(m)]:"#477285";
      shape(g,q,.02,.98,0,1,focus?gold:fill);
      shape(g,q,.04,.96,.05,.95,focus?"#674919":m?navy:"#183c50");
      if (!m) { text(big?"ACTIVE":"BENCH",x,y+4,w,"#7496a4",11,"center"); return; }
      if(big)PokemonCardCatalog.portrait(g,D.face(m),x-61,y-21,35,redraw);
      text(D.face(m).name,x+(big?16:0),y-6,big?w-33:w,fill,big?15:12,"center");
      text(D.hp(m)+" HP  ·  "+D.total(m)+" E",x+(big?16:0),y+9,big?w-33:w,white,big?13:11,"center");
      const ratio=D.hp(m)/Number(D.face(m).hp);
      box(x-w/2,y+13,w,4,"#465167");
      box(x-w/2,y+13,w*ratio,4,ratio>.5?mint:ratio>.2?gold:"#f37b72");
    }
    function redraw(){if(canvas.dataset.duel&&!finished)draw();}
    function board() {
      const focus=menu.items[cursor]?.mon;
      box(0,0,480,384,navy);
      box(0,28,480,211,"#112c44");
      shape(g,quad(57,423,31,27,453,238),0,1,0,1,"#255267");
      box(0,132,480,2,"#78b2b4");
      text("POKÉMON TCG",12,20,146,gold,16);
      text(game.phase==="setup"?"SETUP":"TURN "+game.round,240,20,110,white,14,"center");
      text(game.phase==="over"?"FINISHED":game.turn?"CPU":"YOUR MOVE",466,20,132,mint,14,"right");
      game.sides.forEach((p,i)=>{
        const y=i?85:135, pending=game.promotions?.includes(i)||game.phase==="promote"&&game.turn===i;
        const mon=pending?null:p.field[0];
        zone(active[i],mon,!!mon&&focus===mon,true);
        benches[i].forEach((q,n)=>{
          const m=p.field[n+(pending?0:1)];
          zone(q,m,!!m&&focus===m,false);
        });
        const left=i?331:10, right=i?10:331;
        text(faces[i]+"  /  "+p.name,left,y+14,139,i?"#ffad94":mint,14);
        text("Prizes "+p.prizes.length,left,y+33,68,pale,12);
        for (let n=0;n<6;n++) box(left+65+n*12,y+22,9,13,n<p.prizes.length?gold:"#45637c");
        text("Deck "+p.deck.length+"   Hand "+p.hand.length,right,y+14,143,white,13);
        const status=[mon?.status,mon?.poison&&"Poison "+mon.poison,mon?.guard&&"Guarded",mon?.sand&&"Sand-attack"].filter(Boolean).join(" ");
        text("Discard "+p.discard.length+"   "+status,right,y+33,140,status?gold:pale,12);
      });
    }
    function header() {
      box(0,0,480,384,navy);
      box(0,0,480,9,mint);
      text("POKÉMON   /   TRADING CARD GAME",24,45,430,mint,16);
      text("Practice duel",24,86,430,white,33);
      text("Take six Prizes or clear the opposing field.",24,122,438,pale,18);
      text("60 cards    •    5 Bench slots    •    1 Energy per turn",24,152,435,pale,16);
      if(menu.id==="prints"){
        const c=menu.items[cursor].card;
        PokemonCardCatalog.portrait(g,c,22,161,76,redraw);
        text(c.name,109,190,340,gold,19);
        text([c.rarity||"Basic Energy",c.supertype,c.hp&&c.hp+" HP"].filter(Boolean).join("   ·   "),109,217,340,white,15);
      }else{
        text("Choose your Active Pokémon, then fill your Bench.",24,192,440,white,16);
        text("Attacking ends your turn. E shows attached Energy.",24,216,440,white,16);
      }
    }
    function draw() {
      canvas.dataset.duel=menu.id;
      if (game) board(); else header();
      const item=menu.items[cursor];
      const cols=menu.cols||2, page=cols*3;
      scroll=Math.floor(cursor/page)*page;
      box(0,240,480,27,"#263e60");
      text(menu.title,11,259,398,gold,15);
      text((cursor+1)+" / "+menu.items.length,469,259,64,pale,13,"right");
      menu.items.slice(scroll,scroll+page).forEach((it,i)=>{
        const w=468/cols, x=7+i%cols*w, y=270+Math.floor(i/cols)*27;
        const selected=i+scroll===cursor;
        box(x,y,w-3,25,selected?gold:"#203653");
        text(it.label,x+7,y+18,w-16,selected?navy:it.disabled?"#95a3bb":white,15);
      });
      text(item.hint||menu.hint||"A Select     B Back",10,372,460,pale,14);
      if (detail) {
        box(8,9,464,366,gold);
        box(11,12,458,360,white);
        PokemonCardCatalog.portrait(g,detail,16,13,39,redraw);
        text(detail.name,60,40,268,navy,22);
        text(detail.id,451,40,120,navy,15,"right");
        const lines=PokemonCardCatalog.details(detail,g);
        detailTop=Math.max(0,Math.min(detailTop,lines.length-12));
        lines.slice(detailTop,detailTop+12).forEach(({line,bold},i)=>
          text(line,22,68+i*23,435,bold?"#135d5e":navy,17,"left",bold));
        text("↑ ↓ Scroll     B Back",22,357,410,navy);
      }
    }
    function show(id,title,items,back,hint,cols=2) {
      menu={id,title,items,back,hint,cols};
      cursor=0;
    }
    function restore() {
      const saved=menu, at=cursor;
      return ()=>{ menu=saved; cursor=at; };
    }
    function quit() {
      const cancel=restore();
      show("quit","Concede this practice duel?",[
        {label:"No",run:cancel},{label:"Yes",run:()=>{finished=true;}}
      ],cancel);
    }
    function chooseDeck(mine) {
      const opponent=mine!==undefined;
      function choose(id){
        if(!opponent && clubDeck===undefined)return chooseDeck(id);
        game=opponent?D.create(mine,id):D.create(id,clubDeck);
        root();
      }
      function featured(){
        const back=restore();
        show("sets","Build a practice deck around a card",PokemonTCG.map(set=>({
          label:set.name+"   /   "+set.cards.length+" cards",
          run:()=>{
            const previous=restore();
            show("prints",set.name,set.cards.map(card=>({
              card,label:card.number+"   "+card.name,
              run:()=>choose(card.id)
            })),previous,"A Build deck    START Details    B Back");
          }
        })),back,"A Choose set    B Back",1);
      }
      const list=D.decks.map((d,i)=>({
        label:d.name+"   /   "+D.deck(i)[0].name+" + "+D.deck(i)[7].name,run:()=>choose(i)
      }));
      list.push({label:"Build around a card",run:featured});
      show("decks",opponent?"Choose the CPU deck":"Choose your deck",list,
        ()=>{if(opponent)chooseDeck();else finished=true;},"A Choose   ↑ ↓ Browse   START Build around a card   B Back",1);
    }
    function apply(a) {
      // A sequence may pause for choices on either player's turn (e.g. Whirlwind).
      function advance(iterator,choice) {
        let step=iterator.next(choice);
        while(true){
          if(step.done){
            if(game.turn!==1||game.phase==="over")return root();
            iterator=D.sequence(game,D.cpu(game));
            step=iterator.next();
          }else if(step.value.side===1)step=iterator.next(0);
          else{
            const {title,items}=step.value;
            show("choice",title,items.map((item,i)=>({...item,run:()=>advance(iterator,i)})),
              ()=>{},"A Choose    START Details    Resolve this effect");
            return;
          }
        }
      }
      advance(D.sequence(game,a));
    }
    function viewLog() {
      show("log","Latest plays first",game.log.slice().reverse().map(label=>({label,run:root})),root,
        "↑ ↓ History     A / B Return",1);
    }
    function targetMenu(actions) {
      const back=restore(), p=game.sides[0], c=p.hand[actions[0].index];
      const enemy=c && ["Gust of Wind","Energy Removal","Super Energy Removal"].includes(c.name);
      const side=game.sides[enemy?1:0];
      show("target",enemy?"Choose a CPU Pokémon":"Choose a Pokémon",actions.map(a=>{
        const mon=side.field[a.target];
        return {label:(a.target?"Bench "+a.target:"Active")+"   "+mon.card.name,mon,card:mon.card,
          hint:D.hp(mon)+" HP    "+D.total(mon)+" E     A Confirm     B Back     START Details",run:()=>apply(a)};
      }),back);
    }
    function hand() {
      const p=game.sides[0], legal=D.actions(game);
      const items=p.hand.map((card,index)=>{
        const opts=legal.filter(a=>["attach","bench","trainer","evolve"].includes(a.kind)&&a.index===index);
        const verb={attach:"Attach",bench:"Bench",trainer:"Play",evolve:"Evolve"}[opts[0]?.kind];
        return {label:card.name,card,disabled:!opts.length,
          hint:(verb?"A "+verb:"Unavailable this turn")+"     START Details     B Back",
          run:()=>{
            if (!opts.length) return;
            if (opts[0].target!==undefined) targetMenu(opts);
            else apply(opts[0]);
          }};
      });
      show("hand","Your hand   /   "+(p.attached?"Energy attached":"Energy available"),
        items.length?items:[{label:"Empty hand",run:root}],root);
    }
    function inspect() {
      const items=[];
      game.sides.forEach((p,i)=>{
        p.field.forEach((mon,j)=>{
          const title=faces[i]+" "+(j?"B"+j:"Active");
          const card=D.face(mon);
          const energy=mon.energy.map(c=>c.name.replace(" Energy","")).join(", ");
          const state=[mon.status,mon.poison&&"Poison "+mon.poison,mon.burn&&"Energy Burn",
            mon.weak&&"Weak to "+mon.weak,mon.resist&&"Resists "+mon.resist,
            ...mon.tools?.map(c=>c.name)||[]].filter(Boolean);
          items.push({mon,card,label:title+"   "+mon.card.name,
            hint:[D.hp(mon)+"/"+card.hp+" HP",D.type(mon),energy,...state,"A Details"].filter(Boolean).join("  ·  "),
            run:()=>{detail=card;detailTop=0;}});
        });
        p.discard.slice().reverse().forEach(card=>items.push({card,label:faces[i]+" discard   "+card.name,
          run:()=>{detail=card;detailTop=0;}}));
      });
      if(D.has(game,game.sides[0],"Clairvoyance"))for(const card of game.sides[1].hand)
        items.push({label:"CPU hand   "+card.name,card,run:()=>{detail=card;detailTop=0;}});
      show("field","Field and discard piles",items,root,"A Details     B Back");
    }
    function root() {
      const p=game.sides[0], legal=D.actions(game);
      if (game.phase==="over") {
        const title=["Victory","Defeat"][game.winner]||"Draw";
        show("over",title+"   /   "+game.log.at(-1),[
          {label:clubDeck===undefined?"Return to PC":"Return to club",run:()=>{finished=true;}},{label:"Duel again",run:()=>{game=null;chooseDeck();}},
          {label:"History",run:viewLog}
        ],()=>{finished=true;});
        return;
      }
      if (game.phase==="setup") {
        show("setup",p.field.length?"Add to Bench or start":"Choose your Active Pokémon",
          legal.map(a=>a.kind==="ready"?{label:"Ready",run:()=>apply(a)}:{
            label:p.hand[a.index].name+"   "+p.hand[a.index].hp+" HP",card:p.hand[a.index],run:()=>apply(a)
          }),quit,"A Choose     START Details     B Concede");
        return;
      }
      if (game.phase==="promote") {
        show("promote","Knocked out! Choose your new Active",legal.map(a=>{
          const mon=p.field[a.target];
          return {mon,card:mon.card,label:mon.card.name+"   "+D.hp(mon)+" HP",run:()=>apply(a)};
        }),quit,"A Promote     START Details     B Concede");
        return;
      }
      const mon=p.field[0], retreats=legal.filter(a=>a.kind==="retreat");
      const attacks=D.attacks(mon).map((a,i)=>{
        const action=legal.find(o=>o.kind==="attack"&&o.index===i);
        return {label:a.name+"   "+a.damage,card:D.face(mon),disabled:!action,
          hint:a.cost.join(" + ")+"    "+(action?"A Attack":"Unavailable")+"    START Details    B Back",
          run:()=>{if (action) apply(action);}};
      });
      const powers=legal.filter(a=>["power","discard"].includes(a.kind)).map(a=>{
        const m=p.field[a.index];
        return {mon:m,card:m.card,label:(D.ability(m)||"Discard")+"   /   "+m.card.name,run:()=>apply(a)};
      });
      const last=game.log.at(-2);
      show("main",last||"Your turn",[
        {label:"Hand   "+p.hand.length,run:hand,hint:game.log.at(-1)+"    A Open hand    B Concede"},
        {label:"Attack",disabled:!attacks.length,run:()=>attacks.length&&show("attack","Choose an attack",attacks,root)},
        {label:"Retreat   "+D.retreatCost(game,p)+" E",disabled:!retreats.length,
          hint:retreats.length?"A Choose replacement    B Concede":"Retreat needs a Bench and enough Energy. Once per turn.",
          run:()=>{ if (retreats.length) targetMenu(retreats); }},
        {label:"Inspect field",run:inspect},
        {label:powers.length?"Powers / History":"History",run:()=>powers.length?
          show("powers","Pokémon Powers",powers.concat({label:"History",run:viewLog}),root,"A Use   START Details   B Back"):viewLog()},
        {label:"End turn",run:()=>show("pass","End your turn without attacking?",[
          {label:"No",run:root},{label:"Yes",run:()=>apply({kind:"end"})}
        ],root)}
      ],quit,"A Select     B Concede");
    }
    g.save();
    try {
      g.resetTransform();
      g.textBaseline="alphabetic";
      canvas.classList.remove("hidden");
      chooseDeck();
      draw();
      await GbaMenus.keys(k=>{
        if (detail) {
          if (k==="b"||k==="start") detail=null;
          if (k==="up"||k==="down") detailTop+=k==="up"?-1:1;
        } else {
          const item=menu.items[cursor];
          if (k==="b") menu.back();
          else if (k==="a") item.run();
          else if (k==="start" && menu.id==="decks") menu.items.at(-1).run();
          else if (k==="start" && item.card) { detail=item.card; detailTop=0; }
          else {
            const step={up:-menu.cols,down:menu.cols,left:-1,right:1}[k];
            if (step) cursor=(cursor+step+menu.items.length)%menu.items.length;
          }
        }
        if (finished) return true;
        draw();
      });
    } finally {
      delete canvas.dataset.duel;
      canvas.classList.add("hidden");
      g.restore();
    }
  }
  return {open};
})();
