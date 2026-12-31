// Card behavior for the original-series import. Register after the standard effects.
(() => {
  "use strict";
  const DM=DuelMonsters,{define,H,card:C}=DM;
  const name=c=>C.name(c.no);
  const boost=(z,atk)=>z.links.push({kind:"self",stats:{atk}});
  const monsters={area:"monster"};
  const dark=(d,z)=>H.isAttr(d,z,"DARK");
  const normal=(title,can,resolve)=>define(title,{activate:{can,resolve}});
  function targeted(title,legal,apply){
    define(title,{activate:{
      can:(d,{p})=>H.any(d,(z,q)=>legal(d,z,q,p),monsters),
      targetFirst:true,
      target:(d,l)=>H.target(d,l,"Choose a monster.",(z,q)=>legal(d,z,q,l.p),monsters),
      resolve:async(d,l)=>{
        const z=H.t(d,l);
        if(z && legal(d,z,d.controllerOf(z),l.p))await apply(d,z,l);
      }
    }});
  }
  targeted("Grave Arm",()=>true,(d,z)=>d.sendToGrave(z.card,"effect"));
  targeted("Pump Up",(d,z)=>z.faceUp,(d,z,l)=>d.addTemp(z,{atkMult:2},l.card));
  targeted("Rare Metal Soul",(d,z)=>z.faceUp&&C.kind(z.card.no)==="fusion",
    (d,z,l)=>d.addTemp(z,{atk:1000},l.card));
  targeted("Watch Tranquilizer",(d,z,q,p)=>z.faceUp&&q!==p,(d,z)=>boost(z,-100*H.lvl(d,z)));
  targeted("Negative Energy Generator",dark,(d,z)=>boost(z,2*d.atkOf(z)));
  const darks=d=>H.up(d).filter(z=>dark(d,z));
  normal("Negative Energy",d=>darks(d).length>0,d=>{
    for(const z of darks(d))boost(z,d.atkOf(z));
  });
  define("Rose Whip",DM.equip((d,z)=>name(z.card)==="Harpie Lady",{atk:300}));
  normal("Hyper Refresh",(d,{p})=>!d.monsters(p).length &&
    H.up(d,1-p).reduce((sum,z)=>sum+d.atkOf(z),0)>d.players[p].lp,
    (d,{p})=>d.heal(p,d.players[p].lp,"effect"));
  normal("Roll of Fate",(d,{p})=>d.players[p].deck.length>0,async(d,{p})=>{
    const count=await H.die(d,p);
    await d.drawCards(p,count);
    if(!d.over)for(const c of d.players[p].deck.slice(0,count))await d.banish(c,"effect");
  });
  async function give(d,c,p){
    d.take(c);
    d.players[p].hand.push(c);
    await d.emit({type:"to-hand",card:c,why:"effect"});
  }
  normal("Pillager",(d,{p})=>d.players[1-p].hand.length>0,async(d,{p})=>{
    const c=await d.pickCard(p,"Take a card or cancel.",d.players[1-p].hand,null,{cancel:true});
    if(c)await give(d,c,p);
  });
  normal("Card Exchange",(d,{p,fromHand})=>d.players[1-p].hand.length>0 ||
    d.players[p].hand.length>(fromHand?1:0),async d=>{
    const hands=d.players.map(pl=>pl.hand.slice());
    for(const p of [0,1])for(const c of hands[p])await give(d,c,1-p);
  });
  const spirit=c=>DM.effectOf(c.no)?.spirit;
  normal("Ground Breaking",(d,{p})=>d.players[p].grave.some(spirit),async(d,{p})=>{
    const c=await d.pickCard(p,"Recover a Spirit.",d.players[p].grave,spirit);
    if(c)await d.toHand(c,"effect");
  });
  normal("Awakening from Beyond",(d,{p})=>H.graveMon(d,p).length>0,async(d,{p})=>{
    const c=await d.pickCard(p,"Recover a monster.",H.graveMon(d,p));
    if(!c)return;
    await d.toHand(c,"effect");
    if(await d.yesNo(1-p,"Draw two cards?"))await d.drawCards(1-p,2);
  });
  define("Altar of Restoration",{activate:{
    can:(d,{p})=>d.players[p].deck.length>=2 && d.players[p].grave.length>0,
    cost:async(d,{p})=>{
      for(const c of d.players[p].deck.slice(0,2))await d.banish(c,"cost");
      return true;
    },
    resolve:async(d,{p})=>{
      const c=await d.pickCard(p,"Recover a card.",d.players[p].grave);
      if(c)await d.toHand(c,"effect");
    }
  }});
  const fieldAndHands=d=>H.mons(d).map(z=>z.card)
    .concat(...d.players.map(pl=>pl.hand.filter(c=>C.isMonster(c.no))));
  normal("Giant Flood",d=>d.phase==="main1" && fieldAndHands(d).length>0,async d=>{
    for(const c of fieldAndHands(d))await d.sendToGrave(c,"effect");
  });
  normal("Deepest Impact",()=>true,async d=>{
    await H.destroyAll(d,H.mons(d));
    for(const pl of d.players){
      const amount=-Math.floor(pl.lp/2);
      pl.lp+=amount;
      await d.emit({type:"lp",p:pl.id,amount,lp:pl.lp,why:"effect"});
    }
  });
  define("Judgment Blaster",{activate:{
    can:(d,{p,fromHand})=>d.players[p].hand.length>=(fromHand?6:5)&&H.mons(d).length>0,
    cost:async(d,{p})=>{
      const cards=await d.pickCards(p,"Discard five cards.",d.players[p].hand,null,{count:5});
      if(cards?.length!==5)return false;
      for(const c of cards)await d.discard(p,c,"cost");
      return true;
    },
    resolve:d=>H.destroyAll(d,H.mons(d))
  }});

  // Summoning from the Deck always goes through the engine's placement checks.
  async function summonDeck(d,p,filter,opts={position:"choose"}){
    const c=await d.pickCard(p,"Special Summon which monster?",H.deckMon(d,p,filter));
    if(!c)return;
    await d.specialSummon(p,c,opts);
    DM.shuffle(d,d.players[p].deck);
  }
  const earth=c=>C.attribute(c.no)===DM.ATTR.EARTH;
  normal("Ice Age Panic",(d,{p})=>!d.monsters(p).length&&H.canSummonHere(d,p)&&H.deckMon(d,p,earth).length>0,
    (d,{p})=>summonDeck(d,p,earth));
  normal("Swan Maiden",(d,{p})=>H.canSummonHere(d,p)&&d.players[p].hand.some(DM.isValkyrie),async(d,{p})=>{
    const c=await d.pickCard(p,"Summon a Valkyrie.",d.players[p].hand,DM.isValkyrie);
    if(c)await d.specialSummon(p,c,{position:"choose"});
  });
  const landstar=c=>C.isMonster(c.no)&&C.level(c.no)<=3&&name(c).includes("Landstar");
  normal("Landstar Forces",(d,{p})=>H.canSummonHere(d,p)&&d.players[p].hand.some(landstar),async(d,{p})=>{
    const choices=d.players[p].hand.filter(landstar);
    while(choices.length&&H.canSummonHere(d,p)){
      const c=await d.pickCard(p,"Summon which Landstar?",choices);
      if(!c)break;
      choices.splice(choices.indexOf(c),1);
      if(d.players[p].hand.includes(c))await d.specialSummon(p,c,{defense:false});
    }
  });
  define("Poison Butterfly",{endPhase:async(d,z,p)=>{
    if(d.turnPlayer===p)await d.damage(p,500,"effect");
  }});
  define("Rainbow Snake Eingana",{onToGrave:(d,c,p)=>H.destroyAll(d,d.monsters(1-p))});
  define("Armored Centipede",{onDestroyByBattle:(d,z,p,v)=>{
    if(C.type(v.card.no)===DM.typeNo("Insect"))boost(z,500);
  }});
  define("Ancient Dragon",{onDestroyByBattle:(d,z,p)=>H.destroyAll(d,d.monsters(1-p).filter(t=>t.defense))});
  define("Forest Hunter",{onSummon:async(d,z,p,how)=>{
    if(how!=="normal"&&how!=="special")return;
    const target=await d.pickZone(p,"Banish a Beast or Beast-Warrior.",
      t=>H.isType(d,t,"Beast")||H.isType(d,t,"Beast-Warrior"),monsters);
    if(target)await d.banish(target.card,"effect");
  }});
  define("Little Red Riding Hood",{onDestroyed:async(d,z,p,why)=>{
    const warrior=c=>C.type(c.no)===DM.typeNo("Warrior")&&C.level(c.no)<=4;
    if(why==="battle"&&H.canSummonHere(d,p)&&H.deckMon(d,p,warrior).length&&
      await d.yesNo(p,"Summon a Warrior?"))await summonDeck(d,p,warrior);
  }});
  define("Ashingray",{flip:async(d,{p})=>{
    if(!await H.discardOne(d,1-p))return;
    const copy=c=>name(c)==="Ashingray";
    if(H.canSummonHere(d,p)&&H.deckMon(d,p,copy).length&&await d.yesNo(p,"Set another Ashingray?"))
      await summonDeck(d,p,copy,{faceUp:false,defense:true});
  }});
  define("Necro Soldier",{standby:async(d,z,p)=>{
    if(d.turnPlayer===p||!H.canSummonHere(d,p))return;
    const pl=d.players[p],copies=pl.hand.concat(pl.deck).filter(c=>c.no===z.card.no);
    if(!copies.length||!await d.yesNo(p,"Summon another Necro Soldier?"))return;
    const c=await d.pickCard(p,"Summon from hand or Deck?",copies);
    if(!c)return;
    const fromDeck=pl.deck.includes(c);
    await d.specialSummon(p,c,{position:"choose"});
    if(fromDeck)DM.shuffle(d,pl.deck);
  }});

  normal("Ninja Smoke Ball",(d,{p})=>d.phase==="battle"&&p!==d.turnPlayer,d=>{
    H.negateAttack(d);H.endBattle(d);
  });
  define("Fearful Earthbound",{activate:{resolve:()=>{}},onEvent:async(d,z,p,ev)=>{
    if(ev.type==="attack"&&ev.p!==p)await d.damage(ev.p,500,"effect");
  }});
  const zombies=d=>H.up(d).filter(z=>H.isType(d,z,"Zombie"));
  normal("Sun Shower",d=>zombies(d).length>0,d=>H.destroyAll(d,zombies(d)));
  normal("Infestation",d=>H.mons(d).length>0,async d=>{
    for(const z of H.up(d))boost(z,-100);
    const counts=d.players.map(pl=>d.monsters(pl.id).length);
    for(const p of [0,1])await d.damage(p,counts[p]*100,"effect");
  });

  // These entries load after the engine's initial response-window setup.
  for(const id of YUGIOH_CARDS.anime){
    if(!C.isTrap(id)&&C.icon(id)!==DM.ICON.QUICK)continue;
    const a=DM.effectOf(id).activate;
    a.when=["main","any"];
    if(["Rare Metal Soul","Infestation"].includes(C.name(id)))a.when.push("before-damage");
  }
})();
