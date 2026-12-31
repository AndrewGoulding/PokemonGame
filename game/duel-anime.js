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

  // Second batch. A token carries its stats on the summoned instance, never
  // a collection ID. Use the same summon events as the original token cards.
  const free=(d,p)=>H.canSummonHere(d,p)&&!d.liveWith("noSpecials")?5-d.monsters(p).length:0;
  const has=(d,p,n)=>d.countOnField(DM.numberOf(n),p)>0;
  const owned=(d,p,n)=>H.up(d,p).filter(z=>name(z.card)===n);
  const other=(d,z,q,p)=>z.faceUp&&q!==p;
  const permanent=(z,stats)=>z.links.push({kind:"self",stats});
  const hand=(d,l)=>d.players[l.p].hand.filter(c=>c!==l.card);
  const token=(name,type,attribute,level,atk,def)=>({name,type:DM.typeNo(type),attribute:DM.ATTR[attribute],level,atk,def});
  const copies=(d,p,title)=>d.monsters(p).filter(z=>z.card.token?.name===title);
  const setOnly=(title,can,resolve)=>define(title,{activate:{can,resolve,stays:true}});
  const noop=()=>{};
  const atAttack=(title,resolve,test=()=>true,cost)=>define(title,{activate:{
    when:"attack",can:(d,l)=>l.event.p!==l.p&&!!d.attack&&test(d,l),cost,resolve
  }});
  const onDestruction=(title,can,resolve)=>define(title,{activate:{
    when:["destroyed","battle-destroyed"],
    can:(d,l)=>!!(l.event.card?.token||C.isMonster(l.event.card?.no))&&can(d,l),resolve
  }});
  const counter=(title,test)=>define(title,{activate:{
    when:"chain",can:(d,l)=>!!l.last&&l.last.p!==l.p&&test(d,l.last,l.p),
    resolve:async(d,{prev})=>{
      prev.negated=true;
      if(prev.zone&&d.locate(prev.zone))await d.destroy(prev.zone,"negated");
    }
  }});
  const discardCost=(d,l)=>H.discardOne(d,l.p).then(Boolean);
  const tribute=async(d,p,filter=()=>true)=>{
    const legal=d.tributable(p).filter(filter);
    const z=await d.pickZone(p,"Tribute which monster?",t=>legal.includes(t),monsters);
    if(z)await d.sendToGrave(z.card,"tribute");
    return z;
  };
  const swapTop=async(d,p,c)=>{
    const deck=d.players[p].deck;
    if(!c||!deck.length)return false;
    const top=deck[0];
    d.take(c);
    deck.unshift(c);
    await d.toHand(top,"effect");
    DM.shuffle(d,deck);
    return true;
  };

  // Monster effects, equipment, and continuous modifiers.
  define("Command Angel",{
    protectsFromAttack:(d,z,p,t)=>z===t&&d.monsters(p).length>1,
    auraSelf:true,aura:(d,z,p,t,q)=>p===q&&H.isMon(d,t)&&H.isType(d,t,"Fairy")?{atk:400}:null
  });
  define("Defender Iceberg",{
    protectsFromAttack:(d,z,p,t)=>t!==z&&["Fish","Aqua","Sea Serpent"].some(type=>H.isType(d,t,type)),
    onAttacked:(d,z,p,att,res)=>{if(z.defense&&res.damageTo===1-p)res.amount=0;}
  });
  define("Last Tusk Mammoth",{shareBattleDamage:true});
  define("Ancient Giant",{endPhase:async(d,z,p)=>{
    if(p===d.turnPlayer&&z.data.attackedMonsterTurn!==d.turn)await d.damage(p,300,"effect");
  }});
  define("Sword of Soul",{onDestroyed:async(d,z,p,why)=>{
    if(why!=="battle"||!d.players[z.card.owner].grave.includes(z.card)||!H.up(d,p).length)return;
    const t=await d.pickZone(p,"Give a monster 1000 ATK?",(m,q)=>q===p&&m.faceUp,{...monsters,cancel:true});
    if(t)d.addTemp(t,{atk:1000},z.card);
  }});
  define("Pheromone Wasp",{onBattleDamage:async(d,z,p,t)=>{
    const insect=c=>C.type(c.no)===DM.typeNo("Insect")&&C.level(c.no)<=4;
    if(!t&&free(d,p)&&H.deckMon(d,p,insect).length&&await d.yesNo(p,"Summon an Insect?"))
      await summonDeck(d,p,insect);
  }});
  define("Seven Kid Goats",{onSummon:async(d,z,p,how)=>{
    if(!["normal","flip"].includes(how))return;
    const t=await d.pickZone(p,"Destroy which Beast?",(m,q)=>q!==p&&H.isType(d,m,"Beast"),monsters);
    if(!t)return;
    const atk=d.atkOf(t);
    if(await d.destroy(t,"effect"))await d.damage(1-p,atk,"effect");
  }});
  define("Necro Jar",{onDestroyed:async(d,z,p,why)=>{
    if(why!=="battle")return;
    const amount=z.data.jarDamage||0;
    for(const c of d.players[1-p].deck.slice(0,Math.floor(amount/300)))await d.sendToGrave(c,"effect");
  }});
  define("Dark Spear",{...DM.equip((d,z)=>name(z.card)==="Dark Magician",{}),givesPiercing:true});
  define("Matter Leveler",{...DM.equip((d,z)=>name(z.card)==="Gradius",{}),
    equipBattleStats:(d,z,p,t,attacking)=>attacking&&t.defense?{setAtk:d.defOf(t)+100}:null});
  setOnly("Leading Question",()=>true,noop);
  define("Leading Question",{fusionBattleBoost:800});
  setOnly("Charm of Lamentation",()=>true,noop);
  define("Charm of Lamentation",{drawIfSurvived:true});
  setOnly("Narrow Corridor",()=>true,noop);
  define("Narrow Corridor",{noAttack:(d,z,q,p,t)=>{
    const f=d.players[p].flags;
    return q!==p&&f.attackTurn===d.turn&&f.attackers.length>=2&&!f.attackers.includes(t.card.uid);
  }});
  setOnly("Purity of the Cemetery",(d,{p})=>!H.graveMon(d,p).length,async(d,l)=>{
    if(H.graveMon(d,l.p).length&&l.zone)await d.destroy(l.zone,"effect");
  });
  define("Purity of the Cemetery",{
    standby:async(d,z,p)=>{if(d.turnPlayer!==p)await d.damage(1-p,100*H.graveMon(d,1-p).length,"effect");},
    onEvent:async(d,z,p,ev)=>{
      if(ev.type==="sent-to-grave"&&ev.p===p&&C.isMonster(ev.card.no))await d.destroy(z,"effect");
    }
  });
  targeted("Energy Drain (DM)",other,async(d,z,l)=>{
    permanent(z,{setAtk:0});await d.drawCards(l.p,1);
  });
  targeted("Flaming Fist",(d,z,q,p)=>p===q&&z.faceUp&&spirit(z.card),(d,z,l)=>{
    d.addTemp(z,{atk:200},l.card);
    z.data.fist={p:l.p,turn:d.turn};
  });
  normal("Power Balance",(d,{p})=>!d.players[p].hand.length&&d.players[1-p].hand.length>=2,async(d,{p})=>{
    const cards=d.players[1-p].hand;
    const selected=await d.pickCards(1-p,"Discard half your hand.",cards,null,{count:Math.floor(cards.length/2)});
    for(const c of selected||[])await d.discard(1-p,c,"effect");
    if(selected?.length)await d.drawCards(p,selected.length);
  });
  const fireFiend=c=>C.type(c.no)===DM.typeNo("Fiend")&&C.attribute(c.no)===DM.ATTR.FIRE;
  normal("Aetonyx Flame",(d,{p})=>d.players[p].flags.attackTurn!==d.turn&&
    (H.mons(d).length>0||H.graveMon(d,p,fireFiend).length>0),async(d,{p})=>{
    d.players[p].flags.noAttackTurn=d.turn;
    await H.destroyAll(d,H.mons(d).filter(z=>!H.isType(d,z,"Fiend")||!H.isAttr(d,z,"FIRE")));
    const pool=H.graveMon(d,p,fireFiend);
    if(pool.length&&free(d,p)&&await d.yesNo(p,"Revive a FIRE Fiend?")){
      const c=await d.pickCard(p,"Which Fiend?",pool);
      if(c)await d.specialSummon(p,c,{position:"choose"});
    }
  });
  const junk=c=>["Machine","Warrior"].some(t=>C.type(c.no)===DM.typeNo(t));
  normal("Junk Dealer",(d,{p})=>free(d,p)&&H.graveMon(d,p,junk).length,async(d,{p})=>{
    const pool=H.graveMon(d,p,junk),max=Math.min(2,pool.length,free(d,p));
    if(!max)return;
    const count=max===2&&await d.yesNo(p,"Revive two monsters?")?2:1;
    const cards=await d.pickCards(p,"Revive which monsters?",pool,null,{count});
    for(const c of cards||[]){
      if(!d.players[p].grave.includes(c))continue;
      const z=await d.specialSummon(p,c,{defense:false});
      if(!z)continue;
      z.data.base={atk:Math.floor(C.atk(c.no)/2)};
      z.data.cannotAttackTurn=z.data.noTributeTurn=d.turn;
    }
  });
  define("Soldier Revolt",{activate:{when:"main",
    can:(d,{p})=>d.phase==="main1"&&["Science Soldier","Cyber Soldier of Darkworld","Kinetic Soldier"].every(n=>has(d,p,n)),
    resolve:async(d,{p})=>{
      d.players[p].flags.noBattleThisTurn=d.turn;
      for(const c of d.players[1-p].hand.slice())await d.sendToGrave(c,"effect");
      await H.destroyAll(d,d.allZones(1-p));
    }
  }});
  const thumb=(d,z)=>z.faceUp&&name(z.card)==="Tom Thumb"&&z.placedTurn<d.turn;
  const giants=(d,p)=>d.players[p].hand.concat(d.players[p].deck).filter(c=>name(c)==="Globerman");
  define("Globerman",{specialOnly:true,namedSummonOnly:true});
  define("Giant's Training",{activate:{
    can:(d,{p})=>giants(d,p).length&&d.tributable(p).some(z=>thumb(d,z)),
    cost:async(d,l)=>!!await tribute(d,l.p,z=>thumb(d,z)),
    resolve:async(d,{p})=>{
      const c=await d.pickCard(p,"Summon Globerman.",giants(d,p));
      if(!c)return;
      const deck=d.players[p].deck,fromDeck=deck.includes(c);
      await d.specialSummon(p,c,{byRule:true,position:"choose"});
      if(fromDeck)DM.shuffle(d,deck);
    }
  }});
  define("Goddess Erda's Guidance",{activate:{
    can:(d,l)=>hand(d,l).some(c=>C.isSpell(c.no))&&d.players[l.p].grave.some(c=>C.isTrap(c.no))&&
      d.players[l.p].zones.slice(5,10).filter(z=>!z).length>(l.fromHand?1:0),
    cost:async(d,{p})=>{
      const c=await d.pickCard(p,"Send a Spell to the GY.",d.players[p].hand,c=>C.isSpell(c.no));
      if(!c)return false;
      await d.sendToGrave(c,"cost");return true;
    },
    resolve:async(d,{p})=>{
      const i=d.freeSpellZone(p);
      if(i<0)return;
      const c=await d.pickCard(p,"Set which Trap?",d.players[p].grave,c=>C.isTrap(c.no));
      if(!c)return;
      d.take(c);
      const zone=d.players[p].zones[i]=DM.newZone(c,{faceUp:false,placedTurn:d.turn});
      d.players[p].flags.setSpellTurn=d.turn;
      await d.emit({type:"set-spell",p,i,zone,card:c});
    }
  }});

  async function tokens(d,p,n,stats,defense=true){
    for(let i=0;i<n&&free(d,p);i++){
      const z=await d.summonToken(p,stats,{defense});
      if(!z)break;
      if(["Shield Token","Tank Token"].includes(stats.name))z.data.noTributeSummon=true;
      if(["Robot Token","Shield Token"].includes(stats.name))z.data.cannotAttack=true;
    }
  }
  function copyToken(d,z,title,current){
    const no=z.card.no;
    const stats=current?d.stats(z):z.card.token||{
      atk:C.atk(no),def:C.def(no),level:C.level(no),type:C.type(no),attribute:C.attribute(no)
    };
    return {...stats,name:title};
  }
  async function summonCopy(d,p,stats){
    if(!free(d,p))return;
    const choice=await d.choose(p,"Summon in which position?",[{label:"Attack",defense:false},{label:"Defense",defense:true}]);
    return d.summonToken(p,stats,{defense:!!choice?.defense});
  }
  targeted("Cell Division",(d,z,q,p)=>free(d,p)&&H.isType(d,z,"Insect")&&H.lvl(d,z)<=3,
    (d,z,{p})=>summonCopy(d,p,copyToken(d,z,"Cell Division Token",false)));
  targeted("Natural Selection",(d,z,q,p)=>p!==d.turnPlayer&&other(d,z,q,p)&&free(d,p),async(d,z,{p})=>{
    const stats=copyToken(d,z,"Selection Token",true);
    if(!await d.destroy(z,"effect"))return;
    const copy=await summonCopy(d,p,stats);
    if(copy)copy.data.destroyAtEnd=d.turn;
  });
  const bronze=token("Bronze Knight Token","Warrior","EARTH",1,500,500);
  define("Bronze Knights",{activate:{
    can:(d,l)=>free(d,l.p)&&hand(d,l).length>0,
    cost:async(d,l)=>{
      const h=d.players[l.p].hand;
      const options=Array.from({length:Math.min(free(d,l.p),h.length)},(_,i)=>({label:String(i+1),count:i+1}));
      const o=await d.choose(l.p,"How many cards will you discard?",options);
      if(!o)return false;
      const selected=await d.pickCards(l.p,"Choose cards to discard.",h,null,{count:o.count});
      if(selected?.length!==o.count)return false;
      l.data.count=o.count;
      for(const c of selected)await d.discard(l.p,c,"cost");
      return true;
    },
    resolve:(d,l)=>tokens(d,l.p,l.data.count,bronze,false)
  }});
  normal("Shield Wall",(d,{p})=>free(d,p)>=4,
    (d,{p})=>tokens(d,p,4,token("Shield Token","Rock","EARTH",1,0,1000)));
  define("KC-1 Crayton",{selfStats:(d,z,p)=>({atk:500*copies(d,p,"Tank Token").length})});
  normal("Tank Corps",(d,{p})=>free(d,p)>=3&&has(d,undefined,"KC-1 Crayton"),
    (d,{p})=>tokens(d,p,3,token("Tank Token","Machine","EARTH",4,500,1200)));
  const robot=token("Robot Token","Machine","WIND",1,0,0);
  define("Toy Robot Box",{activate:{
    can:(d,l)=>hand(d,l).length>0&&free(d,l.p)>=3,cost:discardCost,
    resolve:(d,{p})=>tokens(d,p,3,robot)
  }});
  define("Air Fortress Ziggurat",{
    specialOnly:true,namedSummonOnly:true,
    immuneTo:(d,z,p,l)=>l.p!==p&&(C.isSpell(l.card.no)||C.isTrap(l.card.no)),
    endPhase:async(d,z,p)=>{if(p===d.turnPlayer)await tokens(d,p,1,robot);}
  });
  const fortress=c=>name(c)==="Air Fortress Ziggurat";
  define("Sky Union",{activate:{
    can:(d,{p})=>d.tributable(p).length>=3&&d.players[p].deck.some(fortress),
    cost:async(d,{p})=>{
      const legal=d.tributable(p);
      const zones=await d.pickZones(p,"Tribute three monsters.",z=>legal.includes(z),{...monsters,count:3});
      if(zones?.length!==3)return false;
      for(const z of zones)await d.sendToGrave(z.card,"tribute");
      return true;
    },
    resolve:(d,{p})=>summonDeck(d,p,fortress,{byRule:true,defense:false})
  }});
  atAttack("Aura Armor",async(d,{p})=>{
    H.negateAttack(d);
    if(!free(d,p))return;
    const z=await summonCopy(d,p,token("Player Token","Warrior","EARTH",4,0,0));
    if(!z)return;
    await d.payLp(p,Math.floor(d.players[p].lp/2));
    z.links.push({kind:"self",stats:()=>({setAtk:d.players[p].lp,setDef:d.players[p].lp})});
  },(d,l)=>!l.event.target&&d.players[l.p].lp<=2000&&free(d,l.p));
  const girl="Dark Magician Girl";
  define("Magical Pigeon",{activate:{
    can:(d,{p})=>free(d,p)>=1&&has(d,p,girl),
    cost:async(d,{p})=>{
      const z=await d.pickZone(p,"Return Dark Magician Girl.",t=>owned(d,p,girl).includes(t),monsters);
      if(!z)return false;
      await d.toHand(z.card,"cost");return true;
    },
    resolve:async(d,{p})=>{
      await tokens(d,p,2,token("Pigeon Token","Winged Beast","WIND",1,0,0));
      d.players[p].flags.pigeons=d.turn;
    }
  }});
  DM.returnPigeons=async(d,p)=>{
    const flock=copies(d,p,"Pigeon Token"),c=d.players[p].hand.find(c=>name(c)===girl);
    if(!c||!flock.length||!await d.yesNo(p,"Destroy your Pigeons and summon Dark Magician Girl?"))return;
    if(await H.destroyAll(d,flock)===flock.length)await d.specialSummon(p,c,{position:"choose"});
  };
  define("Necro Wall",{endPhase:async(d,z,p)=>{
    if(p!==d.turnPlayer||!free(d,p))return;
    const count=H.up(d,p).filter(t=>t!==z&&H.isType(d,t,"Zombie")).length;
    if(count&&await d.yesNo(p,"Summon Necro Wall Tokens?"))
      await tokens(d,p,count,token("Necro Wall Token","Zombie","DARK",1,0,0));
  }});

  // Chain responses and battle windows.
  define("Shadow Balance",{activate:{
    when:["summoned","flip-summoned","special-summoned"],
    can:(d,l)=>l.event.p!==l.p&&d.monsters(1-l.p).length>d.monsters(l.p).length,
    resolve:async(d,{p})=>{
      const count=d.monsters(1-p).length-d.monsters(p).length;
      if(count<=0)return;
      const chosen=await d.pickZones(1-p,"Destroy monsters to balance the field.",(z,q)=>q!==p,{...monsters,count});
      if(chosen)await H.destroyAll(d,chosen);
    }
  }});
  define("Celebration of Creation",{activate:{
    when:"special-summoned",
    can:(d,l)=>l.p!==d.turnPlayer&&!!l.event.byEffect,
    resolve:async d=>{
      d.flags.toEnd=d.turn;H.negateAttack(d);H.endBattle(d);
      await d.emit({type:"skip",p:d.turnPlayer,phase:"to-end"});
    }
  }});
  counter("Jurassic Heart",(d,prev)=>C.isTrap(prev.card.no)&&prev.targets?.some(z=>H.isType(d,z,"Dinosaur")));
  counter("Guardian Force",(d,prev,p)=>C.isSpell(prev.card.no)&&!H.graveMon(d,p,c=>name(c).includes("Guardian")).length);
  const ownLoss=(d,l)=>l.p===l.event.p;
  onDestruction("Wish of Final Effort",ownLoss,(d,l)=>d.heal(l.p,l.event.destroyedAtk??C.atk(l.event.card.no),"effect"));
  onDestruction("Rebirth Tablet",(d,{p})=>free(d,p)&&H.graveMon(d,p).length,async(d,{p})=>{
    const c=await d.pickCard(p,"Revive a monster.",H.graveMon(d,p));
    if(c)await d.specialSummon(p,c,{position:"choose"});
  });
  const levelFour=c=>C.level(c.no)===4;
  const canFour=(d,p)=>free(d,p)&&H.deckMon(d,p,levelFour).length;
  onDestruction("Flat Lv 4",(d,l)=>ownLoss(d,l)&&(canFour(d,0)||canFour(d,1)),async(d,{p})=>{
    for(const q of [p,1-p])if(canFour(d,q)&&await d.yesNo(q,"Summon a Level 4 monster?"))await summonDeck(d,q,levelFour);
  });
  const burned=d=>d.players.filter(pl=>pl.flags.lostBackRow===d.turn);
  normal("Mystic Eruption",d=>burned(d).length>0,async d=>{
    for(const pl of burned(d))await d.damage(pl.id,1000,"effect");
  });
  const matching=d=>H.up(d).filter(z=>H.up(d,1-d.controllerOf(z)).some(t=>d.name(t.card)===d.name(z.card)));
  normal("Vow of Tribe",d=>matching(d).length>0,d=>{
    for(const z of matching(d))z.data.cannotAttackTurn=d.turn;
  });
  define("Card Guard",{activate:{
    can:(d,l)=>hand(d,l).length>0,cost:discardCost,
    resolve:(d,{p})=>{d.players[p].flags.guardTurn=d.turn;}
  }});
  normal("Dark Wall of Wind",()=>true,(d,{p})=>{
    d.players[p].flags.windTurn=d.turn;
    if(d.attack&&d.attack.p!==p&&!d.attack.target)H.negateAttack(d);
  });
  const stop=d=>{H.negateAttack(d);H.endBattle(d);};
  atAttack("Command Silencer",async(d,{p})=>{stop(d);await d.drawCards(p,1);});
  const isSpell=c=>C.isSpell(c.no);
  atAttack("Wotan's Judgment",stop,(d,{p})=>d.players[p].hand.some(isSpell)&&d.players[p].deck.length>0,
    async(d,{p})=>swapTop(d,p,await d.pickCard(p,"Return which Spell?",d.players[p].hand,isSpell)));
  const wotan=c=>name(c)==="Wotan's Judgment";
  define("Fricka's Mediation",{activate:{
    can:(d,{p})=>d.players[p].grave.some(wotan),
    cost:async(d,{p})=>{
      const c=d.players[p].grave.find(wotan);
      if(!c)return false;
      await d.banish(c,"cost");return true;
    },
    resolve:(d,{p})=>{d.players[p].flags.fricka=d.turn;}
  }});
  define("Rescuer from the Grave",{graveQuick:{
    speed:2,when:"attack",can:(d,l)=>l.p!==l.event.p&&d.players[l.p].grave.length>=5,
    cost:async(d,{p})=>{
      const cards=await d.pickCards(p,"Banish five cards.",d.players[p].grave,null,{count:5});
      if(cards?.length!==5)return false;
      for(const c of cards)await d.banish(c,"cost");
      return true;
    },resolve:stop
  }});
  atAttack("Contagion of Madness",(d,{p})=>{if(d.attack)d.attack.shareWith=p;});
  const ladies=d=>H.up(d).filter(z=>["Harpie Lady","Cyber Harpie Lady","Harpie Lady 1","Harpie Lady 2","Harpie Lady 3"].includes(name(z.card)));
  atAttack("Harpie Lady Sparrow Formation",(d,{p})=>{if(d.attack)d.attack.noDamageTo=p;},d=>ladies(d).length>=2);
  define("Reduction Barrier",{activate:{when:"before-damage",
    can:d=>!!d.attack,resolve:(d,{p})=>{if(d.attack)d.attack.reduceFor=p;}
  }});
  atAttack("Attack Guidance Barrier",async(d,{p})=>{
    const t=await d.pickZone(p,"Redirect to a defending monster.",(z,q)=>q===p&&z.defense,monsters);
    if(!d.attack||!t)return;
    d.attack.target=t;d.attack.endAfter=true;d.addTemp(t,{def:600});
  },(d,{p})=>d.monsters(p).some(z=>z.defense));
  define("Ambush Shield",{activate:{
    can:(d,{p})=>d.tributable(p).some(z=>H.up(d).some(t=>t!==z)),
    cost:async(d,l)=>{
      const z=await d.pickZone(l.p,"Tribute which monster?",t=>d.tributable(l.p).includes(t)&&H.up(d).some(m=>m!==t),monsters);
      if(!z)return false;
      l.data.def=d.defOf(z);await d.sendToGrave(z.card,"tribute");return true;
    },
    target:(d,l)=>H.target(d,l,"Increase whose ATK?",z=>z.faceUp,monsters),
    resolve:(d,l)=>{const z=H.t(d,l);if(z?.faceUp)boost(z,l.data.def);}
  }});

  // These entries load after the engine's initial response-window setup.
  for(const id of YUGIOH_CARDS.anime){
    if(!C.isTrap(id)&&C.icon(id)!==DM.ICON.QUICK)continue;
    const a=DM.effectOf(id).activate;
    a.when??=["main","any"];
    if(["Rare Metal Soul","Infestation","Ambush Shield"].includes(C.name(id)))a.when.push("before-damage");
  }
})();
