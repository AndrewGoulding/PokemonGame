// Practice format. Cards in piles are catalog references, never modified.
// A field slot keeps the entire evolution stack so a KO discards every card.
window.PokemonDuel = (() => {
  "use strict";
  const cards = new Map(PokemonTCG.flatMap(s => s.cards).map(c => [c.id,c]));
  const decks = [
    {name:"Fire", ids:["base1-46","base1-24","base1-60","base2-44","base1-36","base1-98"]},
    {name:"Fighting", ids:["base1-52","base1-34","base1-62","base3-41","base1-7","base1-97"]},
    {name:"Water", ids:["base2-53","base2-46","base3-51","base3-38","base1-65","base1-102"]}
  ];
  function deck(index) {
    if (typeof index==="string") return practice(cards.get(index));
    const [a,b,c,d,e,energy] = decks[index].ids;
    return [[a,4],[b,3],[c,4],[d,3],[e,3],["base2-5",3],[energy,24],
      ["base1-91",4],["base1-94",4],["base1-95",2],["base1-88",2],
      ["base1-92",2],["base1-93",2]].flatMap(([id,n]) => Array(n).fill(cards.get(id)));
  }
  function shuffle(list,rng) {
    for (let i=list.length-1;i>0;i--) {
      const j=Math.floor(rng()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
  }
  const basic = c => c.supertype==="Pokémon" && c.subtypes.includes("Basic");
  const hp = mon => +face(mon).hp-mon.damage;
  const slot = (card,turn) => ({card,under:[],energy:[],damage:0,played:turn});
  function setup(index,rng) {
    const pile=deck(index);
    let mulligans=0;
    while (true) {
      shuffle(pile,rng);
      if (pile.slice(-7).some(basic)) break;
      if (++mulligans>100) throw new Error("Unable to deal a Basic Pokémon");
    }
    return {name:decks[index]?.name||cards.get(index).name,deck:pile,hand:pile.splice(-7),prizes:pile.splice(-6),
      discard:[],field:[],turns:0,mulligans};
  }
  function draw(p,n) {
    while (n-- && p.deck.length) p.hand.push(p.deck.pop());
  }
  function create(player=0,cpu=1,rng=Math.random) {
    const sides=[setup(player,rng),setup(cpu,rng)];
    if (player===cpu) {
      sides[0].name="You";
      sides[1].name="CPU";
    }
    const first=rng()<0.5?0:1;
    return {sides,rng,first,turn:0,phase:"setup",round:0,log:[],winner:null};
  }
  function log(g,msg) {
    g.log.push(msg);
    if (g.log.length>60) g.log.shift();
  }
  function finish(g,winner,reason) {
    g.winner=winner;
    g.phase="over";
    log(g,reason);
  }
  function begin(g,turn) {
    g.turn=turn;
    g.round++;
    g.phase="main";
    const p=g.sides[turn];
    p.turns++;
    p.attached=false;
    p.retreated=false;
    if (!p.deck.length) return finish(g,1-turn,p.name+" has no cards left to draw.");
    draw(p,1);
    log(g,p.name+" drew "+(turn===0?p.hand.at(-1).name:"a card")+".");
  }
  const all=[...cards.values()];
  const types=["Fire","Water","Grass","Fighting","Psychic","Lightning"];
  const energy=c=>c.supertype==="Energy";
  const basicEnergy=c=>energy(c)&&c.subtypes.includes("Basic");
  const trainer=c=>c.supertype==="Trainer";
  const pokemon=c=>c.supertype==="Pokémon";
  const dummy=c=>["Clefairy Doll","Mysterious Fossil"].includes(c.name);
  const byName=name=>all.find(c=>c.name===name);
  const parent=c=>c.evolvesFrom && byName(c.evolvesFrom);
  const base=c=>parent(c)?base(parent(c)):c;
  // Build around the selected printing, including all prerequisite stages.
  function practice(focus) {
    const list=[];
    function add(c,n=4) {
      while(n-->0 && (basicEnergy(c)||list.filter(x=>x.name===c.name).length<4)) list.push(c);
    }
    const main=focus.name==="Mysterious Fossil"?byName("Kabutops"):
      pokemon(focus)?focus:byName("Blastoise");
    const needs=new Set();
    for(let c=main;c;c=parent(c)) {
      add(c);
      for(const a of c.attacks||[]) for(const t of a.cost) if(t!=="Colorless") needs.add(t);
    }
    if(main.name==="Nidoqueen") for(const n of ["Nidoran ♂","Nidorino","Nidoking"]) add(byName(n),2);
    if(main.name==="Nidoran ♀") add(byName("Nidoran ♂"));
    if(main.name==="Charizard")needs.add("Lightning");
    if(!needs.size) needs.add("Water");
    const support={Fire:"Magmar",Grass:"Scyther",Psychic:"Jynx",Lightning:"Electabuzz",Water:"Lapras",Fighting:"Hitmonchan"};
    for(const n of [support[[...needs][0]],"Kangaskhan","Chansey","Rattata"]) {
      if(list.length>=16) break;
      add(byName(n),16-list.length);
    }
    if(trainer(focus)) add(focus);
    for(const n of ["Bill","Computer Search","Poké Ball","Potion","Switch","Professor Oak","Energy Retrieval"]){
      if(list.length>=36) break;
      add(byName(n),Math.min(4,36-list.length));
    }
    if(energy(focus)) add(focus,4);
    let i=0;
    while(list.length<60) add(byName([...needs][i++%needs.size]+" Energy"),1);
    return list;
  }
  function ability(m) { return m.copy?.abilities?.[0]?.name || m.card.abilities?.[0]?.name; }
  function power(g,m,name) {
    if(!m || m.status) return false;
    if(name==="Transform" ? m.card.name!=="Ditto" : ability(m)!==name)return false;
    return name==="Toxic Gas"||!g.sides.some(p=>p.field.some(u=>!u.status && ability(u)==="Toxic Gas"));
  }
  const has=(g,p,name)=>p.field.some(m=>power(g,m,name));
  const face=m=>m.copy||m.card;
  const type=m=>m.shift||face(m).types?.[0]||"Colorless";
  function transform(g) {
    for(const [i,p] of g.sides.entries()) for(const [j,m] of p.field.entries()){
      const other=g.sides[1-i].field[0];
      m.copy=!j && !g.promotions?.includes(i) && !(g.phase==="promote"&&g.turn===i)
        && power(g,m,"Transform") && other && pokemon(other.card) ? other.card:null;
    }
  }
  function clear(m) {
    m.generation=(m.generation||0)+1;
    for(const k of ["sand","guard","armor","harden","bond","shield","lock","noRetreat",
      "disabled","reduce","dance","weak","resist","last","status","poison","copy"]) delete m[k];
  }
  function swap(p,i) {
    clear(p.field[0]);
    [p.field[0],p.field[i]]=[p.field[i],p.field[0]];
  }
  const original=c=>c.source||c;
  const units=c=>c.source||c.name==="Double Colorless Energy"?2:1;
  const total=m=>m.energy.reduce((n,c)=>n+units(c),0);
  const provides=(m,c,t)=>m.copy|| (m.burn?"Fire":c.provides||c.name.split(" ")[0])===t;
  function canPay(m,a) {
    if(total(m)<a.cost.length) return false;
    if(m.copy) return true;
    return types.every(t=>m.energy.reduce((n,c)=>n+(provides(m,c,t)?units(c):0),0)>=a.cost.filter(v=>v===t).length);
  }
  function retreatCost(g,p) {
    return Math.max(0,(face(p.field[0]).convertedRetreatCost||0)-p.field.slice(1).filter(m=>power(g,m,"Retreat Aid")).length);
  }
  function attacks(m) { return face(m).attacks||[]; }
  const blocked=m=>["Asleep","Paralyzed"].includes(m.status);
  function legalAttack(m,d,a,p) {
    if(blocked(m)||(m.lock?.source===d&&m.lock.version===d.generation)||m.disabled===a.name||!canPay(m,a)) return false;
    switch(a.name) {
      case "Leek Slap": return !m.leek;
      case "Dream Eater": return d.status==="Asleep";
      case "Spacing Out": return m.damage>0;
      case "Sprout":case "Call for Family":case "Call for Friend": return p.field.length<6;
      case "Teleport": return p.field.length>1;
      case "Scavenge": return p.discard.some(trainer);
      case "Metronome": return attacks(d).some(x=>x.name!=="Metronome");
      default: return true;
    }
  }
  function actions(g) {
    const p=g.sides[g.turn], foe=g.sides[1-g.turn], active=p.field[0], out=[];
    if(g.phase==="over") return out;
    if(g.phase==="promote") return p.field.map((m,target)=>({kind:"promote",target}));
    transform(g);
    const add=(kind,index,target)=>out.push({kind,index,target});
    const evolution=m=>p.turns>1 && m.played<p.turns && m.card.name!=="Ditto" &&
      !g.sides.some(s=>has(g,s,"Prehistoric Power"));
    p.hand.forEach((c,i)=>{
      if(basic(c)&&p.field.length<6) add(active?"bench":"active",i);
      if(g.phase!=="main") return;
      if(energy(c)) p.field.forEach((m,t)=>{
        if(!p.attached||c.name==="Water Energy"&&type(m)==="Water"&&has(g,p,"Rain Dance"))add("attach",i,t);
      });
      if(c.evolvesFrom) p.field.forEach((m,t)=>{
        if(m.card.name===c.evolvesFrom&&evolution(m))add("evolve",i,t);
      });
      if(!trainer(c)||p.headache)return;
      const own=fn=>p.field.forEach((m,t)=>{if(fn(m,t))add("trainer",i,t);});
      const enemy=fn=>foe.field.forEach((m,t)=>{if(fn(m,t))add("trainer",i,t);});
      const allow=ok=>{if(ok)add("trainer",i);};
      switch(c.name) {
        case "Clefairy Doll":case "Mysterious Fossil":allow(p.field.length<6);break;
        case "Computer Search":allow(p.hand.length>=3&&p.deck.length);break;
        case "Devolution Spray":own(m=>m.under.length);break;
        case "Item Finder":allow(p.hand.length>=3&&p.discard.some(trainer));break;
        case "Pokémon Breeder":own(m=>evolution(m)&&!m.under.length&&p.hand.some(x=>x.subtypes?.includes("Stage 2")&&base(x).name===m.card.name));break;
        case "Pokémon Trader":allow(p.hand.some(pokemon)&&p.deck.some(pokemon));break;
        case "Scoop Up":own(m=>!trainer(base(m.card)));break;
        case "Super Energy Removal":if(p.field.some(m=>m.energy.length))enemy(m=>m.energy.length);break;
        case "Defender":own(()=>true);break;
        case "Energy Retrieval":allow(p.hand.length>1&&p.discard.some(basicEnergy));break;
        case "Full Heal":allow(active.status||active.poison);break;
        case "Maintenance":allow(p.hand.length>=3);break;
        case "Pokémon Center":allow(p.field.some(m=>m.damage));break;
        case "Pokémon Flute":allow(foe.field.length<6&&foe.discard.some(basic));break;
        case "Revive":allow(p.field.length<6&&p.discard.some(basic));break;
        case "Super Potion":own(m=>m.damage&&m.energy.length);break;
        case "Potion":own(m=>m.damage);break;
        case "Switch":case "Mr. Fuji":own((m,t)=>t>0);break;
        case "Gust of Wind":enemy((m,t)=>t>0);break;
        case "Energy Removal":enemy(m=>m.energy.length);break;
        case "Recycle":allow(p.discard.length);break;
        default:allow(true);
      }
    });
    if(g.phase==="setup"){if(active)add("ready");return out;}
    if(!p.retreated&&!active.noRetreat&&!blocked(active)&&!dummy(active.card)&&total(active)>=retreatCost(g,p))
      p.field.forEach((m,t)=>{if(t)add("retreat",undefined,t);});
    attacks(active).forEach((a,i)=>{if(legalAttack(active,foe.field[0],a,p))add("attack",i);});
    p.field.forEach((m,i)=>{
      if(dummy(m.card)) add("discard",i);
      const name=ability(m);
      if(!name||!power(g,m,name)||m.used===p.turns)return;
      const offer=ok=>{if(ok)add("power",i);};
      switch(name){
        case "Damage Swap":offer(p.field.some(u=>u.damage&&p.field.some(v=>v!==u&&hp(v)>10)));break;
        case "Energy Trans":offer(p.field.length>1&&p.field.some(u=>u.energy.some(c=>provides(u,c,"Grass"))));break;
        case "Energy Burn":offer(!m.burn&&m.energy.some(c=>!provides(m,c,"Fire")));break;
        case "Buzzap":offer(p.field.length>1);break;
        case "Shift":offer(g.sides.some(s=>s.field.some(u=>m!==u&&type(u)!=="Colorless")));break;
        case "Heal":offer(p.field.some(u=>u.damage));break;
        case "Peek":offer(true);break;
        case "Step In":offer(i>0);break;
        case "Curse":offer(foe.field.length>1&&foe.field.some(u=>u.damage));break;
        case "Strange Behavior":offer(hp(m)>10&&p.field.some(u=>u!==m&&u.damage));break;
        case "Cowardice":offer(m.played<p.turns);break;
      }
    });
    add("end");
    return out;
  }
  function flip(g) { return g.rng()<.5; }
  function* pick(title,values,side,optional=false) {
    if(!values.length) return;
    if(values.length===1&&!optional)return values[0];
    const items=values.map((v,i)=>({
      label:typeof v==="string"?v:v.card?(i+1)+". "+v.card.name+"   "+hp(v)+" HP":v.name,
      card:v.card||v.id&&v,mon:v.card?v:null
    }));
    if(optional)items.push({label:"Done"});
    const n=yield {title,items,side};
    if(!items[n])throw new Error("Invalid card choice");
    return values[n];
  }
  function take(list,c) {
    const i=list.indexOf(c);
    if(i<0)throw new Error("Card no longer present");
    return list.splice(i,1)[0];
  }
  function* select(title,list,count,side,optional=false) {
    const src=list.slice(),out=[];
    while(src.length&&out.length<count){
      const c=yield* pick(title,src,side,optional&&out.length>0);
      if(!c)break;
      out.push(take(src,c));
    }
    return out;
  }
  function* reorder(p,count,side) {
    const list=p.deck.splice(-count).reverse();
    const ordered=yield* select("Choose next draw",list,count,side);
    p.deck.push(...ordered.reverse());
  }
  const parts=m=>[...m.under,m.card,...m.energy.map(original),...m.tools||[]];
  function discardEnergy(p,m,c) { p.discard.push(original(take(m.energy,c))); }
  function evolve(p,m,c) {
    m.under.push(m.card);
    m.card=c;
    m.played=p.turns;
    clear(m);
    delete m.used;
    delete m.shift;
  }
  function* useTrainer(g,c,t) {
    const p=g.sides[g.turn], foe=g.sides[1-g.turn], m=p.field[t], d=foe.field[t];
    const hand=p.hand, bin=p.discard;
    let keep=false;
    const choose=(title,list)=>pick(title,list,g.turn);
    const pay=(list,n)=>select("Choose "+n+" to discard",list,n,g.turn);
    switch(c.name) {
      case "Clefairy Doll":case "Mysterious Fossil": p.field.push(slot(c,p.turns)); keep=true; break;
      case "Bill":draw(p,2);break;
      case "Professor Oak":bin.push(...hand.splice(0));draw(p,7);break;
      case "Potion":m.damage=Math.max(0,m.damage-20);break;
      case "Super Potion":
        discardEnergy(p,m,yield* choose("Discard Energy",m.energy));
        m.damage=Math.max(0,m.damage-40);break;
      case "Switch":swap(p,t);break;
      case "Gust of Wind":swap(foe,t);break;
      case "Super Energy Removal": {
        const source=yield* choose("Pay from your Pokémon",p.field.filter(u=>u.energy.length));
        discardEnergy(p,source,yield* choose("Discard your Energy",source.energy));
        const chosen=yield* select("Remove up to two",d.energy,2,g.turn,true);
        chosen.forEach(x=>discardEnergy(foe,d,x));break;
      }
      case "Energy Removal":discardEnergy(foe,d,yield* choose("Remove Energy",d.energy));break;
      case "Computer Search":case "Item Finder": {
        const options=c.name==="Item Finder"?bin.filter(trainer):p.deck;
        for(const x of yield* pay(hand,2))bin.push(take(hand,x));
        const found=yield* choose("Choose a card",options);
        hand.push(take(options===p.deck?p.deck:bin,found));
        if(options===p.deck)shuffle(p.deck,g.rng);
        break;
      }
      case "Devolution Spray":{
        const stage=yield* choose("Return to which stage?",m.under);
        bin.push(m.card,...m.under.splice(m.under.indexOf(stage)+1));
        m.card=m.under.pop();clear(m);m.played=p.turns;break;
      }
      case "Impostor Professor Oak":foe.deck.push(...foe.hand.splice(0));shuffle(foe.deck,g.rng);draw(foe,7);break;
      case "Lass":
        for(const s of g.sides){
          log(g,s.name+" showed "+s.hand.map(x=>x.name).join(", "));
          s.deck.push(...s.hand.filter(trainer));s.hand=s.hand.filter(x=>!trainer(x));shuffle(s.deck,g.rng);
        }
        break;
      case "Pokémon Breeder":{
        const card=yield* choose("Choose Stage 2",hand.filter(x=>x.subtypes?.includes("Stage 2")&&base(x).name===m.card.name));
        evolve(p,m,take(hand,card));break;
      }
      case "Pokémon Trader": {
        const from=yield* choose("Trade away",hand.filter(pokemon));
        const to=yield* choose("Receive",p.deck.filter(pokemon));
        hand.push(take(p.deck,to));p.deck.push(take(hand,from));
        log(g,from.name+" traded for "+to.name+".");
        shuffle(p.deck,g.rng);break;
      }
      case "Scoop Up": {
        const stack=parts(m); hand.push(stack.shift());bin.push(...stack);m.removed=true;break;
      }
      case "PlusPower":case "Defender": ((m||p.field[0]).tools??=[]).push(c);keep=true;break;
      case "Energy Retrieval":{
        const list=bin.filter(basicEnergy);
        bin.push(take(hand,yield* choose("Discard from hand",hand)));
        for(const x of yield* select("Recover Energy",list,2,g.turn,true))hand.push(take(bin,x));
        break;
      }
      case "Full Heal":delete p.field[0].status;delete p.field[0].poison;break;
      case "Maintenance":
        for(const x of yield* select("Shuffle into deck",hand,2,g.turn))p.deck.push(take(hand,x));
        shuffle(p.deck,g.rng);draw(p,1);break;
      case "Pokémon Center":
        for(const u of p.field)if(u.damage){u.damage=0;bin.push(...u.energy.splice(0).map(original));}
        break;
      case "Pokémon Flute":case "Revive":{
        const s=c.name==="Revive"?p:foe;
        const u=slot(take(s.discard,yield* choose("Return to Bench",s.discard.filter(basic))),s.turns);
        if(s===p)u.damage=Math.floor(+u.card.hp/20)*10;
        s.field.push(u);break;
      }
      case "Pokédex":yield* reorder(p,5,g.turn);break;
      case "Mr. Fuji":p.deck.push(...parts(m));m.removed=true;shuffle(p.deck,g.rng);break;
      case "Poké Ball":case "Energy Search":{
        if(c.name==="Poké Ball"&&!flip(g)){log(g,"Poké Ball missed.");break;}
        const found=yield* choose("Search your deck",p.deck.filter(c.name==="Poké Ball"?pokemon:basicEnergy));
        if(found){hand.push(take(p.deck,found));log(g,"Found "+found.name+".");}
        shuffle(p.deck,g.rng);break;
      }
      case "Gambler":p.deck.push(...hand.splice(0));shuffle(p.deck,g.rng);draw(p,flip(g)?8:1);break;
      case "Recycle":if(flip(g))p.deck.push(take(bin,yield* choose("Put on deck",bin)));break;
      default:throw new Error("Unhandled Trainer "+c.id);
    }
    if(!keep)bin.push(c);
  }
  function* usePower(g,i) {
    const p=g.sides[g.turn], foe=g.sides[1-g.turn], m=p.field[i], name=ability(m);
    const choose=(title,list)=>pick(title,list,g.turn);
    log(g,m.card.name+" used "+name+".");
    if(["Step In","Heal","Peek","Curse","Shift"].includes(name))m.used=p.turns;
    switch(name) {
      case "Strange Behavior":case "Damage Swap":case "Curse":{
        const list=name==="Curse"?foe.field:p.field;
        const dest=u=>list.filter(v=>u!==v&&(name==="Curse"||hp(v)>10)&&(name!=="Strange Behavior"||v===m));
        const from=yield* choose("Move damage from",list.filter(u=>u.damage&&dest(u).length));
        const to=yield* choose("Move damage to",dest(from));
        from.damage-=10;to.damage+=10;break;
      }
      case "Energy Trans":{
        const grass=u=>u.energy.filter(c=>provides(u,c,"Grass"));
        const from=yield* choose("Transfer from",p.field.filter(u=>grass(u).length));
        const to=yield* choose("Transfer to",p.field.filter(u=>u!==from));
        to.energy.push(take(from.energy,yield* choose("Which Energy?",grass(from))));break;
      }
      case "Energy Burn":m.burn=true;break;
      case "Buzzap":{
        const to=yield* choose("Attach Electrode to",p.field.filter(u=>u!==m));
        const provides=yield* choose("Choose Energy type",types);
        to.energy.push({source:m.card,name:provides+" ×2",provides});
        m.buzz=true;m.damage=+face(m).hp;break;
      }
      case "Step In":swap(p,i);break;
      case "Heal":if(flip(g))(yield* choose("Heal 10",p.field.filter(u=>u.damage))).damage-=10;else log(g,"Heal failed.");break;
      case "Shift":m.shift=yield* choose("Choose type",[...new Set(g.sides.flatMap(s=>s.field.filter(u=>u!==m).map(type)).filter(t=>t!=="Colorless"))]);break;
      case "Peek":{
        const opts=[];
        for(const [n,s] of g.sides.entries()){
          if(s.deck.length)opts.push({name:s.name+" deck",value:s.deck.at(-1)});
          s.prizes.forEach((v,j)=>opts.push({name:s.name+" Prize "+(j+1),value:v}));
          if(s===foe&&s.hand.length)opts.push({name:"Opponent hand",value:s.hand[Math.floor(g.rng()*s.hand.length)]});
        }
        const item=yield* choose("Where to peek?",opts);
        if(g.turn===0)log(g,item.name+" • "+item.value.name);
        break;
      }
      case "Cowardice":p.hand.push(m.card);p.discard.push(...parts(m).slice(1));m.removed=true;break;
    }
  }
  const paralyze=["Bubblebeam","Thunder Wave","Thundershock","Ice Beam","Psyshock","String Shot","Stun Spore","Bubble","Star Freeze","Bind","Irongrip","Body Slam","Tongue Wrap","Freeze Dry","Lick","Wrap","Nasty Goo"];
  function condition(g,m,status) {
    if(dummy(m.card)||power(g,m,"Thick Skinned"))return;
    if(status==="Poisoned"||status==="Toxic")m.poison=status==="Toxic"?20:10;
    else m.status=status;
    log(g,m.card.name+" • "+status);
  }
  const tools=(m,name)=>(m.tools||[]).filter(c=>c.name===name).length;
  function hit(g,m,d,n,neutral=false) {
    if(!neutral&&n){
      if(d.weak?d.weak===type(m):face(d).weaknesses?.some(w=>w.type===type(m)))n*=2;
      if(d.resist?d.resist===type(m):face(d).resistances?.some(r=>r.type===type(m)))n-=30;
    }
    if(n>0&&d!==m&&g.sides.some(s=>s.field[0]===d))n+=10*tools(m,"PlusPower");
    n=Math.max(0,n-20*tools(d,"Defender")-(d.armor||0)-(d.reduce?.source===m&&d.reduce.version===m.generation?d.reduce.amount:0));
    if(d.shield||d.harden&&n<=30||power(g,d,"Invisible Wall")&&n>=30)n=0;
    if(power(g,d,"Kabuto Armor"))n=Math.floor(n/20)*10;
    d.damage+=n;
    if(n&&d!==m&&power(g,d,"Strikes Back"))m.damage+=10;
    return n;
  }
  function* attack(g,a,copy=false) {
    const p=g.sides[g.turn], foe=g.sides[1-g.turn], m=p.field[0], d=foe.field[0];
    const choose=(title,list)=>pick(title,list,g.turn);
    const name=a.name, bench=foe.field.slice(1);
    let damage=parseInt(a.damage,10)||0;
    const coin=()=>flip(g);
    if(!copy) {
      if(name==="Leek Slap")m.leek=true;
      if(m.status==="Confused"&&!coin()){
        hit(g,m,m,20,true);log(g,m.card.name+" hurt itself in confusion.");return;
      }
      if(name==="Thunderbolt")p.discard.push(...m.energy.splice(0).map(original));
      else {
        const need={"Fire Spin":"Any","Fire Blast":"Fire",Ember:"Fire",Flamethrower:"Fire",
          Barrier:"Psychic","Destiny Bond":"Psychic",Scavenge:"Psychic",Recover:face(m).name==="Starmie"?"Water":"Psychic"}[name];
        if(need)for(let i=0;i<(name==="Fire Spin"?2:1);i++){
          const pool=m.energy.filter(c=>need==="Any"||provides(m,c,need));
          discardEnergy(p,m,yield* choose("Discard Energy",pool));
        }
      }
      if(m.sand&&!coin()){log(g,m.card.name+" missed.");return;}
    }
    if(name==="Metronome"){
      const move=yield* choose("Copy an attack",attacks(d).filter(x=>x.name!=="Metronome"));
      if(move)yield* attack(g,move,true);
      return;
    }
    const immune=u=>u.guard||power(g,u,"Transparency")&&coin();
    const protectedTarget=immune(d);
    const splash=(u,n)=>{if(!immune(u))hit(g,m,u,n,true);};
    const heal=n=>{m.damage=Math.max(0,m.damage-n);};
    let self=0, status=[], confuse=false;
    const heads=n=>Array.from({length:n},coin).filter(Boolean).length;
    switch(name){
      case "Fury Attack":case "Twineedle":case "Slam":case "Doubleslap":case "Double Kick":case "Bonemerang":case "Spike Cannon": damage*=heads(2);break;
      case "Petal Dance":confuse=true;
      // falls through
      case "Fury Swipes":damage*=heads(3);break;
      case "Pin Missile":case "Comet Punch":damage*=heads(4);break;
      case "Big Eggsplosion":damage*=heads(total(m));break;
      case "Stone Barrage":
        // Beyond lethal damage further heads cannot change the outcome.
        damage=0;while(damage<500&&coin())damage+=10;break;
      case "Thrash":case "Thunderpunch":if(coin())damage+=10;else self=10;break;
      case "Stomp":if(coin())damage+=10;break;
      case "Quick Attack":if(coin())damage+=20;break;
      case "Leek Slap":case "Horn Hazard":case "Dive Bomb":if(!coin())damage=0;break;
      case "Thunder":if(!coin())self=30;break;
      case "Thunder Jolt":case "Electric Shock":if(!coin())self=10;break;
      case "Submission":case "Ram":self=20;break;
      case "Double-edge":self=80;break;
      case "Take Down":self=30;break;
      case "Super Fang":damage=Math.ceil(hp(d)/20)*10;break;
      case "Psychic":damage+=10*d.energy.length;break;
      case "Water Gun":case "Hydro Pump":{
        const water=m.energy.reduce((s,c)=>s+(provides(m,c,"Water")?units(c):0),0);
        damage+=10*Math.max(0,Math.min(2,water-(copy?0:a.cost.filter(t=>t==="Water").length),total(m)-(copy?0:a.cost.length)));break;
      }
      case "Meditate":damage+=d.damage;break;
      case "Rage":damage+=m.damage;break;
      case "Rampage":damage+=m.damage;confuse=!coin();break;
      case "Tantrum":confuse=!coin();break;
      case "Flail":damage=m.damage;break;
      case "Karate Chop":damage=Math.max(0,50-m.damage);break;
      case "Boyfriends":damage+=20*p.field.filter(u=>face(u).name==="Nidoking").length;break;
      case "Do the Wave":damage+=10*(p.field.length-1);break;
      case "Swords Dance":m.dance=p.turns+1;break;
      case "Slash":if(m.dance===p.turns)damage=60;break;
      case "Mirror Move":damage=m.last?.damage||0;status=m.last?.status||[];break;
      case "Selfdestruct":
        self=damage;
        for(const side of g.sides)for(const u of side.field.slice(1))splash(u,damage>=80?20:10);
        break;
      case "Earthquake":p.field.slice(1).forEach(u=>splash(u,10));break;
      case "Chain Lightning":
        if(type(d)!=="Colorless")for(const s of g.sides)for(const u of s.field.slice(1))if(type(u)===type(d))splash(u,10);
        break;
      case "Blizzard":(coin()?foe:p).field.slice(1).forEach(u=>splash(u,10));break;
      case "Thunderstorm":for(const u of bench)if(coin())splash(u,20);else self+=10;break;
      case "Gigashock":case "Spark":case "Dark Mind":case "Stretch Kick":{
        const n=name==="Gigashock"?3:1;
        const list=bench.length<=n?bench:yield* select("Choose opposing Bench",bench,n,g.turn);
        for(const u of list)splash(u,name==="Stretch Kick"?20:10);
        break;
      }
      case "Agility":m.guard=coin();break;
      case "Barrier":m.guard=true;break;
      case "Destiny Bond":m.bond=true;break;
      case "Minimize":m.armor=20;break;
      case "Harden":m.harden=true;break;
      case "Scrunch":case "Stiffen":case "Withdraw":case "Hide in Shell":m.shield=coin();break;
      case "Recover":m.damage=0;break;
      case "Spacing Out":if(coin())heal(10);break;
      case "Conversion 2":m.resist=yield* choose("New Resistance",types);break;
      case "Confuse Ray":case "Supersonic":if(coin())status=["Confused"];break;
      case "Toxic":status=["Toxic"];break;
      case "Poison Fang":case "Jellyfish Sting":status=["Poisoned"];break;
      case "Poisonpowder":case "Spit Poison":case "Poison Sting":case "Sludge":case "Smog":
        if(!a.text.startsWith("Flip")||coin())status=["Poisoned"];break;
      case "Hypnosis":case "Spore":case "Lullaby":case "Nightmare":status=["Asleep"];break;
      case "Sing":case "Sleeping Gas":if(coin())status=["Asleep"];break;
      case "Venom Powder":if(coin())status=["Poisoned","Confused"];break;
      case "Foul Gas":status=[coin()?"Poisoned":"Confused"];break;
      case "Foul Odor":status=["Confused"];confuse=true;break;
      case "Clamp":if(coin())status=["Paralyzed"];else damage=0;break;
      case "Headache":foe.headache=true;break;
      case "Fetch":draw(p,1);break;
      case "Pay Day":if(coin())draw(p,1);break;
      case "Prophecy":{
        const side=yield* choose("Arrange whose deck?",[p,foe]);
        yield* reorder(side,3,g.turn);break;
      }
      case "Wildfire":{
        const fire=m.energy.filter(c=>provides(m,c,"Fire"));
        const n=Number(yield* choose("Fire cards to discard",Array.from({length:fire.length+1},(_,i)=>String(fire.length-i))));
        for(const c of yield* select("Discard Fire",fire,n,g.turn))discardEnergy(p,m,c);
        if(n)foe.discard.push(...foe.deck.splice(-n));
        break;
      }
      case "Energy Conversion":
        for(const c of yield* select("Recover Energy",p.discard.filter(energy),2,g.turn,true))p.hand.push(take(p.discard,c));
        self=10;break;
      case "Scavenge":{
        const card=yield* choose("Recover Trainer",p.discard.filter(trainer));
        if(card)p.hand.push(take(p.discard,card));break;
      }
      case "Sprout":case "Call for Family":case "Call for Friend":{
        const options=p.deck.filter(c=>basic(c)&&(name==="Call for Friend"?c.types.includes("Fighting"):
          a.text.includes("Nidoran")?c.name.startsWith("Nidoran"):a.text.includes("named "+c.name+" ")));
        const c=yield* choose("Choose a Basic Pokémon",options);
        if(c&&p.field.length<6)p.field.push(slot(take(p.deck,c),p.turns));
        shuffle(p.deck,g.rng);break;
      }
      default:if(paralyze.includes(name)&&a.text&&coin())status=["Paralyzed"];
    }
    // Mirror Move uses resolved results, not a second roll or a second
    // payment. Only effects on the original defender are reflected.
    const reflected=name==="Mirror Move"?m.last:null;
    const result={};
    const dealt=protectedTarget?0:hit(g,m,d,damage,name==="Sonicboom"||name==="Mirror Move");
    log(g,m.card.name+" used "+name+(damage?" for "+dealt:"")+".");
    if(self)hit(g,m,m,self,true);
    if(confuse)condition(g,m,"Confused");
    if(dealt && name==="Leech Seed")heal(10);
    if(name==="Leech Life")heal(dealt);
    if(name==="Mega Drain"||name==="Absorb")heal(Math.ceil(dealt/20)*10);
    if(d.bond&&hp(d)<=0)m.damage=+face(m).hp;
    d.last={damage:dealt,status:protectedTarget?[]:status,result};
    if(!protectedTarget){
      status.forEach(s=>condition(g,d,s));
      switch(name){
        case "Mirror Move":
          Object.assign(result,reflected?.result);
          if(result.removeEnergy&&d.energy.length)discardEnergy(foe,d,yield* choose("Remove energy",d.energy));
          if(result.lock)d.lock={source:m,version:m.generation};
          break;
        case "Sand-attack":case "Smokescreen":result.sand=true;break;
        case "Acid":if(a.text&&coin())result.noRetreat=true;break;
        case "Tail Wag":case "Leer":if(coin()){result.lock=true;d.lock={source:m,version:m.generation};}break;
        case "Pounce":case "Snivel":m.reduce={source:d,version:d.generation,amount:name==="Snivel"?20:10};break;
        case "Conversion 1":if(face(d).weaknesses)result.weak=yield* choose("New Weakness",types);break;
        case "Amnesia":result.disabled=(yield* choose("Disable attack",attacks(d)))?.name;break;
        case "Whirlpool":case "Hyper Beam":
          if(d.energy.length){result.removeEnergy=true;discardEnergy(foe,d,yield* choose("Remove energy",d.energy));}break;
        case "Hurricane":if(hp(d)>0){foe.hand.push(...parts(d));d.removed=true;}break;
        case "Terror Strike":if(!coin())break;
        // falls through
        case "Ram":case "Whirlwind":case "Lure":
          if(bench.length&&hp(d)>0){
            const target=yield* pick("New Active Pokémon",bench,name==="Lure"?g.turn:1-g.turn);
            swap(foe,foe.field.indexOf(target));
          }
          break;
      }
      for(const key of ["sand","noRetreat","weak","disabled"])if(result[key])d[key]=result[key];
    }
    if(name==="Teleport"&&p.field.length>1){
      const to=yield* choose("Teleport to",p.field.slice(1));swap(p,p.field.indexOf(to));
    }
  }
  // Resolve all knockouts together. A power or Trainer can cause knockouts
  // mid-turn, so promotions resume the interrupted turn without drawing again.
  function settle(g,next,advance) {
    const wins=[0,0],promotions=[];
    transform(g);
    for(const [i,p] of g.sides.entries()){
      const other=g.sides[1-i], active=p.field[0];
      for(const u of [...p.field]){
        if(!u.removed&&!u.buzz&&hp(u)>0)continue;
        take(p.field,u);
        if(u.removed)continue;
        const pile=parts(u);
        if(u.buzz)take(pile,u.card);
        p.discard.push(...pile);
        if(!dummy(u.card)&&other.prizes.length){
          const prize=other.prizes.pop();
          other.hand.push(prize);
          log(g,u.card.name+" knocked out! "+other.name+" took a Prize.");
          if(!other.prizes.length)wins[1-i]++;
        }
      }
      if(!p.field.length)wins[1-i]++;
      else if(p.field[0]!==active)promotions.push(i);
    }
    if(wins[0]||wins[1]){
      if(wins[0]===wins[1])return finish(g,-1,"Both sides met a win condition.");
      const winner=wins[0]>wins[1]?0:1;
      return finish(g,winner,g.sides[winner].prizes.length?"No Pokémon left in play.":"All six Prizes taken.");
    }
    g.next=next;g.advance=advance;g.promotions=promotions;
    resume(g);
  }
  function resume(g) {
    if(g.promotions.length){
      g.turn=g.promotions.shift();g.phase="promote";return;
    }
    g.turn=g.next;
    g.phase="main";
    transform(g);
    if(g.sides.some(s=>s.field.some(u=>hp(u)<=0)))return settle(g,g.next,g.advance);
    if(g.advance)begin(g,g.next);
  }
  function endTurn(g) {
    const p=g.sides[g.turn];
    p.headache=false;
    for(const side of g.sides) {
      const outgoing=side===p;
      for(const m of side.field){
        const expired=outgoing?"PlusPower":"Defender";
        if(m.tools){
          side.discard.push(...m.tools.filter(c=>c.name===expired));
          m.tools=m.tools.filter(c=>c.name!==expired);
        }
        if(outgoing){
          for(const k of ["burn","sand","lock","disabled","noRetreat","last"])delete m[k];
        }else for(const k of ["guard","shield","armor","reduce","bond","harden"])delete m[k];
      }
      const u=side.field[0];
      if(hp(u)<=0||u.removed)continue;
      if(u.poison){u.damage+=u.poison;log(g,u.card.name+" took "+u.poison+" poison damage.");}
      if(u.status==="Asleep"&&flip(g)){delete u.status;log(g,u.card.name+" woke up.");}
      if(outgoing&&u.status==="Paralyzed")delete u.status;
    }
    settle(g,1-g.turn,true);
  }
  // The screen consumes each yielded choice. Simulations and CPU turns use
  // the same sequence, picking the first legal option when a choice is needed.
  function* sequence(g,action) {
    if(!action||!actions(g).some(a=>a.kind===action.kind&&a.index===action.index&&a.target===action.target))
      throw new Error("Illegal Pokémon duel action");
    const {kind,index,target}=action,p=g.sides[g.turn],m=p.field[target],active=p.field[0];
    if(kind==="ready"){
      if(!g.turn)g.turn=1;
      else {
        const extra=g.sides[1].mulligans-g.sides[0].mulligans;
        if(extra)draw(g.sides[extra>0?0:1],2*Math.abs(extra));
        begin(g,g.first);
        transform(g);
      }
      return;
    }
    if(kind==="promote"){
      p.field.unshift(take(p.field,m));
      log(g,p.name+" promoted "+m.card.name+".");
      return resume(g);
    }
    if(kind==="attack"||kind==="end"){
      if(kind==="attack")yield* attack(g,attacks(active)[index]);
      else log(g,p.name+" passed.");
      return endTurn(g);
    }
    if(kind==="retreat"){
      let payment=retreatCost(g,p);
      while(payment>0){
        const c=yield* pick("Pay retreat cost",active.energy,g.turn);
        payment-=units(c);discardEnergy(p,active,c);
      }
      p.retreated=true;
      if(active.status==="Confused"&&!flip(g)){log(g,"Retreat failed.");return;}
      swap(p,target);log(g,active.card.name+" retreated.");
    }else if(kind==="power")yield* usePower(g,index);
    else if(kind==="discard"){
      const u=p.field[index];
      p.discard.push(...parts(u));u.removed=true;
    }else{
      const c=p.hand.splice(index,1)[0];
      log(g,p.name+" played "+c.name+(kind==="attach"?" on "+m.card.name:"")+".");
      if(kind==="bench"||kind==="active")p.field.push(slot(c,p.turns));
      if(kind==="attach"){
        m.energy.push(c);
        if(!(c.name==="Water Energy"&&type(m)==="Water"&&has(g,p,"Rain Dance")))p.attached=true;
        else log(g,"Rain Dance • free attachment.");
      }
      if(kind==="evolve")evolve(p,m,c);
      if(kind==="trainer")yield* useTrainer(g,c,target);
    }
    if(g.phase!=="setup")settle(g,g.turn,false);
  }
  function play(g,action) {
    const it=sequence(g,action);
    let step=it.next();
    while(!step.done)step=it.next(0);
  }
  function cpu(g) {
    const p=g.sides[g.turn], foe=g.sides[1-g.turn], active=p.field[0];
    const strength=m=>hp(m)+25*m.energy.length-10*(attacks(m)[0]?.cost.length||0);
    function score({kind,index,target}) {
      const m=p.field[target], c=p.hand[index];
      switch (kind) {
        case "active": return +c.hp-20*(c.attacks?.[0]?.cost.length||0);
        case "promote": return strength(m);
        case "bench": return 300;
        case "ready": return 0;
        case "evolve": return 280;
        case "attach": {
          const need=Math.max(0,...attacks(m).map(a=>a.cost.length))-m.energy.length;
          return need>0 ? (target===0?240:210)+hp(m)/10 : target===0?115:100;
        }
        case "power": {
          const u=p.field[index];
          switch(ability(u)){
            case "Energy Burn":return 140;
            case "Heal":case "Curse":return 220;
            case "Step In":return hp(active)<30&&u.energy.length?180:-1;
            default:return -1;
          }
        }
        case "discard":return -1;
        case "trainer":
          switch (c.name) {
            case "Bill": return p.deck.length>6?270:-1;
            case "Mysterious Fossil":case "Clefairy Doll":return 270;
            case "Potion":case "Super Potion":return m.damage>=20||hp(m)<=30 ? 250-target:-1;
            case "Defender":return target===0?145:-1;
            case "Full Heal":case "PlusPower":case "Pokémon Breeder":case "Revive":return 200;
            case "Computer Search":case "Poké Ball":case "Energy Search":return p.deck.length>5?85:-1;
            case "Professor Oak": return p.hand.length<=2 && p.deck.length>10?120:-1;
            case "Energy Removal": return 230-target;
            case "Switch": return !active.energy.length && m.energy.length?245:-1;
            case "Gust of Wind": return hp(foe.field[target])+20<hp(foe.field[0])?125:-1;
          }
          return -1;
        case "retreat": return hp(active)<=10 && m.energy.length>=2 && hp(m)>30?130:-1;
        case "attack": {
          const a=attacks(active)[index];
          if (a.name==="Fetch") return p.deck.length>2?6:-1;
          if (a.name==="Call for Family") return p.deck.some(c=>basic(c)&&a.text.includes(c.name))?8:-1;
          if (a.name==="Flail") return active.damage;
          if (a.name==="Karate Chop") return Math.max(0,50-active.damage);
          if (a.name==="Submission" && hp(active)<=20) return -1;
          if (a.name==="Comet Punch") return 40;
          if (a.name==="Fury Swipes") return 30;
          return Number.parseInt(a.damage)||1;
        }
        default: return 0;
      }
    }
    return actions(g).sort((a,b)=>score(b)-score(a))[0];
  }
  return {decks,deck,create,hp,actions,play,cpu,sequence,attacks,face,type,total,retreatCost,ability,power,has};
})();
