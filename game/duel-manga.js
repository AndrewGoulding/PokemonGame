// Duelist, Millennium World, R and Pyramid of Light cards. Shared timing hooks are in duel-engine.
(() => {
  "use strict";
  const D=DuelMonsters,{card:C,H,define,numberOf:N,ATTR:A,typeNo:T,ICON:I}=D;
  const is=(c,n)=>c?.no===N(n), mon=c=>C.isMonster(c.no),spell=c=>C.isSpell(c.no),trap=c=>C.isTrap(c.no);
  const type=(c,t)=>C.type(c.no)===T(t),attr=(c,a)=>C.attribute(c.no)===A[a];
  const earth=c=>type(c,"Warrior")&&attr(c,"EARTH"),machine=c=>type(c,"Machine"),darkMachine=c=>machine(c)&&attr(c,"DARK");
  const equip=c=>spell(c)&&C.icon(c.no)===I.EQUIP, equipTrap=c=>trap(c)&&(is(c,"Mirror Barrier")||D.effectOf(c.no)?.equip||/equip this card|equip it to that monster/i.test(D.text(c.no)));
  const back=(d,p)=>d.players[p].zones.slice(5,10).filter(Boolean),room=(d,p)=>d.freeMonsterZone(p)>=0;
  const ready=(d,p,k)=>d.players[p].flags[k]!==d.turn;
  const mark=(d,p,k)=>{d.players[p].flags[k]=d.turn;return true;};
  const use=async(d,p,k,msg)=>ready(d,p,k)&&await d.yesNo(p,msg)&&mark(d,p,k);
  const gain=(d,z,stats,until)=>d.addLink(z,{kind:"self",stats,until});
  const pick=(d,p,list,filter,msg="Choose a card.")=>d.pickCard(p,msg,list,filter);
  const zone=(d,p,list,msg="Choose a monster.")=>d.pickZone(p,msg,z=>list.includes(z));
  const search=async(d,p,f)=>{if(d.players[p].deck.some(f))await H.searchDeck(d,p,f);};
  const summon=(d,p,c,opts={})=>c&&room(d,p)?d.specialSummon(p,c,{how:"special",position:"choose",...opts}):null;
  const call=async(d,p,list,f)=>room(d,p)&&summon(d,p,await pick(d,p,list,f,"Special Summon which monster?"));
  const tok=(d,p,name,t="Machine",a="EARTH",lv=1,v=200)=>d.summonToken(p,{name,type:T(t),attribute:A[a],level:lv,atk:v,def:v});
  const engine=(d,p)=>tok(d,p,"Engine Token"),baby=(d,p)=>tok(d,p,"Baby Mantis Token","Insect","WIND",1,500);
  const wing=(d,p)=>tok(d,p,"Tellus Wing Token","Fairy","LIGHT",1,0);
  const once=(can,resolve,cost)=>({can:(d,l)=>l.zone.data.usedTurn!==d.turn&&can(d,l),resolve,cost});
  const onceCard=(key,can,resolve,cost)=>({can:(d,l)=>ready(d,l.p,key)&&can(d,l),resolve,
    cost:async(d,l)=>(!cost||await cost(d,l)!==false)&&mark(d,l.p,key)});
  const target=f=>(d,l)=>H.target(d,l,"Choose a monster.",(z,q)=>f(d,z,q,l.p),{area:"monster"});
  const own=(d,z,q,p)=>z.faceUp&&p===q;
  const discard=async(d,p,f)=>{const c=await pick(d,p,d.players[p].hand,f,"Discard which card?");if(!c)return false;await d.discard(p,c,"cost");return true;};
  const tribute=async(d,p,f)=>{const z=await zone(d,p,d.tributable(p).filter(f),"Tribute which monster?");if(!z)return false;await d.sendToGrave(z.card,"tribute");return true;};
  const set=async(d,p,c,fast=false)=>{
    const i=d.freeSpellZone(p);if(i<0||!c)return;
    const from=d.take(c);
    const z=d.players[p].zones[i]=D.newZone(c,{faceUp:false,placedTurn:d.turn-(fast?1:0)});
    if(from?.z)await d.afterLeave(c,from,"set");
    await d.event({type:"set",zone:z,card:c,p});return z;
  };
  const both=(d,p)=>d.players[p].hand.concat(d.players[p].grave);
  const deckAndHand=(d,p)=>d.players[p].hand.concat(d.players[p].deck);
  const fieldGY=(d,p)=>d.monsters(p).map(z=>z.card).concat(d.players[p].grave);
  const untilOpponent=(d,p)=>d.turn+(p===d.turnPlayer?1:0);
  const noDamage=(d,z,p,r)=>p!==r?{n:0}:null;

  define("Axe Dragonute",{afterAttack:async(d,z)=>{if(d.locate(z))await d.changePosition(z,true);}});
  define("Lancer Dragonute",{piercing:true});
  define("Divine Knight Ishzark",{afterDamageCalc:{resolve:(d,l,v)=>d.banish(v.card,"effect")}});
  define("Mist Body",{...D.equip(()=>true,null),battleProtection:true});
  define("Lycanthrope",{onBattleDamage:(d,z,p)=>d.damage(1-p,200*d.players[p].grave.filter(c=>C.kind(c.no)==="normal").length,"effect")});
  define("Belial - Marquis of Darkness",{belial:true,protectsFromAttack:(d,s,p,z)=>z.faceUp&&z.card.no!==s.card.no});
  define("The Wicked Dreadroot",{exactTributes:true});
  const gods={noSpecial:true,tributes:3,exactTributes:true};
  define("The Wicked Avatar",{...gods,avatar:true,
    onSummon:(d,z,p,h)=>{if(h==="normal")d.players[1-p].flags.avatarLock=d.turn+3;},
    selfStats:(d,z)=>{const n=100+Math.max(0,...H.up(d).filter(m=>m.card.no!==z.card.no).map(m=>d.atkOf(m)));return {setAtk:n,setDef:n};}
  });
  define("The Wicked Eraser",{...gods,
    selfStats:(d,z,p)=>{const n=1000*d.allZones(1-p).length;return {setAtk:n,setDef:n};},
    ignition:{can:()=>true,resolve:(d,l)=>d.destroy(l.zone,"effect")},
    onDestroyed:async(d,z)=>{if(d.players[z.card.owner].grave.includes(z.card))await H.destroyAll(d,d.allZones(0).concat(d.allZones(1)));}
  });
  define("Greed Quasar",{selfStats:(d,z)=>{const level=z.data.levelGain||0,n=(z.counters.life??(C.level(z.card.no)+level))*300;return {level,setAtk:n,setDef:n};},
    onDestroyByBattle:(d,z,p,v)=>{z.data.levelGain=(z.data.levelGain||0)+d.stats(v).level;}});
  define("Beast King Barbaros",{barbaros:true,onSummon:async(d,z,p,h)=>{
    if(h==="normal"&&z.data.tributes===3)await H.destroyAll(d,d.allZones(1-p));
  },selfStats:(d,z)=>z.data.lowPower?{setAtk:1900}:null});
  const urPool=(d,p)=>d.players[p].hand.concat(fieldGY(d,p)).filter(c=>!c.token);
  define("Beast Machine King Barbaros Ür",{battleDamage:noDamage,
    specialFromHand:(d,p,c)=>urPool(d,p).some(machine)&&urPool(d,p).some(x=>x!==c&&type(x,"Beast-Warrior")),
    specialCost:async(d,p,c)=>{
      for(const t of ["Machine","Beast-Warrior"]){
        const x=await pick(d,p,urPool(d,p),m=>m!==c&&type(m,t),"Banish a "+t+".");
        if(!x)return false;await d.banish(x,"cost");
      }
    }});
  define("Angel O1",{specialFromHand:(d,p)=>ready(d,p,"angel")&&d.players[p].hand.some(c=>C.level(c.no)>=7),
    specialCost:async(d,p)=>{const c=await pick(d,p,d.players[p].hand,m=>C.level(m.no)>=7,"Reveal a monster.");if(!c)return false;
      await D.REST.show(d,1-p,"Revealed",[c]);return mark(d,p,"angel");},extraTribute:true});
  define("Angel O7",{angelLock:true});
  define("Dreadscythe Harvester",{ignition:{repeatable:true,can:(d,l)=>d.tributable(l.p).some(z=>H.isType(d,z,"Insect")),
    cost:(d,l)=>tribute(d,l.p,z=>H.isType(d,z,"Insect")),resolve:(d,l)=>d.addTemp(l.zone,{atk:500})}});
  define("Summoner Monk",{cannotTribute:true,onSummon:(d,z,p,h)=>h!=="special"&&d.changePosition(z,true),
    ignition:once((d,{p})=>room(d,p)&&d.players[p].hand.some(spell)&&d.players[p].deck.some(c=>C.level(c.no)===4),
      async(d,{p})=>{const z=await call(d,p,d.players[p].deck,c=>C.level(c.no)===4);if(z)z.data.cannotAttackTurn=d.turn;},
      (d,l)=>discard(d,l.p,spell))});
  define("Dark Red Enchanter",{
    onSummon:(d,z,p,h)=>{if(h==="normal")z.counters.spell=2;},
    onEvent:(d,z,p,e)=>{if(e.type==="activated"&&spell(e.card)&&["hand","field"].includes(e.from)){
      const resolve=e.link.resolve;e.link.resolve=async(d,l)=>{await resolve(d,l);if(d.locate(z)&&d.live(z))z.counters.spell=(z.counters.spell||0)+1;};
    }},
    selfStats:(d,z)=>({atk:300*(z.counters.spell||0)}),
    ignition:once((d,l)=>l.zone.counters.spell>=2&&d.players[1-l.p].hand.length,async(d,{p})=>{
      const h=d.players[1-p].hand;if(h.length)await d.discard(1-p,h[Math.floor(d.rng()*h.length)],"effect");
    },(d,l)=>{l.zone.counters.spell-=2;})});
  define("Gaap the Divine Soldier",{gaap:true,negatesFlips:true,
    ignition:once((d,l)=>d.players[l.p].hand.some(c=>type(c,"Fiend")),async(d,{p,zone:z})=>{
      const list=d.players[p].hand.filter(c=>type(c,"Fiend"));
      const cs=await d.pickCards(p,"Reveal Fiends.",list,null,{count:list.length,min:1});
      if(cs?.length){await D.REST.show(d,1-p,"Revealed",cs);await d.addTemp(z,{atk:cs.length*300});}
    })});
  define("White-Horned Dragon",{onSummon:async(d,z,p,h)=>{
    if(h==="flip")return;
    const cs=await d.pickCards(p,"Banish up to 5 Spells.",d.players[1-p].grave,spell,{count:5,min:1});
    for(const c of cs||[])await d.banish(c,"effect");
    if(cs?.length)await gain(d,z,{atk:300*cs.length});
  }});
  define("Necroface",{onSummon:async(d,z,p,h)=>{
    if(h!=="normal")return;
    let n=0;
    for(const pl of d.players)for(const c of pl.banished.slice()){await d.toDeck(c,"shuffle","effect");if(pl.deck.includes(c))n++;}
    await gain(d,z,{atk:100*n});
  },whenBanished:async d=>{const lists=d.players.map(pl=>pl.deck.slice(0,5));for(const list of lists)for(const c of list)
    if(d.players[c.owner].deck.includes(c))await d.banish(c,"effect");}});
  define("Mosaic Manticore",{afterTribute:(d,z,p,list)=>{if(z.faceUp)z.data.mosaic=list.map(m=>m.card);},
    standby:async(d,z,p)=>{if(p!==d.turnPlayer||!z.data.mosaic)return;
      const cs=z.data.mosaic;delete z.data.mosaic;
      for(const c of cs)if(d.players[p].grave.includes(c)){const m=await summon(d,p,c,{negate:true});if(m)m.data.cannotAttack=true;}
    }});

  // Machina, Engine Tokens and their support.
  const parts=["Machina Soldier","Machina Sniper","Machina Defender"];
  const squad=list=>parts.map(n=>list.find(c=>is(c,n)));
  const machina=c=>/^Machina /.test(C.name(c.no));
  define("Commander Covington",{ignition:{
    can:(d,{p})=>squad(H.up(d,p).map(z=>z.card)).every(Boolean)&&deckAndHand(d,p).some(c=>is(c,"Machina Force")),
    cost:async(d,{p})=>{for(const c of squad(H.up(d,p).map(z=>z.card)))await d.sendToGrave(c,"cost");},
    resolve:(d,{p})=>summon(d,p,deckAndHand(d,p).find(c=>is(c,"Machina Force")),{byRule:true})
  }});
  define("Machina Force",{specialOnly:true,namedSummonOnly:true,attackCost:1000,ignition:{
    can:(d,{p})=>squad(d.players[p].grave).every(Boolean)&&d.monsters(p).length<=3,
    cost:async(d,l)=>{l.data.parts=squad(d.players[l.p].grave);await d.sendToGrave(l.card,"cost");},
    resolve:async(d,l)=>{for(const c of l.data.parts)if(d.players[l.p].grave.includes(c))await summon(d,l.p,c);}
  }});
  define("Machina Sniper",{globalAttackProtection:true,protectsFromAttack:(d,s,p,z)=>z.faceUp&&machina(z.card)&&z.card.no!==s.card.no});
  define("Machina Defender",{flip:(d,l)=>search(d,l.p,c=>is(c,"Commander Covington"))});
  define("Machina Soldier",{onSummon:async(d,z,p,h)=>{
    const f=c=>machina(c)&&c.no!==z.card.no&&!is(c,"Machina Force");
    if(h==="normal"&&d.monsters(p).length===1&&d.players[p].hand.some(f)&&await d.yesNo(p,"Summon a Machina?"))await call(d,p,d.players[p].hand,f);
  }});
  const priest=D.effectOf(N("Asura Priest"));
  define("Machine Lord Ur",{battleDamage:noDamage,onEvent:priest.onEvent,attacks:(d,z,p)=>z.data.directAttackTurn===d.turn?1:priest.attacks(d,z,p)});
  define("Fiendish Engine Omega",{engine:true,ignition:once(()=>true,async(d,l)=>{l.zone.data.overload=d.turn;await d.addTemp(l.zone,{atk:1000});}),
    endPhase:async(d,z,p)=>{if(d.turnPlayer===p&&room(d,p))await engine(d,p);if(z.data.overload===d.turn)await d.destroy(z,"effect");}});
  define("Motor Shell",{engine:true,onToGrave:async(d,c,p,f)=>{
    if(f?.zone<5&&room(d,p)&&await use(d,p,"shell","Summon an Engine Token?"))await engine(d,p);
  }});
  define("Motor Frenzy",{engine:true,triggerEvent:true,onEvent:async(d,z,p,e)=>{
    if(e.p!==p||!["summoned","special-summoned"].includes(e.type)||!e.zone.faceUp||!(z===e.zone||H.isType(d,e.zone,"Machine")))return;
    if(await use(d,p,"frenzy","Boost "+d.name(e.card)+" and lock its position?")){
      const until=untilOpponent(d,p);e.zone.data.motorLock=until;await gain(d,e.zone,{atk:Math.floor((e.card.token?.def??C.def(e.card.no))/2)},until);
    }
  },onToGrave:async(d,c,p,f)=>{
    if(f?.z?.data.tributes&&d.monsters(p).length<=3&&await use(d,p,"frenzyTokens","Summon two Engine Tokens?")){await engine(d,p);await engine(d,p);}
  }});
  const normals=(d,p,f)=>d.mainActions(p).filter(o=>o.act==="summon"&&f(o.card));
  async function extraNormal(d,p,f){
    const pl=d.players[p],old=pl.normalSummoned;
    pl.normalSummoned=false;
    try{
      const o=await d.choose(p,"Normal Summon which monster?",normals(d,p,f));
      if(o)await d.doAction(p,o);
    }finally{pl.normalSummoned=old;}
  }
  define("Motor Kaiser",{engine:true,handActivate:onceCard("kaiser",(d,{p})=>{
    const pl=d.players[p];
    return !pl.flags.noNormalSummon&&pl.flags.noSummonTurn!==d.turn&&pl.hand.some(c=>{
      if(!darkMachine(c)||D.effectOf(c.no)?.specialOnly||C.kind(c.no)==="ritual")return false;
      const n=D.tributesFor(c.no,D.effectOf(c.no));
      return n?d.summonTributes(p).length>=n&&d.tributeLimit(p)>=n:room(d,p);
    });
  },async(d,l)=>{
    await D.REST.show(d,1-l.p,"Motor Kaiser",[l.card]);await extraNormal(d,l.p,darkMachine);
  }),ignition:{...onceCard("kaiserToken",()=>true,async(d,l)=>{
    const z=H.t(d,l);if(z&&await d.destroy(z,"effect")&&room(d,l.p)&&await d.yesNo(l.p,"Summon an Engine Token?"))await engine(d,l.p);
  }),target:target((d,z,q,p)=>p===q)}});
  define("Powered Crawler",{mustBattle:true,onSummon:async(d,z,p,h)=>{
    const list=H.up(d,1-p).filter(m=>d.atkOf(m)<d.atkOf(z));
    if(h!=="flip"&&list.length&&await use(d,p,"crawler","Destroy a weaker monster?"))await d.destroy(await zone(d,p,list),"effect");
  }});
  const engines=c=>D.effectOf(c.no)?.engine;
  define("Two-for-One Repair Job",{activate:onceCard("repair",(d,{p})=>room(d,p)&&d.players[p].grave.some(darkMachine)&&deckAndHand(d,p).concat(d.players[p].grave).some(engines),
    (d,{p})=>call(d,p,deckAndHand(d,p).concat(d.players[p].grave),engines),
    async(d,{p})=>d.banish(await pick(d,p,d.players[p].grave,darkMachine,"Banish a DARK Machine."),"cost")),
    inGrave:async(d,c,p,e)=>{
      if(e.type==="sent-to-grave"&&e.from?.p===p&&e.from.zone<5&&e.from.z.faceUp&&darkMachine(e.card)&&e.why!=="battle"&&!d.inDamageStep&&room(d,p)&&await use(d,p,"repair","Banish Repair Job to summon an Engine Token?")){
        await d.banish(c,"cost");await engine(d,p);
      }
    }});
  const destroyed=["destroyed","battle-destroyed"];
  const lost=(l)=>l.event.p===l.p&&mon(l.event.card);
  define("Scrap Garage",{activate:{when:destroyed,...onceCard("garage",(d,l)=>lost(l)&&l.event.wasUp&&machine(l.event.card)&&room(d,l.p)&&d.players[l.p].grave.some(darkMachine),
    async(d,l)=>{for(const c of l.targets)if(d.players[l.p].grave.includes(c)){
      const m=await summon(d,l.p,c);if(m)await gain(d,m,{setAtk:0,setDef:0});
    }}),target:async(d,l)=>{l.targets=await d.pickCards(l.p,"Summon DARK Machines.",d.players[l.p].grave,darkMachine,{count:Math.min(3,5-d.monsters(l.p).length),min:1});return !!l.targets?.length;}},
    graveMain:{...onceCard("scrap",(d,{p})=>H.up(d,p).some(z=>machine(z.card)),(d,l)=>H.t(d,l)&&d.destroy(H.t(d,l),"effect"),(d,l)=>d.banish(l.card,"cost")),
      target:target((d,z,q,p)=>own(d,z,q,p)&&machine(z.card))}});

  // Puppet cards.
  const added=(e,p)=>e.type==="hand-gain"&&e.p!==p&&e.card&&mon(e.card);
  define("Puppet King",{watchHand:true,inHand:async(d,c,p,e)=>{
    if(added(e,p)&&room(d,p)&&await d.yesNo(p,"Summon Puppet King?")){
      const m=await summon(d,p,c);if(m)m.data.kingEnd=d.turn+(p===d.turnPlayer?2:1);
    }
  },endPhase:async(d,z)=>{if(z.data.kingEnd===d.turn)await d.destroy(z,"effect");}});
  define("Puppet Queen",{watchHand:true,inHand:async(d,c,p,e)=>{
    if(added(e,p)&&e.from?.pile==="deck"&&!d.inDamageStep&&room(d,p)&&await use(d,p,"queen","Summon Puppet Queen?"))await summon(d,p,c);
  },onSummon:async(d,z,p,h)=>{
    const f=c=>earth(c)&&C.level(c.no)===7;
    if(h!=="flip"&&room(d,p)&&both(d,p).some(f)&&await use(d,p,"queenCall","Summon a Level 7 EARTH Warrior?")){
      const m=await call(d,p,both(d,p),f);
      if(m&&is(m.card,"Puppet King"))for(const t of H.up(d,p))if(earth(t.card))await gain(d,t,{atk:1000},d.turn+1);
    }
  }});
  const pawnSearch=c=>earth(c)&&!is(c,"Puppet Pawn");
  define("Puppet Pawn",{directAttack:true,onBattleDamage:async(d,z,p)=>{
    if(d.players[p].deck.some(c=>is(c,"Promotion"))&&await use(d,p,"pawn","Search for Promotion?"))await search(d,p,c=>is(c,"Promotion"));
  },graveMain:onceCard("pawnGY",(d,{p})=>d.players[p].deck.some(pawnSearch),async(d,{p})=>{
    await search(d,p,pawnSearch);if(d.players[1-p].deck.some(mon)&&await d.yesNo(1-p,"Add a monster to your hand?"))await search(d,1-p,mon);
  },(d,l)=>d.banish(l.card,"cost"))});
  define("Puppet Rook",{rook:true,triggerEvent:true,onSummon:async(d,z,p,h)=>{
    if(h!=="normal"||!d.players[p].deck.some(earth)||!await d.yesNo(p,"Defend and send an EARTH Warrior to the GY?"))return;
    await d.changePosition(z,true);if(z.defense)await d.sendToGrave(await pick(d,p,d.players[p].deck,earth),"effect");
  },onEvent:async(d,z,p,e)=>{
    const f=c=>earth(c)&&C.level(c.no)>=6;
    if(e.type!=="attack"||d.attack?.target!==z||z.data.rook===d.turn||!d.players[p].grave.some(f)||!await d.yesNo(p,"Redirect this attack?"))return;
    const c=await pick(d,p,d.players[p].grave,f);z.data.rook=d.turn;await d.sendToGrave(z.card,"effect");
    const m=await summon(d,p,c);if(m&&d.attack)d.attack.target=m;
  }});
  const highWarrior=c=>earth(c)&&C.level(c.no)>=4;
  define("Promotion",{activate:{...onceCard("promotion",(d,{p})=>H.up(d,p).some(z=>earth(z.card)&&d.stats(z).level<=3)&&d.players[p].deck.some(highWarrior),async(d,l)=>{
    const m=H.t(d,l);if(!m)return;
    await d.sendToGrave(m.card,"effect");if(!d.players[m.card.owner].grave.includes(m.card))return;
    const t=await call(d,l.p,d.players[l.p].deck,highWarrior),n=100*d.players[1-l.p].grave.length;
    if(t&&H.up(d,l.p).some(z=>earth(z.card)&&C.name(z.card.no).includes("Puppet")))await gain(d,t,{atk:n,def:n});
  }),target:target((d,z,q,p)=>own(d,z,q,p)&&earth(z.card)&&d.stats(z).level<=3)}});

  // Reactions from hidden zones are optional unless the printing requires them.
  define("Gorz the Emissary of Darkness",{inHand:async(d,c,p,e)=>{
    if(e.type!=="lp-damage"||e.p!==p||!e.amount||e.source!==1-p||d.allZones(p).length||!await d.yesNo(p,"Summon Gorz?"))return;
    if(!d.allZones(p).length&&await summon(d,p,c)){
      if(e.why==="battle")await tok(d,p,"Emissary of Darkness Token","Fairy","LIGHT",7,e.amount);
      else await d.damage(1-p,e.amount,"effect");
    }
  }});
  const baboon=async(d,c,p,e)=>{
    if(e.type!=="destroyed"||e.p!==p||!e.wasUp||d.inDamageStep||e.destroyedStats?.type!==T("Beast"))return;
    // A simultaneous destruction gives one activation per player, even with
    // copies in both locations. A Baboon destroyed in that group isn't waiting.
    const group=d.destroyBatch?.zones.some(z=>z.card===e.card)?d.destroyBatch:e;
    if(group.baboonUsers?.has(p)||!d.players[p].grave.includes(e.card)||
        !(d.players[p].hand.includes(c)||e.graveTriggers?.includes(c)))return;
    if(room(d,p)&&d.players[p].lp>1000&&await d.yesNo(p,"Pay 1000 LP to summon Green Baboon?")){
      (group.baboonUsers??=new Set()).add(p);
      await d.payLp(p,1000);await summon(d,p,c);
    }
  };
  define("Green Baboon, Defender of the Forest",{waitForDestruction:true,inHand:baboon,inGrave:baboon});
  define("Zeta Reticulant",{freesZone:true,specialFromHand:(d,p)=>d.tributable(p).some(z=>z.card.token?.name==="Eva Token"),
    specialCost:(d,p)=>tribute(d,p,z=>z.card.token?.name==="Eva Token"),
    inGrave:async(d,c,p,e)=>{if(e.type==="banished"&&e.from?.zone<5&&e.from.p!==p&&room(d,p))await tok(d,p,"Eva Token","Fiend","DARK",2,500);}});
  define("Assault Lion",{lion:true,battleDamage:(d,z,p,r,n,dealer,other)=>dealer&&other&&r!==p?{n:n*2}:null,
    inGrave:async(d,c,p,e)=>{
      if(!["summoned","special-summoned"].includes(e.type)||e.p!==p||d.inDamageStep||!H.isType(d,e.zone,"Beast-Warrior")||!await use(d,p,"lion","Recover Assault Lion?"))return;
      await d.toHand(c);
      if(!await d.yesNo(p,"Tribute Summon Assault Lion now?"))return;
      await extraNormal(d,p,m=>m===c);
      const z=d.zoneOf(c)?.z;if(z){z.data.banishOnLeave=true;await gain(d,z,{atk:500});}
    }});
  define("Guard Mantis",{specialFromHand:(d,p)=>ready(d,p,"guardMantis")&&d.players[p].lp>1000,
    specialCost:async(d,p)=>{await d.payLp(p,1000);return mark(d,p,"guardMantis");},
    afterSpecial:(d,z)=>{z.data.insectsOnly=true;},specialPosition:"defense",
    quick:{when:"any",...onceCard("guardMove",(d,l)=>d.turnPlayer!==l.p&&H.up(d,l.p).some(z=>H.isType(d,z,"Insect")),
      (d,l)=>{const z=H.t(d,l);if(z)return d.changePosition(z,!z.defense);}),target:target((d,z,q,p)=>p===q&&H.isType(d,z,"Insect"))}});
  define("Praying Mantis",{standby:async(d,z,p)=>{
    if(p===d.turnPlayer&&room(d,p)&&await use(d,p,"mantisBaby","Summon a Baby Mantis Token?"))await baby(d,p);
  },quick:{when:"attack",can:(d,l)=>l.event.p!==l.p&&l.zone.data.bounce!==d.turn&&back(d,l.p).length,
    cost:async(d,l)=>{l.zone.data.bounce=d.turn;const s=await zone(d,l.p,back(d,l.p),"Send which card to the GY?");await d.sendToGrave(s.card,"cost");},
    resolve:async(d,l)=>{if(d.locate(l.event.attacker))await d.toHand(l.event.attacker.card,"effect");}},
    graveMain:onceCard("mantisGY",(d,l)=>room(d,l.p),(d,l)=>baby(d,l.p),(d,l)=>d.banish(l.card,"cost"))});
  define("Tellus the Little Angel",{onToGrave:async(d,c,p,f)=>{
    if(f?.zone<5&&room(d,p)&&await use(d,p,"tellus","Summon a Tellus Wing Token?"))await wing(d,p);
  },graveMain:onceCard("tellusGY",(d,l)=>d.monsters(l.p).length<=3&&d.monsters(l.p).some(z=>z.card.token?.name==="Tellus Wing Token")&&d.players[l.p].hand.some(spell),
    async(d,{p})=>{await wing(d,p);await wing(d,p);mark(d,p,"onlyHand");},
    async(d,l)=>{const c=await pick(d,l.p,d.players[l.p].hand,spell);await d.banish(l.card,"cost");await d.banish(c,"cost");})});
  define("Tualatin",{inHand:async(d,c,p,e)=>{
    const start=d.players[p].flags.tualatinStart;
    if(e.type!=="battle-destroyed"||e.p!==p||p===d.turnPlayer||d.phase!=="battle"||!start?.includes(e.card)||start.length<2||
      !start.every(x=>x.battleLoss===d.turn&&d.players[p].grave.includes(x))||!room(d,p)||!await d.yesNo(p,"Summon Tualatin?"))return;
    const m=await summon(d,p,c);if(!m)return;
    const attributes=YUGIOH_CARDS.attributes;
    const a=await d.choose(p,"Forbid which Attribute?",attributes.slice(1));
    m.data.forbidAttr=attributes.indexOf(a);await H.destroyAll(d,H.up(d).filter(z=>d.stats(z).attribute===m.data.forbidAttr));
  }});
  define("Mutant Mindmaster",{triggerEvent:true,onEvent:async(d,z,p,e)=>{
    if(e.type!=="attack"||e.attacker!==z||!room(d,p))return;
    const list=H.up(d,1-p).filter(m=>!m.defense);
    if(!list.length||!await d.yesNo(p,"Take control of an attacker instead?"))return;
    const m=await zone(d,p,list);if(!await d.takeControl(m,p))return;
    m.data.rebellion=1-p;H.negateAttack(d);
    const targets=d.monsters(1-p).filter(t=>d.canBeAttacked(t,1-p,m));
    if(targets.length){const attack=d.attack;await d.attackWith(p,m,await zone(d,p,targets));d.attack=attack;}
  }});
  define("Cassimolar",{onSummon:async(d,z,p,h)=>{
    if(h!=="normal"||!H.up(d,1-p).length||!await d.yesNo(p,"Double a monster’s original ATK and destroy it next turn?"))return;
    const t=await zone(d,p,H.up(d,1-p)),atk=Math.max(0,C.atk(t.card.no));
    await gain(d,t,{atk});t.data.cassimolar={turn:d.turn+1,p,atk};
  },battleStart:true,quick:{when:"battle-start",can:(d,l)=>l.p!==d.turnPlayer&&["normal","set"].includes(l.zone.summonedBy)&&d.tributable(l.p).includes(l.zone),
    cost:(d,l)=>d.sendToGrave(l.card,"tribute"),resolve:(d,l)=>mark(d,l.p,"windTurn")}});
  define("Leraje the God of Archery",{onSummon:async(d,z,p,h)=>{
    const n=new Set(d.players[p].grave.filter(mon).map(c=>C.type(c.no))).size;
    if(h==="normal"&&n&&await d.yesNo(p,"Gain "+n*100+" ATK?"))await d.addTemp(z,{atk:100*n});
  },ignition:{...onceCard("leraje",(d,l)=>!l.zone.attackedThisTurn&&H.up(d).some(z=>z!==l.zone),async(d,l)=>{
    l.zone.data.cannotAttackTurn=d.turn;
    const z=H.t(d,l);if(!z||!d.locate(l.zone))return;
    const before=d.defOf(z);await gain(d,z,{def:-d.atkOf(l.zone)});if(before>0&&!d.defOf(z))await d.destroy(z,"effect");
  }),target:(d,l)=>H.target(d,l,"Weaken which monster?",z=>z.faceUp&&z!==l.zone,{area:"monster"})}});
  define("Thoroughbred Elf",{ignition:onceCard("elf",(d,l)=>d.players[l.p].deck.some(equip),
    (d,l)=>gain(d,l.zone,{atk:500},untilOpponent(d,l.p)),async(d,l)=>d.sendToGrave(await pick(d,l.p,d.players[l.p].deck,equip),"cost")),
    onDestroyByBattle:async(d,z,p)=>{
      const f=c=>attr(c,"LIGHT")&&type(c,"Spellcaster")&&C.level(c.no)<=4&&c.no!==z.card.no;
      if(!d.players[p].deck.some(f)||!await d.yesNo(p,"Take a LIGHT Spellcaster?"))return;
      const c=await pick(d,p,d.players[p].deck,f);
      if(room(d,p)&&await d.yesNo(p,"Special Summon it?"))await summon(d,p,c);else await d.toHand(c);
      D.shuffle(d,d.players[p].deck);
    }});
  const ruler=c=>attr(c,"DARK")&&C.level(c.no)>=7&&C.def(c.no)===2500;
  const counter=c=>trap(c)&&C.icon(c.no)===I.COUNTER;
  const retrieve=async(d,c,p)=>{
    if(d.players[p].grave.some(counter)&&await use(d,p,"bauTrap","Recover a Counter Trap?"))await d.toHand(await pick(d,p,d.players[p].grave,counter));
  };
  define("Bau the Black Dog Beast",{onSummon:async(d,z,p,h)=>{
    const f=c=>ruler(c)||is(c,"Stairway to the Underworld")||is(c,"Domain of the Dark Ruler");
    if(h!=="flip"&&d.players[p].deck.some(f)&&await use(d,p,"bau","Search for a Dark Ruler card?"))await search(d,p,f);
  },whenBanished:retrieve,onToGrave:(d,c,p,f,why)=>why==="tribute"&&retrieve(d,c,p)});
  define("Votis",{onSummon:async(d,z,p,h)=>{
    const deck=d.players[p].deck;if(h!=="normal"||deck.length<3||!await d.yesNo(p,"Excavate 3 cards?"))return;
    const cards=deck.slice(0,3);await D.REST.show(d,p,"Excavated cards",cards);
    const c=await d.pickCard(p,"Banish a monster to take another copy?",cards,x=>mon(x)&&deck.some(m=>m!==x&&m.no===x.no),{cancel:true});
    if(c){await d.banish(c,"effect");await search(d,p,m=>m.no===c.no);}
    D.shuffle(d,deck);
  },onToGrave:(d,c,p,f)=>{c.votis=f?.zone<5&&["normal","set"].includes(f.z.summonedBy)?d.turn:null;},
    graveEnd:async(d,c,p)=>{
      const deck=d.players[p].deck;if(c.votis!==d.turn||deck.length<3||!await d.yesNo(p,"Reorder your top three cards?"))return;
      const cards=deck.slice(0,3),order=[];
      while(cards.length){const x=await pick(d,p,cards,null,"Choose the next card.");order.push(x);cards.splice(cards.indexOf(x),1);}
      deck.splice(0,3,...order);
    }});

  // Toy monsters occupy back-row slots until sent to the graveyard.
  const box=(d,p)=>d.countOnField(N("Toy Box"),p);
  const toy=c=>D.effectOf(c.no)?.toy;
  const deploy=async(d,c,p,f)=>{
    if(f?.zone>=5&&!f.z.faceUp&&room(d,p)&&await use(d,p,"toy"+c.no,"Summon "+d.name(c)+"?"))await summon(d,p,c);
  };
  define("Toy Soldier",{toy:true,onToGrave:deploy,onSummon:async(d,z,p,h)=>{
    const f=c=>is(c,"Toy Box")||(box(d,p)&&attr(c,"LIGHT")&&C.level(c.no)===4);
    if(h!=="flip"&&d.players[p].deck.some(f)&&await use(d,p,"toySearch","Use Toy Soldier?"))await search(d,p,f);
  }});
  const tankPool=(d,p)=>d.players[p].hand.concat(box(d,p)?d.players[p].grave:[]).filter(c=>mon(c)&&C.level(c.no)<=6&&!is(c,"Toy Tank"));
  define("Toy Tank",{toy:true,onToGrave:deploy,ignition:onceCard("tank",(d,l)=>tankPool(d,l.p).length&&d.tributable(l.p).includes(l.zone),
    (d,l)=>call(d,l.p,tankPool(d,l.p),mon),(d,l)=>d.sendToGrave(l.card,"tribute"))});
  define("Toy Magician",{toy:true,onToGrave:(d,c,p,f,why)=>{
    c.toyReturn=f?.zone>=5&&!f.z.faceUp&&why==="destroyed"&&(d.effectLink||d.reactionSource)?.p===1-p?d.turn:null;
  },graveEnd:async(d,c,p)=>{if(c.toyReturn===d.turn)await summon(d,p,c);},
    onSummon:async(d,z,p,h)=>{
      if(h!=="flip")return;
      const list=await d.pickZones(p,"Destroy Spells or Traps.",()=>true,{area:"spell",count:d.countOnField(z.card.no)});
      await H.destroyAll(d,list);
    }});
  const toys=(d,p)=>deckAndHand(d,p).concat(d.players[p].grave,H.up(d,p).map(z=>z.card)).filter(toy);
  define("Toy Box",{activate:{resolve:()=>{}},ignition:once(()=>true,async(d,{p})=>{
    const n=Math.min(2,5-back(d,p).length);
    if(n&&toys(d,p).length&&await d.yesNo(p,"Set Toy monsters?")){
      const cs=await d.pickCards(p,"Set up to two Toys.",toys(d,p),null,{min:1,count:n});
      for(const c of cs)await set(d,p,c);
    }else await H.destroyAll(d,await d.pickZones(p,"Destroy up to two cards.",z=>back(d,p).includes(z),{min:1,count:2}));
  }),onEvent:async(d,z,p,e)=>{
    if(e.type!=="attack"||e.p===p||z.data.toyTurn===d.turn)return;
    const list=d.allZones(p).filter(m=>!m.faceUp);
    if(list.length&&await d.yesNo(p,"Send a Set card to destroy the attacker?")){
      z.data.toyTurn=d.turn;await d.sendToGrave((await zone(d,p,list,"Send which Set card?")).card,"cost");await d.destroy(e.attacker,"effect");
    }
  }});
  define("Learning Elf",{onSummon:async(d,z,p,h)=>{
    if(h!=="flip"&&d.freeSpellZone(p)>=0&&d.players[p].deck.some(equipTrap)&&await use(d,p,"elfSet","Set an Equip Trap?"))await set(d,p,await pick(d,p,d.players[p].deck,equipTrap));
  },onToGrave:async(d,c,p,f)=>{if(f?.zone!=null&&await use(d,p,"elfDraw","Draw a card?"))await d.drawCards(p,1);}});
  define("Mirror Barrier",{destroyedSet:true,equip:true,activate:{when:["main","any"],stays:true,can:(d,l)=>H.up(d,l.p).length,target:target(own),
    resolve:(d,l)=>{const z=H.t(d,l);if(z)return d.equip(l.zone,z,null);}},
    onDestroyed:async(d,z,p)=>{if(await use(d,p,"mirrorSearch","Search for Armament Reincarnation?"))await search(d,p,c=>is(c,"Armament Reincarnation"));},
    mirrorBarrier:true});
  const gears=c=>equip(c)||equipTrap(c);
  define("Armament Reincarnation",{activate:{can:(d,{p})=>room(d,p)&&d.players[p].grave.some(gears),
    resolve:async(d,{p})=>{
      const gy=d.players[p].grave,n=Math.min(gy.filter(gears).length,5-d.monsters(p).length);
      for(let i=0;i<n;i++){
        if(i&&!await d.yesNo(p,"Summon another Token?"))break;
        if(!await tok(d,p,"Armament Reincarnation Token","Warrior","LIGHT",1,500))break;
      }
      if(await d.yesNo(p,"Destroy your back row and Set equipment?")){
        await H.destroyAll(d,back(d,p));
        while(d.freeSpellZone(p)>=0&&gy.some(gears))await set(d,p,await pick(d,p,gy,gears,"Set equipment."),true);
      }
      mark(d,p,"noSpecialTurn");mark(d,p,"armament");
    }}});
  const gyEquips=d=>d.players.flatMap(pl=>pl.grave.filter(equip));
  define("Arms Regeneration",{activate:{when:["main","any","before-damage"],...onceCard("arms",(d,{p})=>H.up(d,p).length||(!d.inDamageStep&&gyEquips(d).length&&back(d,p).length<5),
    async(d,l)=>{
      const c=l.targets[0],p=l.p;
      if(c?.card){if(d.locate(c))await d.addTemp(c,{atk:800},l.card);return;}
      if(!c||!gyEquips(d).includes(c)||d.freeSpellZone(p)<0)return;
      const e=D.effectOf(c.no),list=H.up(d,p).filter(z=>e?.equipOk?.(d,z,p));
      const s=await set(d,p,c);
      if(s&&list.length&&await d.yesNo(p,"Equip it immediately?")){
        s.faceUp=true;await e.activate.resolve(d,{p,zone:s,card:c,targets:[await zone(d,p,list)],data:{}});
      }
    }),target:async(d,l)=>{
      if(!d.inDamageStep&&gyEquips(d).length&&d.freeSpellZone(l.p)>=0&&(!H.up(d,l.p).length||await d.yesNo(l.p,"Recover an Equip Spell?"))){
        l.targets=[await pick(d,l.p,gyEquips(d),equip)];return true;
      }
      return target(own)(d,l);
    }}});
  define("Power Connection",{activate:{...onceCard("connection",(d,l)=>H.up(d,l.p).length,async(d,l)=>{
    for(const z of l.targets)if(d.locate(z)&&z.faceUp)await d.addTemp(z,{atk:500*l.targets.length},l.card);
  }),target:async(d,l)=>{
    if(!await target(own)(d,l))return false;
    const first=l.targets[0],more=H.up(d,l.p).filter(z=>z!==first&&d.stats(z).type===d.stats(first).type);
    if(more.length&&await d.yesNo(l.p,"Include other monsters of that Type?"))l.targets.push(...await d.pickZones(l.p,"Choose more targets.",z=>more.includes(z),{count:more.length,min:1}));
    return true;
  }},graveMain:onceCard("recoverConnection",(d,l)=>!ready(d,l.p,"armament"),(d,l)=>d.toHand(l.card))});
  const dragon=c=>type(c,"Dragon")&&C.atk(c.no)>=3000&&C.def(c.no)<=2500;
  const takeTwo=async(d,p,f)=>{
    const deck=d.players[p].deck,cs=await d.pickCards(p,"Add up to two cards.",deck,f,{min:1,count:2});
    for(const c of cs||[])await d.toHand(c);D.shuffle(d,deck);
  };
  define("The Melody of Awakening Dragon",{activate:{can:(d,l)=>d.players[l.p].hand.some(c=>c!==l.card)&&d.players[l.p].deck.some(dragon),
    cost:(d,l)=>discard(d,l.p,()=>true),resolve:(d,l)=>takeTwo(d,l.p,dragon)}});
  define("Stairway to the Underworld",{activate:{when:["attack","chain"],...onceCard("stair",(d,l)=>d.players[l.p].deck.some(ruler)&&
    (l.last?l.last.p!==l.p&&mon(l.last.card):l.event.p!==l.p),(d,l)=>takeTwo(d,l.p,ruler))},
    graveQuick:{speed:2,when:destroyed,...onceCard("stairGY",(d,l)=>lost(l)&&l.event.wasUp&&attr(l.event.card,"DARK")&&H.up(d,1-l.p).length,
      (d,l)=>{const m=H.t(d,l);if(m)m.negated=true;},(d,l)=>d.banish(l.card,"cost")),target:target((d,z,q,p)=>z.faceUp&&p!==q)}});
  define("Domain of the Dark Ruler",{freshTrap:(d,p)=>!d.monsters(p).length,activate:{when:"chain",...onceCard("domain",(d,l)=>l.last.p!==l.p&&!l.last.protectedEffect&&!mon(l.last.card)&&
    H.up(d,l.p).map(z=>z.card).concat(d.players[l.p].grave).some(ruler),async(d,l)=>{
      l.prev.negated=true;
      if(l.prev.zone&&await d.destroy(l.prev.zone,"negated")&&l.p===d.turnPlayer&&await d.yesNo(l.p,"Block Spells and Traps this turn?"))d.flags.arrows=d.turn;
    })}});
  define("Battlefield Tragedy",{activate:{resolve:()=>{}},ignition:onceCard("tragedy",(d,l)=>d.phase==="main2"&&d.flags.clash!==d.turn&&
    d.players[l.p].hand.length&&d.freeSpellZone(l.p)>=0&&d.players[l.p].deck.some(c=>c.no===l.card.no),
    (d,l)=>set(d,l.p,d.players[l.p].deck.find(c=>c.no===l.card.no)),(d,l)=>discard(d,l.p,()=>true)),
    endPhase:async d=>{if(d.flags.clash===d.turn)for(const c of d.players[d.turnPlayer].deck.slice(0,5))await d.sendToGrave(c,"effect");}});
  define("Shattered Axe",{activate:{when:["main","any"],can:d=>H.up(d).length,target:target((d,z)=>z.faceUp),
    resolve:(d,l)=>{l.zone.data.axe=H.t(d,l);}},
    standby:(d,z,p)=>{if(p===d.turnPlayer&&d.locate(z.data.axe)&&z.data.axe.faceUp)return gain(d,z.data.axe,{atk:-500});},
    onEvent:(d,z,p,e)=>{if(destroyed.includes(e.type)&&e.card===z.data.axe?.card)return d.destroy(z,"effect");}});
  define("Card of Last Will",{watchZero:true,activate:{when:"atk-zero",can:(d,l)=>l.p===l.event.p,resolve:(d,l)=>d.drawCards(l.p,5)}});

  define("Intruder Alarm - Yellow Alert",{activate:{when:"attack",...onceCard("alarm",(d,l)=>l.event.p!==l.p&&room(d,l.p)&&d.players[l.p].hand.some(mon),
    async(d,{p})=>{const z=await call(d,p,d.players[p].hand,mon);if(z)z.data.alarm=d.turn;})}});
  // Only offer a material if the outstanding Levels still fit the remaining slots.
  function fills(pool,n,slots){
    if(!n)return true;
    if(n<0||slots<=0)return false;
    const sums=new Map([[0,0]]);
    for(const c of pool)for(const [s,k] of [...sums]){
      const v=s+C.level(c.no);
      if(k>=slots||v>n)continue;
      if(v===n)return true;
      sums.set(v,Math.min(sums.get(v)??Infinity,k+1));
    }
    return false;
  }
  const wallMonster=c=>mon(c)&&!D.summonRule(c.no)&&!D.effectOf(c.no)?.noSpecial;
  define("Level Resist Wall",{activate:{when:destroyed,...onceCard("levelWall",(d,l)=>lost(l)&&(l.event.type==="battle-destroyed"||l.event.source===1-l.p)&&
      d.players[l.p].grave.includes(l.event.card)&&fills(d.players[l.p].deck.filter(wallMonster),C.level(l.event.card.no),5-d.monsters(l.p).length),
    async(d,l)=>{
      const p=l.p;if(!d.players[p].grave.includes(l.targets[0]))return;
      let n=C.level(l.targets[0].no);
      const list=d.players[p].deck.filter(wallMonster),chosen=[];
      while(n>0){
        const left=4-d.monsters(p).length-chosen.length;
        const c=await pick(d,p,list,x=>fills(list.filter(y=>x!==y),n-C.level(x.no),left),"Choose Levels totaling "+n+".");
        if(!c)return;
        chosen.push(c);n-=C.level(c.no);list.splice(list.indexOf(c),1);
      }
      for(const c of chosen)await summon(d,p,c,{position:"defense",defense:true,negate:true});
      D.shuffle(d,d.players[p].deck);
    }),target:(d,l)=>{l.targets=[l.event.card];return true;}}});
  define("The Selection",{watchSummon:true,activate:{when:"summon-attempt",
    can:(d,l)=>d.players[l.p].lp>1000&&H.up(d).some(z=>z!==l.event.zone&&d.stats(z).type===d.stats(l.event.zone).type),
    cost:(d,l)=>d.payLp(l.p,1000),resolve:async(d,l)=>{l.event.cancelled=true;await d.destroy(l.event.zone,"negated");}}});
  const copyable=(d,l,c)=>{
    if(!trap(c)||C.icon(c.no)||is(c,"Trap of Darkness"))return false;
    const a=D.effectOf(c.no)?.activate;
    return !!a&&d.canActivate(l.p,c,a,{event:l.event,last:l.last,zone:l.zone});
  };
  define("Trap of Darkness",{activate:{when:["main","any",...destroyed,"before-damage","battle-loss","atk-zero"],
    can:(d,l)=>d.players[l.p].lp>1000&&d.players[l.p].lp<=3000&&d.players[l.p].grave.some(c=>copyable(d,l,c)),
    cost:(d,l)=>d.payLp(l.p,1000),target:async(d,l)=>{
      const c=await pick(d,l.p,d.players[l.p].grave,x=>copyable(d,{...l,last:l.prev},x),"Copy which Trap?");
      if(!c)return false;
      l.data.copy=c;
      const a=D.effectOf(c.no).activate;
      if(a.target&&await a.target(d,l)===false)return false;
      l.targets.push(c);return true;
    },resolve:async(d,l)=>{
      const c=l.data.copy;if(!d.players[l.p].grave.includes(c))return;
      const a=D.effectOf(c.no).activate;
      await a.resolve(d,{...l,targets:l.targets.filter(t=>t!==c)});
      if(d.players[l.p].grave.includes(c))await d.banish(c,"effect");
    }}});
  const divine=z=>!z.data.evolved&&(type(z.card,"Divine-Beast")||["The Wicked Avatar","The Wicked Dreadroot","The Wicked Eraser"].some(n=>is(z.card,n)));
  define("Divine Evolution",{activate:{unanswerable:true,unnegatable:true,can:(d,{p})=>H.up(d,p).some(divine),
    resolve:async(d,{p})=>{const z=await zone(d,p,H.up(d,p).filter(divine));if(z){z.data.evolved=true;await gain(d,z,{atk:1000,def:1000});}}}});

  const joker=N("Arcana Knight Joker"),knight=N("Gilti-Gearfried the Magical Steel Knight");
  const knights=["Queen's Knight","Jack's Knight","King's Knight"].map(N);
  const baseFusion=D.fusionsFrom;
  D.fusionsFrom=function(d,p,pool,filter){
    const out=baseFusion(d,p,pool,filter);
    for(const fusion of d.players[p].fusion){
      if(filter&&!filter(fusion))continue;
      if(fusion.no===joker){
        const materials=knights.map(n=>pool.find(c=>c.no===n));
        if(materials.every(Boolean))out.push({fusion,materials});
      }else if(fusion.no===knight){
        const warriors=pool.filter(c=>type(c,"Warrior"));
        if(warriors.some(c=>C.attribute(c.no)!==C.attribute(warriors[0].no)))out.push({fusion,warriors,materials:[warriors[0],warriors.find(c=>C.attribute(c.no)!==C.attribute(warriors[0].no))]});
      }
    }
    return out;
  };
  const materials=D.fusionMaterials;
  D.fusionMaterials=async(d,p,x)=>{
    if(!x.warriors)return materials(d,p,x);
    const a=await pick(d,p,x.warriors,mon,"Choose a Warrior.");
    const b=await pick(d,p,x.warriors,c=>C.attribute(c.no)!==C.attribute(a.no),"Choose another Attribute.");
    x.fusion.fieldFusion=[a,b].every(c=>d.zoneOf(c)?.i<5);
    return [a,b];
  };
  const category=c=>mon(c)?mon:spell(c)?spell:trap;
  const guard=(arcana)=>({when:"chain",allowOwnChain:true,
    can:(d,l)=>l.zone.data.guard!==d.turn&&!l.last.protectedEffect&&l.last.targets?.includes(l.zone)&&(!arcana||d.players[l.p].hand.some(category(l.last.card))),
    cost:async(d,l)=>{l.zone.data.guard=d.turn;return !arcana||discard(d,l.p,category(l.prev.card));},
    resolve:async(d,l)=>{l.prev.negated=true;if(!arcana){
      const z=await zone(d,l.p,d.allZones(0).concat(d.allZones(1)),"Destroy which card?");if(z)await d.destroy(z,"effect");
    }}});
  define(joker,{quick:guard(true)});
  define(knight,{quick:guard(false),onSummon:(d,z)=>{z.data.twice=z.summonedBy==="fusion"&&z.card.fieldFusion;delete z.card.fieldFusion;},
    attacks:(d,z)=>z.data.twice?2:1,battleAsk:async(d,z,p)=>{
      const gy=d.players[p].grave;
      if(z.data.gear===d.turn||!gy.some(spell)||!await d.yesNo(p,"Banish a Spell to gain ATK?"))return;
      z.data.gear=d.turn;await d.banish(await pick(d,p,gy,spell),"cost");await d.addTemp(z,{atk:Math.floor(d.defOf(z)/2)});
    }});
  // Yu-Gi-Oh! R. Hooks called by duel-engine are scoped to their duel/zone.
  {
    const up=d=>[...H.up(d,0),...H.up(d,1)],all=d=>[...d.monsters(0),...d.monsters(1)];
    const any=()=>true,half=n=>Math.floor(n/2),free=(d,p)=>d.players[p].zones.slice(0,5).filter((z,i)=>!z&&!d.closed(p,i)).length;
    const level=(d,z)=>d.stats(z).level,alive=(d,z)=>z&&d.locate(z)?.i<5;
    const basic=c=>mon(c)&&!D.summonRule(c.no)&&!D.effectOf(c.no)?.noSpecial;
    const rev=c=>mon(c)&&(!D.summonRule(c.no)||c.proper)&&!D.effectOf(c.no)?.noSpecial;
    const equips=(d,z)=>z.links.filter(l=>l.kind==="equip"&&d.locate(l.from));
    const equipment=d=>up(d).flatMap(z=>equips(d,z).map(l=>l.from)).filter(e=>e.equippedTo);
    const turn=["main","any"],summons=["summoned","special-summoned","flip-summoned"];
    const battle=(d,p)=>d.phase==="battle"&&p!==d.turnPlayer;
    const activate=(name,can,resolve,when,extra={})=>define(name,{activate:{when,can,resolve,...extra}});
    const attack=(name,can,resolve)=>activate(name,(d,l)=>d.attack&&d.attack.p!==l.p&&can(d,l,d.attack),
      (d,l)=>d.attack&&resolve(d,l,d.attack),"attack");
    const single=(name,filter,resolve,when)=>activate(name,(d,l)=>up(d).some(z=>filter(d,z,l.p)),
      (d,l)=>{const z=H.t(d,l);if(z&&z.faceUp)return resolve(d,z,l);},when,{target:target((d,z,q,p)=>z.faceUp&&filter(d,z,p))});
    const field=(name,can,def)=>define(name,{activate:{can,resolve:()=>{}},...def});
    const hit=async(d,z,n)=>{
      if(!alive(d,z)||n<=0)return;
      // Like Dark Jeroid, leave a persistent modifier on this field instance.
      await gain(d,z,{atk:-n});
    };
    const token=(d,z)=>{
      const copyNo=z.card.token?.copyNo||z.card.no;
      // Start continuous stat effects from base values, so e.g. Seraphim
      // Gardna counts the Fairies on the field exactly once.
      const stats={...d.stats(z),name:d.name(z.card),copyNo};
      if(D.effectOf(copyNo)?.selfStats)Object.assign(stats,{atk:C.atk(copyNo),def:C.def(copyNo),level:C.level(copyNo)});
      return stats;
    };
    const changeTarget=(d,z)=>{if(d.attack){d.attack.target=z;d.attack.redirected=!!z;}};
    const halves=async(d,l)=>{await d.payLp(l.p,half(d.players[l.p].lp));return true;};

    // Life Stars belong to the monster while this particular field is active.
    const stars=(d,z)=>{z.data.cosmos=d.liveWith("cosmos");z.counters.life=level(d,z);};
    const transfer=async(d,p,n,except)=>{
      const list=up(d).filter(m=>m!==except);
      if(!n||!list.length||!d.liveWith("cosmos"))return;
      const m=await zone(d,p,list,"Give Life Stars to which monster?");
      if(m)m.counters.life=(m.counters.life||0)+n;
    };
    define("Cosmic Space",{cosmos:true,activate:{resolve:d=>up(d).forEach(z=>stars(d,z))},
      onEvent:(d,z,p,e)=>{if((summons.includes(e.type)||e.type==="turned-up")&&e.zone.faceUp)stars(d,e.zone);},
      endPhase:async(d,z)=>{
        for(const m of up(d)){
          if(m.data.cosmos!==z)stars(d,m);
          if(--m.counters.life<=0)await d.destroy(m,"effect");
        }
      },onLeave:(d,z)=>{for(const m of all(d))if(m.data.cosmos===z){delete m.data.cosmos;delete m.counters.life;}}});
    define("Eva Epsilon",{onToGrave:async(d,c,p,f)=>{
      const n=f?.z?.counters.life;
      if(n&&d.liveWith("cosmos")&&up(d).length&&await d.yesNo(p,"Transfer Life Stars?"))await transfer(d,p,n);
    }});
    define("Lyra the Giver",{ignition:{
      can:(d,l)=>l.zone.counters.life>0&&up(d).length>1&&d.tributable(l.p).includes(l.zone),
      cost:async(d,l)=>{l.data.life=l.zone.counters.life;await d.sendToGrave(l.card,"tribute");return true;},
      resolve:(d,l)=>transfer(d,l.p,l.data.life)}});
    define("Eva Abductor",{ignition:onceCard("abductor",(d,l)=>room(d,l.p)&&d.players[l.p].hand.length&&H.up(d,1-l.p).length,
      async(d,l)=>{
        const m=await zone(d,l.p,H.up(d,1-l.p),"Take control of which monster?");
        if(m&&alive(d,l.zone)&&await d.takeControl(m,l.p)){
          m.data.abductor=l.zone;await d.changePosition(m,l.zone.defense);
        }
      },(d,l)=>discard(d,l.p,any)),
      onEvent:async(d,z,p,e)=>{
        if(e.zone===z&&e.type==="position-changed")
          for(const m of d.monsters(p))if(m.data.abductor===z)await d.changePosition(m,z.defense);
      },onLeave:async(d,z,p)=>{
        for(const m of d.monsters(p))if(m.data.abductor===z){
          delete m.data.abductor;
          if(!await d.takeControl(m,1-p))await d.sendToGrave(m.card,"effect");
        }
      }});
    define("Agathion",{noPiercing:true});
    define("Antlion",{antlion:true});
    define("Boomerang Elf",{quick:{speed:2,when:"attack",
      can:(d,l)=>d.attack&&!l.chain?.some(k=>k.zone===l.zone)&&l.zone.data.redirected!==(d.flags.rBattle||0)&&d.monsters(1-d.attack.p).some(m=>m!==d.attack.target&&d.canBeAttacked(m,1-d.attack.p,d.attack.attacker)),
      resolve:async(d,l)=>{
        if(!d.attack)return;
        const q=1-d.attack.p,m=await zone(d,l.p,d.monsters(q).filter(t=>t!==d.attack.target&&d.canBeAttacked(t,q,d.attack.attacker)),"Redirect to which monster?");
        if(m){l.zone.data.redirected=d.flags.rBattle||0;changeTarget(d,m);}
      }}});
    define("Pierce Musketeer",{piercing:true});
    define("Speed Jaguar",{battleDamage:(d,z,p,r,n,dealer)=>dealer&&r!==p&&d.damageBattle?.attacker===z?{n:2*n}:null});
    define("Wonderbeat Elf",{attacks:(d,z,p)=>1+H.up(d,p).filter(m=>m!==z&&/Elf/i.test(d.name(m.card))).length});
    for(const n of ["Seraphim Blaster","Seraphim Saber","Seraphim Gardna"])
      define(n,{selfStats:(d,z)=>({[n.endsWith("Gardna")?"def":"atk"]:300*up(d).filter(m=>m!==z&&H.isType(d,m,"Fairy")).length})});
    define("Grenadier",{beforeDamage:async(d,z,p,t)=>{for(const m of d.monsters(1-p))if(m!==t)await hit(d,m,500);}});
    define("Twin Gunfighter",{beforeDamage:(d,z,p,t)=>t?d.damage(1-p,d.atkOf(z),"effect"):undefined});

    const sets=(d,p)=>d.allZones(p).filter(z=>!z.faceUp);
    activate("All-Seeing Eye",(d,l)=>sets(d,1-l.p).length,async(d,{p})=>{
      await d.pickCard(p,"Review the opponent’s Set cards.",sets(d,1-p).map(z=>z.card),any);
    });
    activate("Card Hexative",(d,l)=>back(d,1-l.p).some(z=>!z.faceUp), (d,{p})=>{
      for(const z of back(d,1-p))if(!z.faceUp)z.data.hexed=true;
    });
    activate("Disarm",(d,l)=>[...sets(d,0),...sets(d,1)].some(z=>z!==l.zone),async(d,l)=>{
      const m=await zone(d,l.p,[...sets(d,1-l.p),...sets(d,l.p)],"Send which Set card to the GY?");
      if(m)await d.sendToGrave(m.card,"effect");
    },turn);
    const forest=(d,z)=>z.faceUp&&!z.negated&&level(d,z)<=4&&(H.attrOf(d,z)===A.EARTH||["Beast","Insect","Plant"].some(t=>H.isType(d,z,t)));
    field("Deep Forest",any,{onEvent:async(d,z,p,e)=>{
      if(e.type==="attack"&&e.target&&d.locate(e.target)&&forest(d,e.target)&&await d.yesNo(1-e.p,"Hide in Deep Forest?"))H.negateAttack(d);
    }});
    field("Mantis Egg",d=>up(d).some(z=>/Mantis/.test(d.name(z.card))),{standby:(d,z,p)=>{if(d.turnPlayer===p&&room(d,p))return baby(d,p);}});
    field("Alpha-Wave Emission",any,{aura:(d,s,q,z)=>!d.hasEquip(z,"vaccinated")?{atk:-300}:null,noAttack:(d,s,q,p,z)=>!d.hasEquip(z,"vaccinated")});
    field("Labor Pain",any,{labor:true});
    define("Sand Fortress",{sand:true,activate:{when:turn,resolve:(d,l)=>{l.zone.data.sand=3000;}}});
    activate("Berserk Mode",d=>d.phase==="main1"&&all(d).length,async d=>{
      d.flags.berserk=d.turn;for(const m of all(d))await d.changePosition(m,false);
    });
    activate("Flames of the Archfiend",d=>up(d).some(m=>H.isType(d,m,"Spellcaster")),async(d,{p})=>{
      for(const q of [p,1-p])if(d.fieldZone(q))await d.destroy(d.fieldZone(q),"effect");
      for(const z of all(d))if(!H.isType(d,z,"Spellcaster"))await hit(d,z,1000);
      for(const q of [p,1-p])await d.damage(q,1000,"effect");
    });
    single("Extra Boost",any,async(d,z)=>{await d.addTemp(z,{atk:half(d.defOf(z))});z.data.sendAtEnd=d.turn;},[...turn,"before-damage"]);
    single("Level Award",any,async(d,z,l)=>{
      const o=await d.choose(l.p,"Choose a Level.",Array.from({length:9},(_,n)=>({label:String(n),n})));
      if(o)await gain(d,z,{level:o.n-level(d,z)});
    });
    single("Loss of Strength",any,async(d,z)=>{
      z.data.chainedMagician=true;await gain(d,z,{setAtk:0});
    },turn);
    activate("Mirage",(d,l)=>!(d.players[l.p].flags.rMirage>=d.turn),(d,{p})=>{
      d.players[p].flags.rMirage=d.turn+2;if(d.attack&&!d.attack.target&&d.attack.p!==p)H.negateAttack(d);
    },turn);
    activate("Hand-to-Hand Combat",d=>d.phase==="battle"&&d.flags.handCombat!==(d.flags.rBattle||0),
      d=>{d.flags.handCombat=d.flags.rBattle||0;},["any","before-damage"]);
    activate("Strike Back",(d,l)=>battle(d,l.p)&&!d.flags.striking&&d.flags.counterPhase==null,
      (d,l)=>{d.flags.counterPhase=l.p;}, "any");
    define("Strike Back",{atBattleStart:true,opponentHand:true});
    attack("Forced Withdrawal",any,async(d,l,a)=>{H.negateAttack(d);if(alive(d,a.attacker))await d.toHand(a.attacker.card,"effect");});
    attack("Polarizing Prism",any,async(d,l,a)=>{H.negateAttack(d);await hit(d,a.attacker,d.atkOf(a.attacker));});
    attack("Shadow Shield",(d,l,a)=>a.target, d=>changeTarget(d,null));
    attack("Blue on Blue",(d,l,a)=>d.monsters(a.p).length>1,async(d,l,a)=>{
      const t=await zone(d,l.p,d.monsters(a.p).filter(m=>m!==a.attacker),"Force battle with which monster?");
      if(t)changeTarget(d,t);
    });
    attack("Dazzling Radiance",(d,l,a)=>room(d,l.p)&&d.flags.rAttacks>=2&&H.up(d,a.p).length>1,async(d,l,a)=>{
      const m=H.up(d,a.p).filter(t=>t!==a.attacker).sort((x,y)=>d.atkOf(x)-d.atkOf(y))[0];
      if(m&&await d.takeControl(m,l.p))changeTarget(d,m);
    });
    attack("Grazing Bullet",(d,l,a)=>a.target,async(d,l,a)=>{
      if(!a.target)return;
      H.negateAttack(d);await d.damage(a.p,d.atkOf(a.attacker),"effect");await d.damage(l.p,d.atkOf(a.target),"effect");
    });
    activate("Holy Sacrifice",(d,l)=>battle(d,l.p)&&d.monsters(l.p).length,async(d,l)=>{
      d.players[l.p].flags.absorb=await zone(d,l.p,d.monsters(l.p),"Absorb damage with which monster?");
    },"any");
    activate("Shadow Guardsmen",(d,l)=>battle(d,l.p)&&room(d,l.p)&&d.monsters(1-l.p).length,async(d,{p})=>{
      for(const other of d.monsters(1-p)){
        const m=await d.summonToken(p,{name:"Guard Token",type:T("Warrior"),attribute:A.DARK,level:1,atk:1,def:1},{defense:true});
        if(!m)break;
        m.data.guardToken=true;
      }
      if(d.attack&&!d.attack.target)changeTarget(d,d.monsters(p).find(m=>m.data.guardToken));
    },"any");
    define(["Shadow Guardsmen","Holy Sacrifice"],{atBattleStart:true});

    // Equipment and effects that persist only while linked.
    const gear=(name,stats,e={})=>define(name,{...D.equip(any,stats),...e});
    gear("Neon Laser Blaster",{atk:500},{givesPiercing:true});
    gear("Spirit Slayer",{atk:500},{spiritSlayer:true});
    gear("Chameleon Colors",null,{chameleon:true});
    gear("Vaccination",null,{vaccinated:true});
    gear("Shield Reflector",null,{reflector:true});
    gear("Poison Crossbow",null,{crossbow:true});
    gear("Laminate Armor",{def:1000},{laminate:true});
    const tuner=D.equip(any,(d,z,s)=>({atk:half(s.def)}));
    define("Engine Tuner",{...tuner,tuner:true,activate:{...tuner.activate,resolve:async(d,l)=>{
      await tuner.activate.resolve(d,l);
      if(l.zone.equippedTo)await d.changePosition(l.zone.equippedTo,false);
    }}});
    const copyable=(d,m)=>D.effectOf(m.card.no)||d.hasEquip(m,"battleProtection");
    const sync=D.equip((d,z)=>up(d).some(m=>m!==z&&H.typeOf(d,m)===H.typeOf(d,z)&&copyable(d,m)),null);
    define("Synchronic Ability",{...sync,syncAbility:true,activate:{...sync.activate,resolve:async(d,l)=>{
      await sync.activate.resolve(d,l);
      const z=l.zone.equippedTo;if(!z)return;
      const m=await zone(d,l.p,up(d).filter(t=>t!==z&&H.typeOf(d,t)===H.typeOf(d,z)&&copyable(d,t)),"Copy which monster's abilities?");
      if(m){l.zone.data.sync=m.card.no;l.zone.data.syncProtection=d.hasEquip(m,"battleProtection");}
    }}});
    const boosts=d=>equipment(d).filter(e=>equip(e.card)&&e.equippedTo.links.some(k=>k.from===e&&k.stats));
    activate("Double Evolution",d=>boosts(d).length,async(d,l)=>{
      const e=await zone(d,l.p,boosts(d),"Double which Equip Spell?");
      if(!e)return;
      const k=e.equippedTo.links.find(k=>k.from===e&&k.stats),original=k.stats;
      k.stats=(d,z,s)=>{
        const a=typeof original==="function"?original(d,z,s):original;
        return {...a,atk:2*(a?.atk||0),def:2*(a?.def||0)};
      };
    });
    const transferable=(d,p,e)=>d.locate(e)?.p===1-p&&equip(e.card)&&H.up(d,p).some(m=>D.effectOf(e.card.no)?.equipOk?.(d,m,p));
    activate("Theft Whip",(d,l)=>d.freeSpellZone(l.p)>=0&&equipment(d).some(e=>transferable(d,l.p,e)),async(d,{p})=>{
      const eq=await zone(d,p,equipment(d).filter(e=>transferable(d,p,e)),"Take which Equip Spell?");
      if(!eq)return;
      const m=await zone(d,p,H.up(d,p).filter(m=>D.effectOf(eq.card.no).equipOk(d,m,p)),"Equip to which monster?");
      const i=d.freeSpellZone(p);if(!m||i<0)return;
      const old=eq.equippedTo,k=old.links.find(k=>k.from===eq);
      old.links=old.links.filter(l=>l.from!==eq);
      d.players[1-p].zones[d.locate(eq).i]=null;d.players[p].zones[i]=eq;
      await d.equip(eq,m,k?.stats);
    },turn);
    attack("Amulet of Affection",any,async(d,l,a)=>{
      const m=await zone(d,l.p,[a.target,a.attacker].filter(t=>alive(d,t)),"Protect which monster?");
      if(m){l.stays=true;await d.equip(l.zone,m,null);}
    });
    define("Amulet of Affection",{equip:true,equipBattleDamage:(d,z,p,r)=>p===r?{n:0}:null});
    activate("Fit of Rage",(d,l)=>l.event.direct&&l.event.p===l.p&&H.up(d,l.p).length,async(d,l)=>{
      const m=await zone(d,l.p,H.up(d,l.p),"Raise which monster's ATK?");
      if(!m)return;
      l.stays=true;l.zone.data.rage=l.event.amount;
      await d.equip(l.zone,m,()=>({atk:l.zone.data.rage}));
    },"battle-damage");
    define("Fit of Rage",{equip:true,endPhase:(d,z)=>{z.data.rage=half(z.data.rage);}});
    single("Spellbinding Illusion",any,async(d,m,l)=>{
      l.zone.data.bound=m;l.zone.data.wasNegated=m.negated;m.negated=true;
      await d.addLink(m,{kind:"curse",from:l.zone,stats:{atk:-500}});
    },turn);
    define("Spellbinding Illusion",{onLeave:(d,z)=>{
      const m=z.data.bound;if(m&&alive(d,m))m.negated=z.data.wasNegated;
    },onEvent:async(d,z)=>{if(z.data.bound&&!alive(d,z.data.bound))await d.destroy(z,"effect");}});
    activate("Sacrifice of Grave Goods",(d,l)=>d.summonTributes(l.p).some(z=>equips(d,z).length),
      (d,l)=>{d.players[l.p].flags.graveGoods=d.turn;});
    activate("Medicine Eater",(d,l)=>H.up(d,l.p).some(z=>z.data.materials?.length&&z.placedTurn===d.turn),async(d,{p})=>{
      const z=await zone(d,p,H.up(d,p).filter(m=>m.data.materials?.length&&m.placedTurn===d.turn),"Power up which Tribute Summon?");
      if(!z)return;
      const o=await d.choose(p,"Inherit from which Tribute?",z.data.materials.map(t=>({label:d.name(t.card),t})));
      if(o){z.data.medicine=o.t.card.no;await gain(d,z,{atk:half(o.t.atk),def:half(o.t.def)});}
    });
    activate("Power Collapse",d=>d.attack?.p===d.turnPlayer&&d.attack.target?.defense&&d.monsters(1-d.turnPlayer).length>1,
      (d,l)=>{if(d.attack)d.attack.collapse=l.p;},["attack","before-damage"]);
    activate("Relentless Attacks",(d,l)=>!l.event.direct&&l.event.p!==l.p&&l.event.dealer===l.event.attacker&&d.turnPlayer===l.p,
      (d,l)=>{const m=l.event.dealer;if(alive(d,m))m.attacks=Math.max(0,m.attacks-1);},"battle-damage");
    define("Probability Change",{reroll:true});
    activate("Probability Change",(d,l)=>!l.event.changed,(d,l)=>{l.event.changed=true;},"r-roll");
    activate("Rear-Guard Action",(d,l)=>l.event.p!==l.p&&H.up(d,1-l.p).some(z=>!z.defense),async(d,l)=>{
      const q=1-l.p,m=H.up(d,q).filter(z=>!z.defense).sort((a,b)=>d.atkOf(a)-d.atkOf(b))[0];
      if(!m)return;
      const t=await zone(d,l.p,d.monsters(l.p).filter(z=>d.canBeAttacked(z,l.p,m)),"Attack which monster?");
      if(t||!d.monsters(l.p).length)await d.attackWith(q,m,t);
    },"r-end");
    define("Rear-Guard Action",{rEnd:true});
    define("Cross Counter Trap",{graveTrigger:(d,c,f,why)=>{
      if(why==="destroyed"||why==="effect"){
        const source=d.reactionSource||d.effectLink;
        if(source?.p===1-c.owner)d.players[c.owner].flags.crossCounter=d.turn;
      }
    }});

    // Monsters summoned, swapped, copied or moved through time.
    const vampire=c=>basic(c)&&C.level(c.no)<=4&&/Vampire/.test(C.name(c.no));
    activate("Blood Curse",(d,l)=>l.event.p===l.p&&mon(l.event.card)&&room(d,l.p)&&d.players[l.p].deck.some(vampire),
      async(d,{p})=>{await call(d,p,d.players[p].deck,vampire);D.shuffle(d,d.players[p].deck);},["battle-destroyed","destroyed"]);
    activate("Cross Shift",(d,l)=>d.monsters(l.p).length&&d.players[l.p].hand.some(c=>basic(c)&&C.level(c.no)<=4),async(d,{p})=>{
      const c=await pick(d,p,d.players[p].hand,c=>basic(c)&&C.level(c.no)<=4),m=await zone(d,p,d.monsters(p),"Return which monster?");
      if(m&&c){await d.toHand(m.card,"effect");await summon(d,p,c);}
    });
    activate("Chronic Déjà Vu",(d,l)=>l.event.p!==l.p&&l.event.zone.faceUp&&!d.monsters(l.p).length&&d.canSummonToken(l.p,d.stats(l.event.zone)),
      (d,l)=>{if(alive(d,l.event.zone))return d.summonToken(l.p,token(d,l.event.zone),{copyEffects:true});},summons);
    // A bounded subset-sum search keeps every selectable card part of a legal total.
    function possible(cards,n,slots){
      const sums=new Map([[0,0]]);
      for(const c of cards)for(const [v,k] of [...sums]){
        const t=v+C.level(c.no);if(t<=n&&k<slots&&(!sums.has(t)||sums.get(t)>k+1))sums.set(t,k+1);
      }
      return sums.has(n);
    }
    const legalHand=(d,p)=>d.players[p].hand.filter(c=>basic(c)&&C.level(c.no)>0&&d.allowedSummon(p,C.attribute(c.no),C.type(c.no),true));
    activate("Comparable Level",(d,l)=>l.event.p!==l.p&&d.players[l.p].lp>1&&level(d,l.event.zone)>0&&
      possible(legalHand(d,l.p),level(d,l.event.zone),free(d,l.p)),async(d,{p,event})=>{
      let n=level(d,event.zone);const pool=legalHand(d,p),chosen=[];
      while(n>0){
        const c=await pick(d,p,pool,c=>possible(pool.filter(t=>t!==c),n-C.level(c.no),free(d,p)-chosen.length-1),"Match "+n+" more Levels.");
        if(!c)return;
        pool.splice(pool.indexOf(c),1);chosen.push(c);n-=C.level(c.no);
      }
      for(const c of chosen)if(d.players[p].hand.includes(c))await summon(d,p,c);
    },["summoned","special-summoned"],{cost:halves});
    activate("Forceful Deal",(d,l)=>l.event.p!==l.p&&d.players[l.p].lp>1&&d.tributable(l.p).length>0&&d.tributable(l.p).length===d.monsters(l.p).length,
      async(d,{p})=>{for(const m of d.monsters(1-p))await d.takeControl(m,p);},"summoned",{cost:async(d,l)=>{
        await halves(d,l);for(const m of d.monsters(l.p))await d.sendToGrave(m.card,"tribute");return true;
      }});
    const mutant=(d,p)=>d.tributable(p).filter(z=>z.faceUp&&is(z.card,"Para Mutant"));
    activate("Gem of Lycanthropy",(d,l)=>mutant(d,l.p).length&&deckAndHand(d,l.p).some(c=>is(c,"Lycanthrope")),async(d,{p})=>{
      const t=await zone(d,p,mutant(d,p),"Transform which Para Mutant?"),c=deckAndHand(d,p).find(c=>is(c,"Lycanthrope"));
      if(!t||!c)return;
      await d.sendToGrave(t.card,"tribute");
      const m=await d.specialSummon(p,c,{how:"ritual",byRule:true});
      if(m&&d.attack?.target===t)changeTarget(d,m);
      D.shuffle(d,d.players[p].deck);
    },turn);
    const exchange=(name,same)=> {
      const options=(d,p,z)=>d.players[p].grave.filter(c=>rev(c)&&(!same||C.level(c.no)===level(d,z)));
      activate(name,(d,l)=>d.monsters(l.p).some(z=>options(d,l.p,z).length),async(d,{p})=>{
        const m=await zone(d,p,d.monsters(p).filter(z=>options(d,p,z).length),"Exchange which monster?");
        if(!m)return;
        const c=await pick(d,p,options(d,p,m),any,"Summon which monster?");
        if(!c)return;
        if(d.attack?.target===m)H.negateAttack(d);
        await d.sendToGrave(m.card,"effect");await summon(d,p,c);
      },turn);
    };
    exchange("Soul Barter",false);exchange("Star Level Shuffle",true);
    activate("Take Over",(d,l)=>l.event.p===l.p&&d.tributable(l.p).includes(l.event.zone)&&legalHand(d,l.p).some(c=>C.type(c.no)===H.typeOf(d,l.event.zone)),
      async(d,l)=>{await call(d,l.p,legalHand(d,l.p),c=>C.type(c.no)===l.data.race);},"special-summoned",
      {speed:2,cost:async(d,l)=>{l.data.race=H.typeOf(d,l.event.zone);await d.sendToGrave(l.event.card,"tribute");return true;}});
    define("Take Over",{fastSpell:true});
    single("Teletemporate",(d,z)=>!z.card.token,async(d,z)=>{
      const {p,i}=d.locate(z);
      if(d.attack&&(d.attack.target===z||d.attack.attacker===z))H.negateAttack(d);
      await d.banish(z.card,"effect");
      z.card.rReturn={p,i,defense:z.defense,turn:d.turn+1};
    },turn);
    activate("Refracting Prism",(d,l)=>d.monsters(l.p).length===1&&H.up(d,l.p).length&&d.canSummonToken(l.p,d.stats(H.up(d,l.p)[0]))&&d.monsters(1-l.p).length>1,async(d,{p})=>{
      const z=H.up(d,p)[0];if(!z)return;
      const n=Math.min(free(d,p)+1,d.monsters(1-p).length);if(n<2)return;
      const stats={...token(d,z),...d.stats(z)};
      if(!d.canSummonToken(p,stats))return;
      stats.atk=Math.floor(stats.atk/n);stats.def=Math.floor(stats.def/n);
      await d.addTemp(z,{setAtk:stats.atk,setDef:stats.def});
      for(let i=1;i<n&&room(d,p);i++){
        const m=await d.summonToken(p,{...stats},{defense:z.defense,copyEffects:true,split:true});if(m)m.data.sendAtEnd=d.turn;
      }
    },turn);

    const normalPool=(d,p,delayed)=>{
      const pl=d.players[p];
      if(pl.flags.noNormalSummon||(!delayed&&pl.normalSummoned)||pl.lp<=d.laborCost())return [];
      return d.players[delayed?p:1-p].hand.filter(c=>{
        const e=D.effectOf(c.no),n=D.tributesFor(c.no,e)+(delayed?1:0);
        return mon(c)&&!C.isExtra(c.no)&&C.kind(c.no)!=="ritual"&&!e?.specialOnly&&(!e?.normalIf||e.normalIf(d,p))&&
          d.allowedSummon(p,C.attribute(c.no),C.type(c.no),true,true)&&n<=d.tributeLimit(p)&&n<=d.summonTributes(p).length&&(n||room(d,p));
      });
    };
    const normalFromHand=async(d,p,delayed)=>{
      const c=await pick(d,p,normalPool(d,p,delayed),any,"Normal Summon which monster?");
      if(!c)return;
      await d.doAction(p,{act:"summon",card:c,tributes:D.tributesFor(c.no,D.effectOf(c.no))+(delayed?1:0)});
    };
    activate("Summon Capture",(d,l)=>normalPool(d,l.p,false).length,(d,l)=>normalFromHand(d,l.p,false));
    attack("Delayed Summon",(d,l)=>d.turn>0&&d.players[l.p].flags.lastSummon!==d.turn-1&&normalPool(d,l.p,true).length,
      (d,l)=>normalFromHand(d,l.p,true));
    D.rTributeOptions=(d,p,c,n,acts)=>{
      if(n<2||!d.tributeLimit(p)||d.players[p].flags.graveGoods!==d.turn)return;
      for(const m of d.summonTributes(p)){
        const needed=Math.max(1,n-equips(d,m).length);
        if(needed<n&&needed<=d.summonTributes(p).length&&needed<=d.tributeLimit(p))
          acts.push({act:"summon",card:c,tributes:needed,goods:m,fullTributes:n,label:"Tribute equipped "+d.name(m.card)});
      }
    };
    D.rReturn=async d=>{
      for(const c of d.players.flatMap(pl=>pl.banished)){
        const h=c.rReturn;
        if(!h||h.turn>d.turn)continue;
        delete c.rReturn;
        const zone=d.players[h.p].zones[h.i]||d.closed(h.p,h.i)?undefined:h.i;
        if(!await d.placeMonster(h.p,c,{how:"return",zone,defense:h.defense}))await d.sendToGrave(c,"return");
      }
    };
    D.rBattleEnd=async(d,p)=>{
      for(const m of all(d))if(m.data.guardToken)await d.sendToGrave(m.card,"expired");
      for(const pl of d.players)delete pl.flags.absorb;
      const q=d.flags.counterPhase;
      if(q==null||q===p||d.over)return;
      delete d.flags.counterPhase;
      const end=d.flags.endBattle,player=d.turnPlayer;
      d.turnPlayer=q;d.flags.endBattle=false;d.flags.striking=true;
      try{
        for(const m of d.monsters(q))m.attacks=0;
        await d.emit({type:"phase",phase:"battle",p:q});
        await d.battlePhase(q);
      }finally{d.turnPlayer=player;d.flags.endBattle=end;delete d.flags.striking;}
    };
    D.rDamage=async(d,r,n,dealer,other,a)=>{
      const pl=d.players[r],defender=a?.target;
      if(!defender){
        const wall=d.liveWith("sand",r);
        if(wall?.data.sand){
          const take=Math.min(n,wall.data.sand);
          n-=take;wall.data.sand-=take;
          if(!wall.data.sand)await d.destroy(wall,"effect");
        }
      }
      if(other&&a?.attacker===other&&d.hasEquip(other,"crossbow"))return 0;
      if(other&&defender===other&&d.hasEquip(other,"reflector")){
        await d.damage(1-r,half(n),"effect");n-=half(n);
      }
      const shield=pl.flags.absorb;
      if(n>0&&alive(d,shield)){
        // Set monsters report base stats until flipped. Count prior payments
        // here too so a face-down shield cannot reuse the same ATK.
        const spent=shield.faceUp?0:shield.links.reduce((sum,l)=>l.kind==="holySacrifice"?sum-l.stats.atk:sum,0);
        const absorbed=Math.min(n,Math.max(0,d.atkOf(shield)-spent));
        if(absorbed){
          await d.addLink(shield,{kind:"holySacrifice",stats:{atk:-absorbed}});
          n-=absorbed;
        }
      }
      return n;
    };
    D.rCalculation=async(d,a,res,att,t)=>{
      for(const [m,key] of [[att,"attackerDies"],[t,"targetDies"]]){
        const armor=equips(d,m).find(k=>d.live(k.from)?.laminate);
        if(armor&&(res[key]||res.damageTo===d.controllerOf(m))&&await d.yesNo(d.controllerOf(m),"Use Laminate Armor?")){
          await d.sendToGrave(armor.from.card,"cost");res[key]=false;
          if(res.damageTo===d.controllerOf(m))res.amount=0;
        }
      }
      if(d.hasEquip(att,"crossbow"))t.data.destroyAfterBattle=true;
      if(a.collapse!=null&&t.defense){
        const m=await zone(d,a.collapse,d.monsters(1-a.collapse).filter(z=>z!==t),"Apply excess damage to which monster?");
        if(m)await hit(d,m,d.atkOf(att)-d.defOf(t));
      }
    };
  }

  // Deja Vu restores monster locations, not a copy of the entire game. Record
  // physical cards so a second copy with the same name can never substitute.
  D.rememberFormation=(d,p)=>{
    const places=new Map();
    for(const pl of d.players){
      for(const pile of ["hand","deck","grave","fusion","banished"])
        for(const c of pl[pile])places.set(c,pile);
      for(const z of d.monsters(pl.id))places.set(z.card,pl.id);
    }
    const monsters=d.monsters(p).map(z=>({
      card:z.card,zone:d.locate(z).i,faceUp:z.faceUp,defense:z.defense
    }));
    d.players[p].formation={places,monsters};
  };
  const recoverable=(d,c)=>d.players.some(pl=>pl.hand.includes(c)||pl.deck.includes(c)||pl.grave.includes(c));
  function changed(d,q){
    const old=d.players[q].formation;
    if(!old)return false;
    if(d.monsters(q).some(z=>old.places.get(z.card)!==q))return true;
    return old.monsters.some(m=>{
      const here=d.zoneOf(m.card);
      if(!here)return recoverable(d,m.card);
      return here.i<5&&(here.p!==q||here.z.defense!==m.defense||here.z.faceUp!==m.faceUp);
    });
  }
  define("Deja Vu",{activate:{
    can:(d,{p})=>changed(d,1-p),
    resolve:async(d,{p})=>{
      const q=1-p,old=d.players[q].formation;
      for(const z of d.monsters(q)){
        const c=z.card,place=old.places.get(c);
        if(place===q||d.locate(z)?.p!==q)continue;
        if(c.token||place==="grave")await d.sendToGrave(c,"effect");
        else if(place==="deck")await d.toDeck(c,"shuffle","effect");
        else if(place==="banished")await d.banish(c,"effect");
        else if(place===p)await d.takeControl(z,p);
        else await d.toHand(c,"effect");
      }
      for(const m of old.monsters){
        const here=d.zoneOf(m.card);
        if(here){
          if(here.i>=5)continue;
          if(here.p!==q&&!await d.takeControl(here.z,q))continue;
          if(!m.faceUp&&here.z.faceUp)await d.flipDown(here.z);
          else if(m.faceUp&&(!here.z.faceUp||here.z.defense!==m.defense))
            await d.changePosition(here.z,m.defense);
        }else if(!m.card.token&&room(d,q)&&recoverable(d,m.card)){
          const zone=d.players[q].zones[m.zone]||d.closed(q,m.zone)?undefined:m.zone;
          await d.specialSummon(q,m.card,{zone,faceUp:m.faceUp,defense:m.defense});
        }
      }
    }
  }});
  define("Magic Barrier",{fastSpell:true,activate:{
    when:["main","any"],speed:2,
    can:(d,{p})=>d.turnPlayer===p&&(d.isMain()||d.phase==="battle")&&d.players[p].flags.magicBarrier!==d.turn,
    resolve:(d,{p})=>{d.players[p].flags.magicBarrier=d.turn;}
  }});
  define("Trap Charm",{...D.equip(()=>true,null),trapCharm:true});

  // Pyramid of Light. Peten is a Spellcaster, but triggers the Virus in the film.
  const infected=ev=>ev?.type==="battle-destroyed"&&ev.destroyedAtk<=500&&
    ((ev.destroyedStats?.attribute===A.DARK&&ev.destroyedStats.type===T("Fiend"))||is(ev.card,"Peten the Dark Clown"));
  async function infect(d,p){
    if(d.vaccinated(1-p))return;
    const deck=d.players[1-p].deck;
    const sample=deck.slice();
    D.shuffle(d,sample);
    for(const c of sample.slice(0,10))if(deck.includes(c))await d.sendToGrave(c,"effect");
  }
  define("Deck Destruction Virus",{
    activate:{when:"battle-destroyed",can:(d,l)=>infected(l.event),resolve:(d,l)=>infect(d,l.p)},
    onEvent:(d,z,p,ev)=>{if(infected(ev))return infect(d,p);}
  });
  define("Fallout",{fastSpell:true,activate:{
    speed:2,when:"special-summoned",
    can:(d,l)=>l.event.p===l.p&&l.event.zone.faceUp&&d.locate(l.event.zone)?.p===l.p,
    resolve:async(d,{event,p})=>{
      if(event.zone.faceUp&&d.locate(event.zone)?.p===p)await gain(d,event.zone,{atk:4000,def:4000});
      d.players[p].flags.falloutTurns=5;
    }
  }});
  function matchingDeck(d,q,z){
    const race=d.stats(z).type;
    return d.players[q].deck.filter(c=>mon(c)&&C.type(c.no)===race&&!D.summonRule(c.no)&&
      !D.effectOf(c.no)?.noSpecial&&d.allowedSummon(q,C.attribute(c.no),race,false));
  }
  const forcedChoices=(d,q)=>H.up(d,q).filter(z=>matchingDeck(d,q,z).length);
  define("Obligatory Summon",{activate:{
    can:(d,{p})=>H.canSummonHere(d,1-p)&&d.players[1-p].flags.noDeckTurn!==d.turn&&forcedChoices(d,1-p).length,
    resolve:async(d,{p})=>{
      const q=1-p;
      const z=await zone(d,p,forcedChoices(d,q),"Match which monster's Type?");
      if(!z)return;
      const pool=matchingDeck(d,q,z);
      while(pool.length&&room(d,q)&&!d.over){
        const c=await pick(d,q,pool,()=>true,"Choose a monster to Special Summon.");
        if(!c)break;
        pool.splice(pool.indexOf(c),1);
        if(d.players[q].deck.includes(c))await summon(d,q,c,{suppressSummonEffects:true});
      }
      D.shuffle(d,d.players[q].deck);
    }
  }});
  // Check timing for the borrowed card against the original response window.
  function reversible(d,p,event,last){
    return back(d,1-p).filter(z=>{
      if(z.faceUp||is(z.card,"Reverse of Reverse"))return false;
      const a=D.effectOf(z.card.no)?.activate;
      if(!a||((trap(z.card)||C.icon(z.card.no)===I.QUICK)&&z.placedTurn===d.turn))return false;
      if(!a.when&&(!d.isMain()||d.turnPlayer!==p))return false;
      if(C.icon(z.card.no)===I.FIELD&&d.players[p].zones[10])return false;
      return d.canActivate(p,z.card,a,{zone:z,event,last});
    });
  }
  define("Reverse of Reverse",{activate:{
    when:["main","any"],
    can:(d,l)=>!d.players[l.p].hand.length&&d.allZones(l.p).length===1&&reversible(d,l.p,l.event,l.last).length,
    resolve:async(d,{p,event,prev})=>{
      const choices=reversible(d,p,event,prev);
      const z=await zone(d,p,choices,"Activate which Set card?");
      const src=z&&d.locate(z);
      if(!src)return;
      const i=C.icon(z.card.no)===I.FIELD?10:d.freeSpellZone(p);
      if(i<0)return;
      d.players[src.p].zones[src.i]=null;
      d.players[p].zones[i]=z;
      const link=await d.activate(p,{card:z.card,zone:z,from:"field"},prev,event);
      if(link)await d.buildChain([link],event);
      else {
        d.players[p].zones[i]=null;
        d.players[src.p].zones[src.i]=z;
      }
    }
  }});
})();

