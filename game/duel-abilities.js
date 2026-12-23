// Per-duel state only. A deck may supply one earned skill, never an item ID.
window.DuelAbilities = function (d, context) {
  "use strict";
  const {realm,opponent,skill}=context;
  const DM = DuelMonsters, C = DM.card, catalog = DuelSkills.byId;
  const ids = ["player", opponent];
  const equipped = ids.map(id => DuelSkills.loadout(realm, id, skill).find(k=>!catalog.get(k).item));
  // Check possession at use time as well as when the duel starts.
  const has = (p,id) => catalog.get(id)?.item ? DuelSkills.holder(realm,id)===ids[p] : equipped[p]===id;
  const held = p => [equipped[p], ...DuelSkills.items.filter(s=>has(p,s.id)).map(s=>s.id)].filter(Boolean);
  const used = [new Map(), new Map()], delayed = [], subs = [];
  const repeat = new Set(["magnet","amazon","counter","spirit","catchBattle","heart","gate"]);
  const ready = (p,id) => has(p,id==="catchBattle" ? "catch" : id) &&
    (!used[p].has(id) || (repeat.has(id) && used[p].get(id)!==d.turn));
  async function mark(p,id,card) {
    used[p].set(id,d.turn);
    const name = catalog.get(id==="catchBattle" ? "catch" : id).name;
    await d.emit({type:"skill",p,name,card});
  }
  const ai = p => d.opts.controllers[p].ai;
  const accept = (p,id) => ai(p) || d.yesNo(p,"Use "+catalog.get(id).name+"?");
  const named = name => c => c.no===DM.numberOf(name);
  const name = c => C.name(c.no);
  const normal = c => C.kind(c.no)==="normal";
  const machine = c => C.type(c.no)===DM.typeNo("Machine");
  const face = (p,n) => d.monsters(p).some(z=>z.faceUp && named(n)(z.card));
  const canSummon = p => DM.H.canSummonHere(d,p) && !d.liveWith("noSpecials");
  const deckAndGrave = p => d.players[p].deck.concat(d.players[p].grave);
  const pick = (p,prompt,pool) => d.pickCard(p,prompt,pool,null,{cancel:true});
  const zone = (p,prompt,side,pool) => d.pickZone(p,prompt,z=>pool.includes(z),{area:"monster",sides:[side],cancel:true});
  function shuffleIfNeeded(p,c) {
    if (d.players[p].deck.includes(c)) DM.shuffle(d,d.players[p].deck);
  }
  async function search(p,id,pool,reveal) {
    if (!pool.length) return false;
    const c = await pick(p,"Add to hand",pool);
    if (!c) return false;
    await mark(p,id,reveal || c);
    shuffleIfNeeded(p,c);
    await d.toHand(c,"skill");
    d.checkWin();
    return true;
  }
  async function summon(p,id,pool,opts={position:"choose"}) {
    if (!canSummon(p)) return;
    const c = await pick(p,"Special Summon",pool);
    if (!c) return;
    shuffleIfNeeded(p,c);
    const z = await d.specialSummon(p,c,opts);
    if (z) await mark(p,id);
  }
  const starting = {depths:"Umi",toon:"Toon World",destiny:"Destiny Board",fusion:"Polymerization"};
  async function opening() {
    for (const p of [0,1]) for (const id of held(p)) {
      if (!starting[id]) continue;
      const c = d.players[p].deck.find(named(starting[id]));
      if (c) {
        await mark(p,id);
        await d.toHand(c,"skill");
      }
    }
  }
  async function turnStart() {
    for (const p of [0,1]) {
      const ring=delayed[p];
      if (!ring || ring.due!==d.turn) continue;
      delayed[p]=null;
      for (const c of ring.cards) if (d.players[p].banished.includes(c)) {
        c.faceDown=false;
        await d.toHand(c,"skill");
      }
      d.checkWin();
    }
  }
  async function replaceDraw(p) {
    const pl=d.players[p];
    for (const id of ["puzzle","grave","harpie"]) {
      if (!ready(p,id) || (id==="puzzle" && pl.lp>6000)) continue;
      const pool=pl.deck.filter(c=>id==="puzzle" || (id==="grave" ? /^Gravekeeper's /i : /Harpie/i).test(name(c)));
      if (pool.length && await accept(p,id) && await search(p,id,pool)) return true;
    }
    return false;
  }
  async function afterDraw(p,c) {
    if (ready(p,"heart") && c && normal(c) && d.players[p].hand.includes(c) && await accept(p,"heart")) {
      await mark(p,"heart",c);
      await d.drawCards(p,1);
    }
  }
  function boost(p,s) {
    const type=YUGIOH_CARDS.types[s.type];
    for (const q of [0,1]) {
      if ((has(q,"dark") && type==="Spellcaster") || (has(q,"peak") && type==="Dragon") ||
          (has(q,"grit") && ["Warrior","Beast-Warrior"].includes(type))) s.atk+=400;
      if (has(q,"zombie") && type==="Zombie") { s.atk+=400; s.def+=400; }
    }
    if (has(p,"defense")) s.def+=500;
    if (has(p,"united") && s.level<=3) s.atk+=500;
    if (has(p,"dino") && type==="Dinosaur") { s.atk+=400; s.def+=400; }
    if ((has(p,"insect") && type==="Insect") || (has(p,"machine") && type==="Machine") ||
        (has(p,"fiend") && type==="Fiend")) s.atk+=400;
  }
  function discount(p,c,t) {
    if (!t) return;
    if (has(p,"gate") && ["Suijin","Kazejin","Sanga of the Thunder"].includes(name(c))) return "gate";
    if (ready(p,"blue") && named("Blue-Eyes White Dragon")(c)) return "blue";
    if (ready(p,"tribute") && C.level(c.no)>=7) return "tribute";
  }
  function trap(p,z) {
    return ready(p,"trap") && z && z.placedTurn===d.turn && C.isTrap(z.card.no) && C.icon(z.card.no)===DM.ICON.NORMAL;
  }
  async function protect(p,z) {
    if (ready(p,"destiny") && named("Destiny Board")(z.card)) { await mark(p,"destiny"); return true; }
    return false;
  }
  async function keepSpirit(c) {
    const p=d.zoneOf(c)?.p;
    if (p!=null && ready(p,"spirit") && await accept(p,"spirit")) { await mark(p,"spirit"); return true; }
    return false;
  }
  async function roll(p,coin,call) {
    if (!ready(p,"lucky") || d.players[p].lp<=1000 || !(await accept(p,"lucky"))) return coin ? d.coin() : d.die();
    const values=coin ? ["Heads","Tails"] : ["1","2","3","4","5","6"];
    const index=ai(p) ? (coin ? (call===false ? 1 : 0) : 5) :
      await d.ask(p,{type:"choose",prompt:"Choose result",options:values.map(label=>({label}))});
    await mark(p,"lucky");
    await d.payLp(p,1000);
    return coin ? index===0 : index+1;
  }
  const flute="The Flute of Summoning Dragon", lord="Lord of D.", fisherman="The Legendary Fisherman";
  const magnet=c=>/^(Alpha|Beta|Gamma) the Magnet Warrior$/i.test(name(c));
  async function onEvent(ev) {
    const {p,card}=ev;
    if (p!==0 && p!==1) return;
    if (ev.type==="summoned" && ev.zone.summonedBy==="normal") {
      if (ready(p,"caller") && named(lord)(card)) {
        const pool=deckAndGrave(p).filter(named(flute));
        if (pool.length && await accept(p,"caller")) await search(p,"caller",pool);
      }
      if (ready(p,"magnet") && magnet(card)) {
        const pool=d.players[p].deck.filter(c=>magnet(c) && c.no!==card.no);
        if (pool.length && await accept(p,"magnet")) await search(p,"magnet",pool);
      }
    }
    if (ev.type==="battle-destroyed" && ready(p,"amazon") && /^Amazoness /.test(name(card)) && canSummon(p)) {
      const pool=d.players[p].deck.filter(c=>C.isMonster(c.no) && /^Amazoness /.test(name(c)) && C.level(c.no)<=C.level(card.no));
      if (pool.length && await accept(p,"amazon")) await summon(p,"amazon",pool);
    }
    const dealer=ev.type==="battle-damage" ? ev.dealer : ev.type==="battle-destroyed" ? ev.by : null;
    const q=1-p;
    if (dealer && named(fisherman)(dealer.card) && d.locate(dealer)?.p===q && ready(q,"catchBattle") && canSummon(q)) {
      const pool=deckAndGrave(q).filter(c=>C.isMonster(c.no) && C.attribute(c.no)===DM.ATTR.WATER && C.level(c.no)<=4);
      if (pool.length && await accept(q,"catch")) await summon(q,"catchBattle",pool,{defense:true});
    }
  }
  function pair(a,b) {
    const [m,s]=C.kind(a.no)==="ritual" ? [a,b] : [b,a];
    return C.kind(m.no)==="ritual" && DM.effectOf(s.no)?.ritualMatch?.(m);
  }
  function candidates(p,id) {
    const pl=d.players[p], enemy=d.players[1-p], {deck,hand,grave}=pl;
    switch(id) {
      case "caller": return hand.some(named(flute)) ? deckAndGrave(p).filter(named(lord)) : [];
      case "pal": return hand.filter(normal);
      case "haunted": return canSummon(p) ? grave.filter(c=>C.type(c.no)===DM.typeNo("Zombie")) : [];
      case "catch": return face(p,fisherman) ? deckAndGrave(p).filter(c=>named("Umi")(c) && d.canActivate(p,c,DM.effectOf(c.no).activate,{fromHand:true})) : [];
      case "ritual": return hand.filter(a=>deck.some(b=>pair(a,b)));
      case "mask": return deck.filter(c=>C.isMonster(c.no) ? /Masked Beast/.test(name(c)) : /\bMask\b/.test(name(c)));
      case "union": return canSummon(p) ? deck.filter(c=>named("Y-Dragon Head")(c) || named("Z-Metal Tank")(c)) : [];
      case "red": return canSummon(p) ? grave.filter(named("Red-Eyes Black Dragon")) : [];
      case "magic": return hand.some(named("Dark Magician")) ? deck.filter(c=>!C.isMonster(c.no) && DM.text(c.no).includes('"Dark Magician"')) : [];
      case "psychic": return hand.concat(deck).some(named("Jinzo")) && !pl.flags.noSpecialSummon && !d.liveWith("noSpecials") ?
        d.monsters(p).filter(z=>machine(z.card) && !z.data.cannotTribute) : [];
      case "scorpion": {
        if (!hand.length || !face(p,"Don Zaloog") || !canSummon(p) || d.monsters(p).length>3) return [];
        const pool=deck.filter(c=>C.isMonster(c.no) && /^Dark Scorpion/.test(name(c)));
        return new Set(pool.map(c=>c.no)).size>=2 ? pool : [];
      }
      case "counter": return d.monsters(p).filter(z=>DM.SC.can(d,z));
      case "gemini": return d.phase==="main1" ? d.monsters(p).filter(z=>z.faceUp && !z.defense && normal(z.card)) : [];
      case "gamble": return d.turn>=4 && pl.lp>100 && hand.length>=2 ? hand : [];
      case "ring": return deck.length>=3 ? deck : [];
      case "scale": return pl.lp!==enemy.lp ? d.players : [];
      case "key": return enemy.hand;
      case "rod": return d.freeMonsterZone(p)<0 ? [] : d.monsters(1-p).filter(z=>!z.faceUp || z.negated || !DM.effectOf(z.card.no)?.noControlChange);
      case "necklace": return deck.length>1 || enemy.deck.length>1 ? d.players : [];
      default: return [];
    }
  }
  function actions(p) {
    if (d.over || !d.isMain() || p!==d.turnPlayer) return [];
    return held(p).filter(id=>ready(p,id) && candidates(p,id).length).map(id=>({
      act:"skill", id, label:catalog.get(id).name,
      score:id==="scale" && d.players[p].lp>d.players[1-p].lp ? -1 : 3000
    }));
  }
  async function order(p,q) {
    const deck=d.players[q].deck, pool=deck.slice(0,5), sorted=[];
    while (pool.length>1) {
      const c=await d.pickCard(p,(q===p?"Your":"Their")+" deck: #"+(sorted.length+1)+" from top",pool);
      if (!c) return;
      sorted.push(c);
      pool.splice(pool.indexOf(c),1);
    }
    deck.splice(0,sorted.length+pool.length,...sorted,...pool);
  }
  async function use(p,id) {
    if (!actions(p).some(a=>a.id===id)) return;
    const pl=d.players[p], pool=candidates(p,id);
    switch (id) {
      case "caller": return search(p,id,pool,pl.hand.find(named(flute)));
      case "magic": return search(p,id,pool,pl.hand.find(named("Dark Magician")));
      case "mask": return search(p,id,pool);
      case "ritual": {
        const c=await pick(p,"Reveal which card?",pool);
        if (c) await search(p,id,pl.deck.filter(b=>pair(c,b)),c);
        return;
      }
      case "pal": {
        const c=await pick(p,"Reveal substitute",pool);
        if (!c) return;
        subs[p]={card:c,turn:d.turn};
        return mark(p,id,c);
      }
      case "haunted": return summon(p,id,pool,{defense:false});
      case "red": case "union": return summon(p,id,pool);
      case "catch": {
        const c=await pick(p,"Activate Umi",pool);
        if (!c) return;
        shuffleIfNeeded(p,c);
        await mark(p,id);
        const link=await d.activate(p,{card:c,from:"hand"},null,null);
        if (link) await d.buildChain([link],null);
        return;
      }
      case "psychic": {
        const z=await zone(p,"Tribute which Machine?",p,pool);
        if (!z) return;
        const c=await pick(p,"Summon Jinzo",pl.hand.concat(pl.deck).filter(named("Jinzo")));
        if (!c) return;
        await mark(p,id);
        await d.sendToGrave(z.card,"tribute");
        shuffleIfNeeded(p,c);
        await d.specialSummon(p,c,{position:"choose"});
        return;
      }
      case "scorpion": {
        const a=await pick(p,"First Dark Scorpion",pool);
        if (!a) return;
        const b=await pick(p,"Second Dark Scorpion",pool.filter(c=>c.no!==a.no));
        if (!b) return;
        const cost=await pick(p,"Discard a card",pl.hand);
        if (!cost) return;
        await mark(p,id);
        await d.discard(p,cost,"cost");
        DM.shuffle(d,pl.deck);
        for (const c of [a,b]) if (!d.over && pl.deck.includes(c)) await d.specialSummon(p,c,{position:"choose"});
        return;
      }
      case "gemini": case "counter": case "rod": {
        const z=await zone(p,"Choose a monster",id==="rod"?1-p:p,pool);
        if (!z) return;
        if (id==="rod" && !await d.takeControl(z,p)) return;
        if (id==="counter") await DM.SC.add(d,z,1);
        if (id==="gemini") z.data.twiceTurn=d.turn;
        return mark(p,id);
      }
      case "gamble": {
        const cost=await d.pickCards(p,"Discard two cards",pool,null,{count:2,cancel:true});
        if (cost?.length!==2) return;
        await mark(p,id);
        await d.payLp(p,pl.lp-100);
        for (const c of cost) await d.discard(p,c,"cost");
        const value=d.die();
        await d.emit({type:"die",p,value});
        return d.drawCards(p,value);
      }
      case "ring": {
        const cards=await d.pickCards(p,"Banish three cards",pool,null,{count:3,cancel:true});
        if (cards?.length!==3) return;
        await mark(p,id);
        delayed[p]={cards,due:d.turn+5};
        for (const c of cards) { c.faceDown=true; await d.banish(c,"skill"); }
        DM.shuffle(d,pl.deck);
        return;
      }
      case "key": {
        const c=await d.pickCard(p,"Send to graveyard",pool);
        if (!c) return;
        await mark(p,id);
        return d.sendToGrave(c,"skill");
      }
      case "scale": {
        await mark(p,id);
        const lp=Math.floor((pl.lp+d.players[1-p].lp)/2);
        for (const q of [0,1]) {
          const amount=lp-d.players[q].lp;
          d.players[q].lp=lp;
          await d.emit({type:"lp",p:q,lp,amount,why:"skill"});
        }
        return;
      }
      case "necklace":
        await mark(p,id);
        await order(p,p);
        return order(p,1-p);
    }
  }
  function substitute(p,c) { return subs[p]?.turn===d.turn && subs[p].card===c; }
  return {has,ready,mark,opening,turnStart,replaceDraw,afterDraw,boost,discount,trap,protect,
    keepSpirit,roll,onEvent,substitute,actions,use};
};
