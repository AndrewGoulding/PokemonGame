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
  const hp = mon => +mon.card.hp-mon.damage;
  const slot = (card,turn) => ({card,under:[],energy:[],damage:0,played:turn});
  function setup(index,rng) {
    const pile=deck(index);
    let mulligans=0;
    while (true) {
      shuffle(pile,rng);
      if (pile.slice(-7).some(basic)) break;
      if (++mulligans>100) throw new Error("Unable to deal a Basic Pokémon");
    }
    return {name:decks[index].name,deck:pile,hand:pile.splice(-7),prizes:pile.splice(-6),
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
  function clear(mon) { mon.sand=false; mon.guard=false; }
  function swap(p,i) {
    clear(p.field[0]);
    [p.field[0],p.field[i]]=[p.field[i],p.field[0]];
  }
  function canPay(mon,attack) {
    const pool=mon.energy.map(c=>c.name.split(" ")[0]);
    if (pool.length<attack.cost.length) return false;
    for (const type of attack.cost) {
      if (type==="Colorless") continue;
      const at=pool.indexOf(type);
      if (at<0) return false;
      pool.splice(at,1);
    }
    return true;
  }
  // One legality path for human input, simulations and the computer.
  function actions(g) {
    const p=g.sides[g.turn], foe=g.sides[1-g.turn], active=p.field[0], out=[];
    if (g.phase==="over") return out;
    if (g.phase==="promote") return p.field.map((m,target)=>({kind:"promote",target}));
    const add=(kind,index,target)=>out.push({kind,index,target});
    p.hand.forEach((c,i)=>{
      if (basic(c) && p.field.length<6) add(active?"bench":"active",i);
      if (g.phase!=="main") return;
      if (c.supertype==="Energy" && !p.attached) p.field.forEach((m,t)=>add("attach",i,t));
      if (c.evolvesFrom && p.turns>1) p.field.forEach((m,t)=>{
        if (m.card.name===c.evolvesFrom && m.played<p.turns) add("evolve",i,t);
      });
      if (c.supertype!=="Trainer") return;
      switch (c.name) {
        case "Bill": case "Professor Oak": add("trainer",i); break;
        case "Potion": p.field.forEach((m,t)=>{ if (m.damage) add("trainer",i,t); }); break;
        case "Switch": case "Gust of Wind":
          (c.name==="Switch"?p:foe).field.forEach((m,t)=>{ if (t) add("trainer",i,t); }); break;
        case "Energy Removal": foe.field.forEach((m,t)=>{ if (m.energy.length) add("trainer",i,t); }); break;
      }
    });
    if (g.phase==="setup") {
      if (active) add("ready");
      return out;
    }
    if (!p.retreated && active.energy.length >= (active.card.convertedRetreatCost||0))
      p.field.forEach((m,t)=>{ if (t) add("retreat",undefined,t); });
    active.card.attacks.forEach((attack,i)=>{
      if (canPay(active,attack) && !(attack.name==="Call for Family" && p.field.length===6)) add("attack",i);
    });
    add("end");
    return out;
  }
  function endTurn(g) {
    const next=1-g.turn;
    g.sides[g.turn].field[0].sand=false;
    g.sides[next].field[0].guard=false;
    const wins=[0,0], knocked=[];
    for (const [i,p] of g.sides.entries()) {
      if (hp(p.field[0])>0) continue;
      const mon=p.field.shift(), other=g.sides[1-i];
      p.discard.push(...mon.under,mon.card,...mon.energy);
      other.hand.push(other.prizes.pop());
      log(g,mon.card.name+" knocked out! "+other.name+" took a Prize.");
      if (!other.prizes.length) wins[1-i]++;
      if (!p.field.length) wins[1-i]++;
      knocked.push(i);
    }
    if (wins[0]||wins[1]) {
      if (wins[0]===wins[1]) return finish(g,-1,"Both sides met a win condition.");
      const i=wins[0]>wins[1]?0:1;
      return finish(g,i,g.sides[i].prizes.length?"No Pokémon left in play.":"All six Prizes taken.");
    }
    g.next=next;
    g.promotions=knocked;
    promoteOrBegin(g);
  }
  function promoteOrBegin(g) {
    if (!g.promotions.length) return begin(g,g.next);
    g.turn=g.promotions.shift();
    g.phase="promote";
  }
  function attack(g,a) {
    const p=g.sides[g.turn], m=p.field[0], def=g.sides[1-g.turn].field[0];
    const flip=()=>g.rng()<0.5;
    const name=a.name;
    let damage=parseInt(a.damage,10)||0;
    const effects=[];
    if (name==="Ember"||name==="Flamethrower") p.discard.push(m.energy.pop());
    if (m.sand && !flip()) {
      log(g,m.card.name+" missed due to Sand-attack.");
      return;
    }
    switch (name) {
      case "Comet Punch": case "Fury Swipes": {
        const heads=Array.from({length:name==="Comet Punch"?4:3},flip).filter(Boolean).length;
        effects.push(heads+" heads");
        damage*=heads;
        break;
      }
      case "Stomp": if (flip()) { damage+=10; effects.push("heads"); } break;
      case "Agility": if (flip()) { m.guard=true; effects.push("protected"); } break;
      case "Sand-attack": if (!def.guard) { def.sand=true; effects.push("accuracy down"); } break;
      case "Karate Chop": damage=Math.max(0,damage-m.damage); break;
      case "Submission": m.damage+=20; effects.push("20 recoil"); break;
      case "Flail": damage=m.damage; break;
      case "Fetch": draw(p,1); effects.push("draw"); break;
      case "Call for Family": {
        const i=p.deck.findIndex(c=>c.name==="Krabby");
        if (i>=0) p.field.push(slot(p.deck.splice(i,1)[0],p.turns));
        effects.push(i>=0?"Krabby joined":"none found");
        shuffle(p.deck,g.rng);
        break;
      }
    }
    if (def.card.weaknesses?.some(w=>m.card.types.includes(w.type))) damage*=2;
    const resist=def.card.resistances?.find(r=>m.card.types.includes(r.type));
    if (resist) damage=Math.max(0,damage+Number(resist.value));
    if (def.guard && damage) { damage=0; effects.push("blocked"); }
    def.damage+=damage;
    log(g,m.card.name+" used "+name+(a.damage?" for "+damage:"")+(effects.length?" ("+effects.join(", ")+")":"")+".");
  }
  function play(g,action) {
    if (!action || !actions(g).some(a=>a.kind===action.kind && a.index===action.index && a.target===action.target))
      throw new Error("Illegal Pokémon duel action");
    const {kind,index,target}=action, p=g.sides[g.turn], foe=g.sides[1-g.turn];
    const m=p.field[target];
    if (kind==="ready") {
      if (!g.turn) g.turn=1;
      else {
        // Early sets allowed two bonus draws per unmatched mulligan.
        const extra=g.sides[1].mulligans-g.sides[0].mulligans;
        if (extra) {
          const side=g.sides[extra>0?0:1];
          draw(side,2*Math.abs(extra));
          log(g,side.name+" drew "+2*Math.abs(extra)+" extra cards for mulligans.");
        }
        begin(g,g.first);
      }
      return;
    }
    if (kind==="promote") {
      p.field.unshift(p.field.splice(target,1)[0]);
      log(g,p.name+" promoted "+m.card.name+".");
      return promoteOrBegin(g);
    }
    if (kind==="attack" || kind==="end") {
      if (kind==="attack") attack(g,p.field[0].card.attacks[index]);
      else log(g,p.name+" passed.");
      return endTurn(g);
    }
    if (kind==="retreat") {
      const active=p.field[0];
      p.discard.push(...active.energy.splice(0,active.card.convertedRetreatCost||0));
      p.retreated=true;
      swap(p,target);
      log(g,active.card.name+" retreated.");
      return;
    }
    const c=p.hand.splice(index,1)[0];
    if (kind==="bench"||kind==="active") p.field.push(slot(c,p.turns));
    if (kind==="attach") { m.energy.push(c); p.attached=true; }
    if (kind==="evolve") {
      m.under.push(m.card);
      m.card=c;
      m.played=p.turns;
      clear(m);
    }
    if (kind==="trainer") {
      p.discard.push(c);
      switch (c.name) {
        case "Bill": draw(p,2); break;
        case "Professor Oak": p.discard.push(...p.hand.splice(0)); draw(p,7); break;
        case "Potion": m.damage=Math.max(0,m.damage-20); break;
        case "Switch": swap(p,target); break;
        case "Gust of Wind": swap(foe,target); break;
        case "Energy Removal": foe.discard.push(foe.field[target].energy.pop()); break;
      }
    }
    log(g,p.name+" played "+c.name+(kind==="attach"?" on "+m.card.name:"")+".");
  }
  function cpu(g) {
    const p=g.sides[g.turn], foe=g.sides[1-g.turn], active=p.field[0];
    const strength=m=>hp(m)+25*m.energy.length-10*m.card.attacks[0].cost.length;
    function score({kind,index,target}) {
      const m=p.field[target], c=p.hand[index];
      switch (kind) {
        case "active": return +c.hp-20*c.attacks[0].cost.length;
        case "promote": return strength(m);
        case "bench": return 300;
        case "ready": return 0;
        case "evolve": return 280;
        case "attach": {
          const need=Math.max(...m.card.attacks.map(a=>a.cost.length))-m.energy.length;
          return need>0 ? (target===0?240:210)+hp(m)/10 : target===0?115:100;
        }
        case "trainer":
          switch (c.name) {
            case "Bill": return p.deck.length>6?270:-1;
            case "Professor Oak": return p.hand.length<=2 && p.deck.length>10?120:-1;
            case "Potion": return m.damage>=20||hp(m)<=30 ? 250-target:-1;
            case "Energy Removal": return 230-target;
            case "Switch": return !active.energy.length && m.energy.length?245:-1;
            case "Gust of Wind": return hp(foe.field[target])+20<hp(foe.field[0])?125:-1;
          }
          return -1;
        case "retreat": return hp(active)<=10 && m.energy.length>=2 && hp(m)>30?130:-1;
        case "attack": {
          const a=active.card.attacks[index];
          if (a.name==="Fetch") return p.deck.length>2?6:-1;
          if (a.name==="Call for Family") return p.deck.some(c=>c.name==="Krabby")?8:-1;
          if (a.name==="Flail") return active.damage;
          if (a.name==="Karate Chop") return Math.max(0,50-active.damage);
          if (a.name==="Submission" && hp(active)<=20) return -1;
          if (a.name==="Comet Punch") return 40;
          if (a.name==="Fury Swipes") return 30;
          return Number.parseInt(a.damage)||0;
        }
        default: return 0;
      }
    }
    return actions(g).sort((a,b)=>score(b)-score(a))[0];
  }
  return {decks,deck,create,hp,actions,play,cpu};
})();