// Hidden-zone triggers run once per card present when the event started.
(() => {
  const D=DuelMonsters,{H,card:C}=D;
  const listen=new Set(["banished","hand-gain","destroyed","battle-destroyed","summoned","special-summoned","lp-damage","sent-to-grave"]);
  D.mangaEvent=async(d,e)=>{
    if(listen.has(e.type)&&!d.over){
      const queue=[];
      for(const p of [d.turnPlayer,1-d.turnPlayer])for(const [pile,key] of [["hand","inHand"],["grave","inGrave"]]){
        if(pile==="grave"&&d.liveWith("sealGrave"))continue;
        for(const c of d.players[p][pile]){
          const fn=D.effectOf(c.no)?.[key];
          if(fn)queue.push({p,pile,c,fn});
        }
      }
      for(const {p,pile,c,fn} of queue){
        if(!d.over&&d.players[p][pile].includes(c)&&!(C.isMonster(c.no)&&d.monsterLock()))await d.trigger(fn,c,p,e);
      }
    }
    if(["summoned","special-summoned","flip-summoned","set","position-changed"].includes(e.type)&&d.liveWith("gaap")){
      for(const p of [0,1])for(const z of d.monsters(p)){
        if(!z.faceUp)await d.flipUp(z,"effect",true);
        z.defense=false;
      }
    }
    if(e.type!=="attack"||!d.attack)return;
    if(e.attacker.data.evolved&&!d.monsterLock()&&d.monsters(1-e.p).length&&await d.yesNo(e.p,"Force your opponent to send a monster to the GY?")){
      const z=await d.pickZone(1-e.p,"Send a monster to the GY.",()=>true,{area:"monster",sides:[1-e.p]});
      if(z)await d.sendToGrave(z.card,"effect");
    }
    if(e.target)for(const [m,other] of [[e.attacker,e.target],[e.target,e.attacker]]){
      if(!d.locate(m)||!d.locate(other))continue;
      for(const link of m.links)if(link.kind==="equip"&&d.live(link.from)?.mirrorBarrier&&
        await d.yesNo(d.controllerOf(link.from),"Destroy the opposing monster with Mirror Barrier?")){
        if(await d.destroy(other,"effect"))break;
      }
    }
  };
  const oldTarget=H.target;
  H.target=function(d,l,msg,filter,opts){
    return oldTarget(d,l,msg,(z,q,i)=>!(i<5&&q!==l.p&&z.faceUp&&!C.isMonster(l.card.no)&&
      !D.effectOf(z.card.no)?.belial&&d.liveWith("belial",q))&&(!filter||filter(z,q,i)),opts);
  };
})();
