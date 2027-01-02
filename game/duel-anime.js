// Card behavior for the original-series import. Register after the standard effects.
(() => {
  "use strict";
  const DM=DuelMonsters,{define,H,card:C}=DM;
  const name=c=>c.token?.copyNo?c.token.name:C.name(c.no);
  const boost=(d,z,atk)=>d.addLink(z,{kind:"self",stats:{atk}});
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
  targeted("Watch Tranquilizer",(d,z,q,p)=>z.faceUp&&q!==p,(d,z)=>boost(d,z,-100*H.lvl(d,z)));
  // Apply the permanent increase before temporary multipliers. Snapshot it
  // once so later equipment and bonuses are not tripled as well.
  targeted("Negative Energy Generator",dark,async(d,z)=>{
    const factor=d.temp.reduce((n,t)=>t.zone===z?n*(t.stats?.atkMult||1):n,1);
    await boost(d,z,2*d.atkOf(z)/factor);
  });
  const darks=d=>H.up(d).filter(z=>dark(d,z));
  normal("Negative Energy",d=>darks(d).length>0,async d=>{
    for(const z of darks(d))await boost(d,z,d.atkOf(z));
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
    const summoned=await d.specialSummon(p,c,opts);
    DM.shuffle(d,d.players[p].deck);
    return summoned;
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
  define("Armored Centipede",{onDestroyByBattle:async(d,z,p,v)=>{
    if(C.type(v.card.no)===DM.typeNo("Insect"))await boost(d,z,500);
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
  define("Ashingray",{flip:(d,{p})=>H.discardOne(d,1-p),
    onDestroyed:async(d,z,p,why)=>{
      if(why!=="battle")return;
      const copy=c=>name(c)==="Ashingray";
      if(H.canSummonHere(d,p)&&H.deckMon(d,p,copy).length&&await d.yesNo(p,"Set another Ashingray?"))
        await summonDeck(d,p,copy,{faceUp:false,defense:true});
    }
  });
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
    for(const z of H.up(d))await boost(d,z,-100);
    const counts=d.players.map(pl=>d.monsters(pl.id).length);
    for(const p of [0,1])await d.damage(p,counts[p]*100,"effect");
  });

  // Second batch. A token carries its stats on the summoned instance, never
  // a collection ID. Use the same summon events as the original token cards.
  const free=(d,p)=>H.canSummonHere(d,p)&&!d.liveWith("noSpecials")?5-d.monsters(p).length:0;
  const has=(d,p,n)=>d.countOnField(DM.numberOf(n),p)>0;
  const owned=(d,p,n)=>H.up(d,p).filter(z=>name(z.card)===n);
  const other=(d,z,q,p)=>z.faceUp&&q!==p;
  const permanent=(d,z,stats)=>d.addLink(z,{kind:"self",stats});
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
  const counter=(title,test,allowOwnChain=false)=>define(title,{activate:{
    when:"chain",allowOwnChain,can:(d,l)=>!!l.last&&(allowOwnChain||l.last.p!==l.p)&&test(d,l.last,l.p),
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
    globalAttackProtection:true,
    protectsFromAttack:(d,z,p,t)=>t!==z&&["Fish","Aqua","Sea Serpent"].some(type=>H.isType(d,t,type)),
    skipCalculation:(d,z,atk)=>z.defense&&atk<d.defOf(z)
  });
  define("Last Tusk Mammoth",{shareBattleDamage:true});
  define("Ancient Giant",{endPhase:async(d,z,p)=>{
    if(p===d.turnPlayer&&z.data.attackedMonsterTurn!==d.turn)await d.damage(p,300,"effect");
  }});
  define("Sword of Soul",{onDestroyed:async(d,z,p,why)=>{
    if(why!=="battle"||!d.players[z.card.owner].grave.includes(z.card)||!H.up(d,p).length)return;
    const t=await d.pickZone(p,"Give a monster 1000 ATK?",(m,q)=>q===p&&m.faceUp,{...monsters,cancel:true});
    if(t)await d.addTemp(t,{atk:1000},z.card);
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
    await d.checkBurn(1-p,atk);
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
  define("Leading Question",{aura:(d,s,p,z,q,stats)=>{
    const battle=d.attack||d.damageBattle;
    if(p===q&&battle?.target&&!battle.negated&&(z===battle.attacker||z===battle.target)&&
       C.kind(z.card.no)==="fusion"&&stats.level<=4)return {atk:800};
  }});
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
    await permanent(d,z,{setAtk:0});await d.drawCards(l.p,1);
  });
  targeted("Flaming Fist",(d,z,q,p)=>p===q&&z.faceUp&&spirit(z.card),async(d,z,l)=>{
    await d.addTemp(z,{atk:200},l.card);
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
      z.data.cannotAttackTurn=z.data.noTributeSummonTurn=d.turn;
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
    return {...stats,name:title,artNo:z.card.token?.artNo || no};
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
    can:(d,{p})=>d.tributeLimit(p)>=3&&d.tributable(p).length>=3&&d.players[p].deck.some(fortress),
    cost:async(d,{p})=>{
      if(d.tributeLimit(p)<3)return false;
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
  counter("Jurassic Heart",(d,prev)=>C.isTrap(prev.card.no)&&prev.targets?.some(z=>H.isType(d,z,"Dinosaur")),true);
  counter("Guardian Force",(d,prev,p)=>C.isSpell(prev.card.no)&&d.monsters(p).some(z=>guardian(d,z)));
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
  atAttack("Harpie Lady Sparrow Formation",d=>H.negateAttack(d),d=>ladies(d).length>=2);
  define("Reduction Barrier",{activate:{when:"before-damage",
    can:d=>!!d.attack,resolve:(d,{p})=>{if(d.attack)d.attack.reduceFor=p;}
  }});
  atAttack("Attack Guidance Barrier",async(d,{p})=>{
    const t=await d.pickZone(p,"Redirect to a defending monster.",(z,q)=>q===p&&z.defense,monsters);
    if(!d.attack||!t)return;
    d.attack.target=t;d.attack.endAfter=true;await d.addTemp(t,{def:600});
  },(d,{p})=>d.monsters(p).some(z=>z.defense));
  const shieldRecipients=(d,p)=>H.up(d,d.opts.controllers?.[p]?.ai?p:null);
  define("Ambush Shield",{activate:{
    can:(d,{p})=>d.tributable(p).some(z=>shieldRecipients(d,p).some(t=>t!==z)),
    cost:async(d,l)=>{
      const z=await d.pickZone(l.p,"Tribute which monster?",t=>d.tributable(l.p).includes(t)&&shieldRecipients(d,l.p).some(m=>m!==t),monsters);
      if(!z)return false;
      l.data.def=d.defOf(z);await d.sendToGrave(z.card,"tribute");return true;
    },
    target:(d,l)=>H.target(d,l,"Increase whose ATK?",z=>z.faceUp,monsters),
    resolve:async(d,l)=>{const z=H.t(d,l);if(z?.faceUp)await d.addTemp(z,{atk:l.data.def},l.card);}
  }});

  // Original-series batch three.
  atAttack("Parasite Worm",async(d,{p})=>{
    let total=0;
    for(const z of d.monsters(1-p).slice()){
      if(!d.locate(z))continue;
      const atk=d.atkOf(z);
      if(await d.destroy(z,"effect"))total+=atk;
    }
    if(total)await d.damage(1-p,total,"effect");
  });
  normal("Prophecy",(d,{p})=>d.players[1-p].hand.length>0,async(d,{p})=>{
    const cards=d.players[1-p].hand;
    if(!cards.length)return;
    const c=cards[Math.floor(d.rng()*cards.length)];
    const guess=await d.choose(p,"Predict the card’s ATK.",["Above 2000","Below 2000"]);
    await d.emit({type:"reveal",card:c,p:1-p});
    const atk=C.atk(c.no);
    if(C.isMonster(c.no)&&atk>=0&&(guess==="Above 2000"?atk>2000:atk<2000)&&
      await d.yesNo(p,"Take "+name(c)+"?"))await give(d,c,p);
  });
  targeted("Beckon to the Dark",(d,z,q,p)=>q!==p,(d,z)=>d.sendToGrave(z.card,"effect"));
  normal("Mask of Impregnability",()=>true,d=>{
    for(const pl of d.players)pl.flags.fricka=d.turn;
  });
  define("Spiritualistic Medium",{activate:{
    can:(d,l)=>d.phase==="main1"&&hand(d,l).length>0&&H.up(d).length>0,
    targetFirst:true,target:(d,l)=>H.target(d,l,"Boost which monster?",z=>z.faceUp,monsters),
    cost:async(d,l)=>{
      const cards=hand(d,l);
      const picked=await d.pickCards(l.p,"Discard for 500 ATK each.",cards,null,{min:1,count:cards.length});
      if(!picked?.length)return false;
      l.data.count=picked.length;
      for(const c of picked)await d.discard(l.p,c,"cost");
      return true;
    },
    resolve:(d,l)=>{
      const z=H.t(d,l);
      if(z?.faceUp)return d.applyModifier(z,{zone:z,stats:{atk:500*l.data.count},src:l.card,until:"battle-end"},true);
    }
  }});
  atAttack("Eye of Ujat",async(d,{p,event})=>{
    const z=event.attacker;
    if(d.locate(z)&&d.controllerOf(z)!==p&&await d.takeControl(z,p)){
      z.data.returnAtEnd={to:1-p,turn:d.turn};
      H.negateAttack(d);
    }
  },(d,{p})=>d.freeMonsterZone(p)>=0);
  normal("Arduous Decision",(d,{p})=>free(d,p)&&!d.liveWith("preventDraw",p)&&!d.liveWith("noOtherDraws",1-p)&&d.players[p].deck.length>=2,async(d,{p})=>{
    const pair=d.players[p].deck.slice(0,2);
    if(pair.length!==2||await d.drawCards(p,2)!==2||d.over)return;
    const side=await d.choose(1-p,"Choose a hand.",["Left","Right"]);
    const chosen=pair[side==="Right"?1:0];
    if(d.players[p].hand.includes(chosen)&&C.isMonster(chosen.no))await d.specialSummon(p,chosen,{ignoreConditions:true,position:"choose"});
    for(const c of pair)if(d.players[p].hand.includes(c))await d.sendToGrave(c,"effect");
  });
  onDestruction("Vessel of Illusion",(d,l)=>spirit(l.event.card)&&free(d,l.p),
    (d,{p,event})=>summonCopy(d,p,copyToken(d,{card:event.card},"Spirit Token",false)));
  atAttack("Magician's Selection",async(d,{p})=>{
    H.negateAttack(d);
    const enemy=H.up(d,1-p);
    const low=Math.min(...enemy.map(z=>d.atkOf(z)));
    const z=await d.pickZone(p,"Destroy the weakest monster.",t=>enemy.includes(t)&&d.atkOf(t)===low,monsters);
    if(z)await d.destroy(z,"effect");
  },(d,{p})=>H.up(d,p).some(z=>H.isType(d,z,"Spellcaster")));
  const sages=["Dark Sage","Dark Magician","Dark Magician Girl","Magician of Black Chaos"];
  normal("Ragnarok",(d,{p})=>H.up(d).filter(z=>sages.includes(name(z.card))).length>=2&&d.monsters(1-p).length>0,
    async(d,{p})=>{
      const pl=d.players[p];
      for(const c of [...pl.hand,...pl.deck,...pl.grave])if(C.isMonster(c.no))await d.banish(c,"effect");
      await H.destroyAll(d,d.monsters(1-p).slice());
    });
  normal("Obedience",()=>true,d=>{d.flags.obedience=d.turn;});
  const energySource=(d,p,z)=>H.up(d,p).some(t=>t!==z);
  define("Reflect Energy",{activate:{
    can:(d,{p})=>d.tributable(p).some(z=>energySource(d,p,z)),
    cost:async(d,{p})=>!!await tribute(d,p,z=>energySource(d,p,z)),
    target:(d,l)=>H.target(d,l,"Whose ATK becomes damage?",(z,q)=>q===l.p&&z.faceUp,monsters),
    resolve:async(d,l)=>{
      const z=H.t(d,l);
      if(z?.faceUp&&d.controllerOf(z)===l.p)await d.damage(1-l.p,d.atkOf(z),"effect");
    }
  }});
  const threatened=(d,p,e)=>e.res.attackerDies&&d.controllerOf(e.attacker)===p?"attackerDies":
    e.res.targetDies&&d.controllerOf(e.target)===p?"targetDies":null;
  define("Soul Shield",{battleRescue:true,activate:{
    when:"battle-loss",can:(d,{p,event:e})=>d.players[p].lp>1&&!!threatened(d,p,e),
    cost:async(d,{p})=>{await d.payLp(p,Math.floor(d.players[p].lp/2));return true;},
    resolve:(d,{p,event:e})=>{
      const loss=threatened(d,p,e);
      if(!loss)return;
      e.res[loss]=false;
      if(e.res.damageTo===p)e.res.amount=0;
      H.endBattle(d);
    }
  }});
  define("Kung Fu Nyan Nyan",{
    standby:async(d,z,p)=>{
      if(p===d.turnPlayer&&!z.defense&&z.data.rested){
        await boost(d,z,300);
        z.data.training=(z.data.training||0)+1;
        z.data.rested=false;
      }
    },
    endPhase:async(d,z,p)=>{
      if(p!==d.turnPlayer)return;
      z.data.rested=!z.attackedThisTurn;
      if(!z.data.rested&&z.data.training){await boost(d,z,-300);z.data.training--;}
    }
  });
  const valk=z=>z.faceUp&&DM.isValkyrie(z.card);
  targeted("Rainbow Bridge Bifrost",(d,z,q,p)=>valk(z)&&H.up(d,p).some(valk),
    (d,z,l)=>d.addTemp(z,{atk:500*d.players[1-l.p].banished.filter(c=>C.isMonster(c.no)).length},l.card));
  const dragons=(d,p)=>H.deckMon(d,p,c=>C.type(c.no)===DM.typeNo("Dragon"));
  define("Flying Dragon Whirl",{activate:{
    can:(d,{p})=>H.up(d,p).length>0&&dragons(d,p).length>0,
    targetFirst:true,target:(d,l)=>H.target(d,l,"Choose your monster.",(z,q)=>z.faceUp&&q===l.p,monsters),
    resolve:async(d,l)=>{
      const z=H.t(d,l);
      if(!z?.faceUp)return;
      const chosen=await d.pickCards(l.p,"Send up to four Dragons.",dragons(d,l.p),null,{min:1,count:4});
      let sent=0;
      for(const c of chosen||[]){
        await d.sendToGrave(c,"effect");
        if(d.players[l.p].grave.includes(c))sent++;
      }
      DM.shuffle(d,d.players[l.p].deck);
      if(d.locate(z))await d.addTemp(z,{atk:300*sent},l.card);
    }
  }});
  counter("Snowfall Sword",(d,prev,p)=>{
    const a=d.attack?.attacker;
    return (C.isSpell(prev.card.no)||C.isTrap(prev.card.no))&&a&&d.attack.p===p&&H.isType(d,a,"Warrior")&&
      a.links.some(k=>k.kind==="equip"&&C.isSpell(k.from.card.no));
  });
  targeted("Negate Defense",(d,z,q,p)=>q!==p&&z.defense,async(d,z)=>{
    await d.changePosition(z,false);
    if(d.locate(z))z.data.positionLocked=true;
  });
  define("Blocken",{
    onEvent:async(d,z,p,e)=>{
      if(e.type==="attack"&&e.p!==p&&d.attack?.target&&d.attack.target!==z&&
          d.controllerOf(d.attack.target)===p&&await d.yesNo(p,"Redirect this attack to Blocken?")){
        d.attack.target=e.target=z;
      }
    },
    onLeave:async(d,z,p)=>{
      const match=c=>name(c)==="Lengard";
      if(free(d,p)&&H.deckMon(d,p,match).length)await summonDeck(d,p,match,{defense:false});
    }
  });
  define("Lengard",{preventBattleDamage:async(d,z,p)=>
    await d.yesNo(p,"Destroy Lengard to prevent battle damage?")&&await d.destroy(z,"effect")});
  setOnly("Counterbalance",()=>true,noop);
  define("Counterbalance",{endPhase:async d=>{
    const count=d.players.reduce((n,pl)=>n+d.monsters(pl.id).length+pl.banished.filter(c=>C.isMonster(c.no)).length,0);
    for(const c of d.players[d.turnPlayer].deck.slice(0,count))await d.sendToGrave(c,"effect");
  }});

  // Armor is a series, not a name match (e.g. Armored Centipede).
  const armor=c=>!!DM.effectOf(c.no)?.armor;
  const suits=(d,p)=>H.up(d,p).filter(z=>armor(z.card));
  const hasSuit=(d,p)=>suits(d,p).length>0;
  const armorNames=["Active Guard","Big Bang Blow","Double Cloth Armor","Over Boost",
    "Psychic Armor Head","Advanced Shield","Burning Knuckle","Buster Knuckle",
    "Buster Pyle","Jet Gauntlet","Black Hole Shield","Trap Buster"];
  define(armorNames,{
    armor:true,
    cannotAttack:(d,z,p)=>{
      const f=d.players[p].flags;
      return f.armorTurn===d.turn&&f.armorAttacker!==z.card.uid;
    },
    directAttack:(d,z,p)=>!!d.liveWith("armorDirect",p),
    declareAttack:(d,z,p,target)=>{
      const f=d.players[p].flags;
      f.armorTurn=d.turn;f.armorAttacker=z.card.uid;
      if(!target&&d.monsters(1-p).length&&z.data.directTurn!==d.turn){
        const source=d.liveWith("armorDirect",p);
        if(source)source.data.destroyAtEnd=d.turn;
      }
    },
    redirectAttack:async(d,z,p,att)=>{
      const others=suits(d,p).filter(t=>t.card.no!==z.card.no&&d.canBeAttacked(t,p,att));
      if(!others.length||!await d.yesNo(p,"Redirect to another Armor monster?"))return z;
      return await d.pickZone(p,"Which Armor takes the attack?",m=>others.includes(m),monsters)||z;
    }
  });
  define("Over Boost",{armorDirect:true});
  define("Advanced Shield",{normalIf:hasSuit,flipIf:hasSuit,summonIf:hasSuit,cannotAttack:()=>true});
  define("Double Cloth Armor",{cannotAttack:(d,z,p)=>d.turnPlayer===p,
    onBattle:async(d,z,p,att)=>{
      if(d.turnPlayer===p)return;
      const atk=d.atkOf(att);
      await d.checkBurn(1-p,Math.floor(atk/2));
      if(await d.destroy(att,"effect"))await d.damage(1-p,Math.floor(atk/2),"effect");
      if(d.locate(z))await d.destroy(z,"effect");
    }
  });
  define("Psychic Armor Head",{
    replaceNormalDraw:async(d,z,p)=>{
      const cards=H.deckMon(d,p,armor);
      if(!cards.length||!await d.yesNo(p,"Search for Armor instead of drawing?"))return false;
      const c=await d.pickCard(p,"Choose an Armor monster.",cards);
      if(!c)return false;
      await d.toHand(c,"search");await d.emit({type:"reveal",p,card:c});
      DM.shuffle(d,d.players[p].deck);
      return true;
    },
    graveStandby:async(d,c,p)=>{
      if(d.turnPlayer===p&&free(d,p)&&await d.yesNo(p,"Revive Psychic Armor Head?"))
        await d.specialSummon(p,c,{defense:false});
    }
  });
  const armorQuick=(title,eff)=>{
    const action={speed:2,battleAction:true,when:"any",...eff};
    define(title,{quick:action,ignition:action});
  };
  armorQuick("Active Guard",{
    can:(d,{p,zone,chain})=>!d.damagePrevented(p)&&!chain?.some(l=>l.zone===zone),
    resolve:(d,{p,zone})=>{
      d.players[p].flags.safeThrough=d.turn;
      if(d.locate(zone))zone.data.destroyAtEnd=d.turn;
    }
  });
  armorQuick("Jet Gauntlet",{
    can:(d,{p})=>d.players[p].flags.guardTurn!==d.turn&&H.up(d,1-p).some(z=>!z.defense),
    targetFirst:true,
    target:(d,l)=>H.target(d,l,"Destroy which attacker?",(z,q)=>q!==l.p&&z.faceUp&&!z.defense,monsters),
    cost:(d,l)=>d.destroy(l.zone,"cost"),
    resolve:async(d,l)=>{
      const z=H.t(d,l);
      if(z?.faceUp&&!z.defense&&d.controllerOf(z)!==l.p)await d.destroy(z,"effect");
    }
  });
  define("Black Hole Shield",{quick:{
    speed:2,when:"before-damage",
    can:(d,{p,zone})=>!!d.attack&&d.tributable(p).includes(zone),
    cost:async(d,l)=>{await d.sendToGrave(l.card,"tribute");return true;},
    resolve:d=>{if(d.attack)d.attack.noBattleDamage=true;}
  }});
  define("Big Bang Blow",{onDestroyed:async(d,z,p,why)=>{
    if(why!=="battle"||!d.monsters(p).length||!await d.yesNo(p,"Destroy all monsters and damage both players?"))return;
    // Snapshot ATK before any destruction reduces the Knuckles' shared bonus.
    const victims=H.mons(d).map(m=>[m,d.atkOf(m)]);
    await d.checkBurn(1-p,victims.reduce((sum,[,atk])=>sum+atk,0));
    let amount=0;
    for(const [m,atk] of victims){
      if(d.locate(m)&&await d.destroy(m,"effect"))amount+=atk;
    }
    await d.together(async()=>{
      for(const q of [p,1-p])await d.damage(q,amount,"effect");
    });
  }});
  define(["Burning Knuckle","Buster Knuckle"],{selfStats:d=>({atk:200*suits(d).length})});
  define("Buster Knuckle",{piercing:true});
  define("Burning Knuckle",{afterDamageCalc:{anyBattle:true,
    resolve:async(d,l,other)=>{if(d.locate(other)&&d.locate(l.zone))await boost(d,other,-d.atkOf(l.zone));}
  }});
  define("Buster Pyle",{
    battleImmune:()=>true,battleDamage:(d,z,p,r)=>r===p?{n:0}:null,
    afterDamageCalc:{anyBattle:true,can:(d,z,p)=>d.turnPlayer===p,
      resolve:async(d,l,other)=>{
        if(d.locate(other))await d.checkBurn(1-l.p,500);
        if(d.locate(other)&&await d.destroy(other,"effect"))await d.damage(1-l.p,500,"effect");
      }
    }
  });

  // Summon supporting pieces first when Advanced Shield is one of the choices.
  const shield=c=>name(c)==="Advanced Shield";
  const armorPool=(d,p,pile)=>d.players[p][pile].filter(c=>armor(c)&&(pile!=="deck"||C.level(c.no)<=4));
  function canDeploy(d,p,pile,count){
    const pool=armorPool(d,p,pile);
    return free(d,p)>=count&&pool.length>=count&&(hasSuit(d,p)||pool.some(c=>!shield(c)));
  }
  async function deploy(d,p,pile,count){
    const pool=armorPool(d,p,pile);
    const max=Math.min(count,free(d,p),pool.length),min=pile==="deck"?1:count;
    if(max<min)return;
    const chosen=[];
    while(chosen.length<max){
      const available=pool.filter(c=>!chosen.includes(c)&&(chosen.length||hasSuit(d,p)||!shield(c)));
      if(!available.length)break;
      if(chosen.length>=min&&!await d.yesNo(p,"Summon another Armor monster?"))break;
      const c=await d.pickCard(p,"Choose an Armor monster.",available);
      if(!c)break;
      chosen.push(c);
    }
    if(chosen.length<min)return;
    for(const c of chosen){
      const z=await d.specialSummon(p,c,pile==="grave"&&count===4?{position:"choose"}:{defense:false});
      if(z)z.data[count===1?"destroyAtEnd":"sendAtEnd"]=d.turn;
    }
    if(pile==="deck")DM.shuffle(d,d.players[p].deck);
  }
  normal("Armored Gravitation",(d,{p})=>canDeploy(d,p,"deck",1),(d,{p})=>deploy(d,p,"deck",4));
  normal("Magnet Armor",(d,{p})=>canDeploy(d,p,"grave",1),(d,{p})=>deploy(d,p,"grave",1));
  normal("Phoenix Gravitation",(d,{p})=>canDeploy(d,p,"grave",4),(d,{p})=>deploy(d,p,"grave",4));
  normal("Full Armor Gravitation",(d,{p})=>free(d,p)&&d.players[p].deck.length>0,async(d,{p})=>{
    const deck=d.players[p].deck;
    for(const c of deck.slice(0,10)){
      if(!deck.includes(c))continue;
      await d.emit({type:"reveal",card:c,p});
      if(armor(c)&&free(d,p))await d.specialSummon(p,c,{position:"choose"});
      if(deck.includes(c))await d.banish(c,"effect");
    }
  });

  // Episode 80 and the named summons in the later arcs.
  const namedCard=n=>c=>name(c)===n;
  const inHandOrDeck=(d,p,n)=>d.players[p].hand.concat(d.players[p].deck).filter(namedCard(n));
  async function callNamed(d,p,n,byRule=false){
    const c=await d.pickCard(p,"Summon "+n+"?",inHandOrDeck(d,p,n));
    if(!c)return;
    const search=d.players[p].deck.includes(c);
    const z=await d.specialSummon(p,c,{byRule,defense:false});
    if(search)DM.shuffle(d,d.players[p].deck);
    return z;
  }
  const soldier="Ninja Soldier Katana",commander="Ninja Commander Ikusa";
  for(const [leader,ally] of [[commander,soldier],["Ninja Commando Kabuki","Kunoichi Ayame the Ninja Girl"]]){
    define(leader,{onSummon:async(d,z,p)=>{
      const c=d.players[p].hand.find(namedCard(ally));
      if(!z.defense&&c&&free(d,p)&&await d.yesNo(p,"Summon "+ally+"?"))await d.specialSummon(p,c,{defense:false});
    }});
  }
  const shogunReady=(d,p)=>[commander,soldier].every(n=>d.players[p].grave.some(namedCard(n)));
  define("Ninja Master Shogun",{normalIf:shogunReady,flipIf:shogunReady,summonIf:shogunReady,
    onSummon:async(d,z,p)=>{
      const deck=d.players[p].deck,pair=[commander,soldier].map(n=>deck.find(namedCard(n)));
      if(z.defense||free(d,p)<2||!pair.every(Boolean)||!await d.yesNo(p,"Summon Ikusa and Katana?"))return;
      for(const c of pair.reverse())await d.specialSummon(p,c,{defense:false});
      DM.shuffle(d,deck);
    }
  });
  const lady="Dragon Lady",materials=["Master Kyonshee","Kung Fu Nyan Nyan"];
  const ladyMaterials=(d,p)=>materials.map(n=>d.tributable(p).find(t=>t.faceUp&&name(t.card)===n));
  define("Luminous Clouds",{activate:{
    can:(d,{p})=>d.players[p].flags.specialTurn!==d.turn&&ladyMaterials(d,p).every(Boolean)&&inHandOrDeck(d,p,lady).length>0,
    cost:async(d,{p})=>{for(const m of ladyMaterials(d,p))await d.sendToGrave(m.card,"tribute");},
    resolve:(d,{p})=>callNamed(d,p,lady,true)
  }});
  define(lady,{specialOnly:true,namedSummonOnly:true,summonIf:(d,p)=>d.players[p].flags.specialTurn!==d.turn,
    onSummon:(d,z,p)=>{d.players[p].flags.noSpecialTurn=d.turn;},
    ignition:{
      can:(d,{zone:z,p})=>z.data.usedTurn!==d.turn&&!z.attackedThisTurn&&H.st(d,1-p).length>0,
      target:(d,l)=>H.target(d,l,"Destroy which Spell or Trap?",(t,q)=>q!==l.p,{area:"spell"}),
      resolve:async(d,l)=>{
        l.zone.data.cannotAttackTurn=d.turn;
        const t=H.t(d,l);if(t)await d.destroy(t,"effect");
      }
    }
  });
  const diamond="Diamond Head Dragon",isDragon=(d,z)=>H.isType(d,z,"Dragon");
  define(diamond,{specialOnly:true,namedSummonOnly:true});
  define("Adamantine Sword Revival",{activate:{
    when:"special-summoned",
    can:(d,{event:e,p})=>e.zone?.data.fromPile==="grave"&&isDragon(d,e.zone)&&
      d.tributable(e.p).includes(e.zone)&&H.deckMon(d,p,namedCard(diamond)).length>0,
    cost:async(d,l)=>{
      const z=l.event.zone;l.data.atk=d.atkOf(z);
      await d.sendToGrave(z.card,"tribute");
    },
    resolve:async(d,l)=>{
      const deck=d.players[l.p].deck,c=deck.find(namedCard(diamond));
      if(!c)return;
      const z=await d.specialSummon(l.event.p,c,{byRule:true,defense:false});
      if(z)await boost(d,z,l.data.atk+1000);
      DM.shuffle(d,deck);
    }
  }});
  const princess="Thorn Princess";
  setOnly("Curse of Thorns",()=>true,noop);
  define("Curse of Thorns",{sealGrave:true,onDestroyed:async(d,z,p,why,by)=>{
    const q=(d.effectLink||d.curLink)?.p??(by&&d.controllerOf(by));
    if(q===0||q===1)await d.damage(q,500,"effect");
  }});
  const thorns=(d,p)=>H.st(d,p).find(t=>t.faceUp&&name(t.card)==="Curse of Thorns");
  define("100-Year Awakening",{activate:{
    can:(d,{p})=>free(d,p)&&!!thorns(d,p)&&H.deckMon(d,p,namedCard(princess)).length>0,
    cost:async(d,{p})=>{await d.sendToGrave(thorns(d,p).card,"tribute");},
    resolve:(d,{p})=>summonDeck(d,p,namedCard(princess),{byRule:true,position:"choose"})
  }});
  define(princess,{specialOnly:true,namedSummonOnly:true,onSummon:async(d,z,p)=>{
    const m=await d.pickZone(p,"Take control of which monster?",(t,q)=>q!==p,monsters);
    if(m)await d.takeControl(m,p);
  }});
  const mannequin="Necro Mannequin",cycleLive=(d,p)=>H.up(d,p).some(t=>name(t.card)===mannequin);
  const cycleAction={speed:2,when:"any",battleAction:true,
    can:(d,{zone,p})=>cycleLive(d,p)&&zone.data.cycleTurn!==d.turn&&free(d,p)&&inHandOrDeck(d,p,mannequin).length>0,
    cost:(d,l)=>{l.zone.data.cycleTurn=d.turn;},
    resolve:(d,l)=>{if(d.live(l.zone)&&d.locate(l.zone)&&cycleLive(d,l.p))return callNamed(d,l.p,mannequin);}
  };
  setOnly("Necro Cycle",(d,{p})=>cycleLive(d,p),noop);
  define("Necro Cycle",{ignition:cycleAction,quick:cycleAction,
    onEvent:async(d,z,p)=>{if(!cycleLive(d,p))await d.destroy(z,"effect");}
  });

  // Equipment, field effects and changes to the Draw Phase.
  define("Rainbow Blessing",{...DM.equip((d,z,p)=>name(z.card)==="Kuriboh"&&d.controllerOf(z)===p,{}),
    ignition:{
      can:(d,{p,zone})=>d.tributable(p).includes(zone.equippedTo)&&H.up(d,p).some(t=>t!==zone.equippedTo),
      cost:async(d,l)=>{await d.sendToGrave(l.zone.equippedTo.card,"tribute");},
      target:(d,l)=>H.target(d,l,"Attack directly with which monster?",(t,q)=>t.faceUp&&q===l.p,monsters),
      resolve:(d,l)=>{const t=H.t(d,l);if(t)t.data.directTurn=d.turn;}
    }
  });
  define("Burning Soul Sword",{...DM.equip(()=>true,{}),ignition:{
    can:(d,{p,zone})=>zone.data.usedTurn!==d.turn&&d.tributable(p).some(t=>t!==zone.equippedTo),
    cost:async(d,l)=>{
      const t=await d.pickZone(l.p,"Tribute which monster?",z=>z!==l.zone.equippedTo&&d.tributable(l.p).includes(z),monsters);
      if(!t)return false;
      l.data.atk=d.atkOf(t);await d.sendToGrave(t.card,"tribute");
    },
    resolve:async(d,l)=>{const t=l.zone.equippedTo;if(t&&d.locate(t))await d.addTemp(t,{atk:l.data.atk},l.card);}
  }});
  define("Excalibur",{...DM.equip(()=>true,(d,z)=>({atk:z.card.token?.atk??C.atk(z.card.no)})),
    replaceNormalDraw:(d,z,p)=>d.yesNo(p,"Skip your draw to keep Excalibur?"),breakOnDraw:true
  });
  const guardian=(d,z)=>z.faceUp&&name(z.card)?.includes("Guardian");
  define("Guardian Shield",{...DM.equip(guardian,{def:300}),saveFromBattle:async(d,z,p,t)=>
    guardian(d,t)&&await d.yesNo(p,"Destroy Guardian Shield instead?")&&await d.destroy(z,"effect")});
  const nothung=DM.equip(()=>true,{atk:400}),attachSword=nothung.activate.resolve;
  nothung.activate.resolve=async(d,l)=>{
    await attachSword(d,l);
    if(!l.zone.equippedTo)return;
    for(const z of H.up(d,1-l.p).filter(t=>isDragon(d,t))){
      if(await d.destroy(z,"effect")&&d.players[z.card.owner].grave.includes(z.card))await d.banish(z.card,"effect");
    }
  };
  define("Enchanted Sword Nothung",{...nothung,startDamage:async(d,z,t)=>{
    if(isDragon(d,t))return d.destroy(t,"effect");
  }});
  setOnly("Ancient Tome",()=>true,noop);
  define("Ancient Tome",{
    standby:async(d,z,p)=>{
      if(d.turnPlayer!==p)return;
      const c=await d.pickCard(p,"Send a card or cancel to destroy Ancient Tome.",d.players[p].hand,null,{cancel:true});
      if(c)await d.sendToGrave(c,"effect");else await d.destroy(z,"effect");
    },
    ignition:{
      can:(d,{p})=>d.turnPlayer===p&&d.isMain()&&d.players[p].deck.length&&d.players[p].hand.length,
      resolve:async(d,{p})=>{
        const pl=d.players[p],c=await d.pickCard(p,"Place which card on top?",pl.hand);
        if(c&&pl.deck.length){const top=pl.deck[0];d.take(c);pl.deck.unshift(c);await give(d,top,p);}
      }
    }
  });
  setOnly("Twin Bow Centaur",()=>true,noop);
  define("Twin Bow Centaur",{ignition:{
    can:(d,{zone,p})=>zone.data.usedTurn!==d.turn&&d.players[p].flags.attackTurn!==d.turn&&d.monsters(p).length&&d.monsters(1-p).length,
    target:async(d,l)=>{
      for(const q of [l.p,1-l.p]){
        const t=await d.pickZone(l.p,"Choose a monster.",(z,r)=>q===r,monsters);
        if(!t)return false;l.targets.push(t);
      }
    },
    resolve:async(d,l)=>{
      d.players[l.p].flags.noAttackTurn=d.turn;
      const t=l.targets[await H.coinCall(d,l.p)?1:0];
      if(!t||!d.locate(t))return;
      const q=d.controllerOf(t),atk=t.card.token?.atk??C.atk(t.card.no);
      await d.banish(t.card,"effect");await d.damage(q,atk,"effect");
    }
  }});

  // Battle responses and delayed effects.
  atAttack("Mask of Perplexity",async(d,l)=>{
    const t=await d.pickZone(l.p,"Redirect to which monster?",(z,q)=>q!==l.p&&z!==l.event.attacker,monsters);
    if(t&&d.attack){d.attack.redirected=true;d.attack.target=t;}
  },(d,l)=>!!l.event.target&&d.monsters(1-l.p).length>1);
  define("Silver Dollar",{battleRescue:true,activate:{
    when:"battle-loss",can:(d,{event:e})=>e.res.amount>0&&
      ((e.res.targetDies&&d.atkOf(e.target)<=1000)||(e.res.attackerDies&&d.atkOf(e.attacker)<=1000)),
    resolve:(d,l)=>{l.event.res.amount=0;}
  }});
  atAttack("Nightmare Mirror",async(d,{p})=>{
    H.negateAttack(d);await d.damage(1-p,1000,"effect");
  },(d,{p})=>d.players[p].hand.length>0,discardCost);
  atAttack("Compensation Mediation",async(d,{p,card})=>{
    const grave=d.players[1-p].grave;
    if(grave.length<2)return;
    const pair=await d.pickCards(1-p,"Choose two cards.",grave,null,{count:2});
    if(pair?.length!==2)return;
    const pool=[card,...pair];DM.shuffle(d,pool);
    const side=await d.choose(p,"Pick a face-down card.",["Left","Middle","Right"]);
    const hit=pool[["Left","Middle","Right"].indexOf(side)];
    if(hit===card)stop(d);
    for(const c of pool)if(c!==hit&&c!==card)await d.toDeck(c,true,"effect");
  },(d,{p})=>d.players[1-p].grave.length>=2);
  const smallMon=c=>C.isMonster(c.no)&&C.level(c.no)<=4;
  atAttack("Mimesis",async(d,l)=>{
    const z=d.attack?.target;
    if(!z||!d.locate(z)||!H.isType(d,z,"Insect"))return;
    const c=await d.pickCard(l.p,"Choose a replacement.",d.players[l.p].hand,smallMon);
    if(!c)return;
    await d.toHand(z.card,"effect");
    const t=await d.specialSummon(l.p,c,{position:"choose"});
    if(t&&d.attack)d.attack.target=t;
  },(d,l)=>l.event.target?.faceUp&&H.isType(d,l.event.target,"Insect")&&d.players[l.p].hand.some(smallMon));
  const fallenMages=(d,p)=>H.graveMon(d,p,c=>c.destroyedTurn===d.turn-1&&C.type(c.no)===DM.typeNo("Spellcaster"));
  atAttack("Dark Magic Retribution",async(d,{p})=>{
    const c=await d.pickCard(p,"Revive which Spellcaster?",fallenMages(d,p));
    if(!c)return;
    const z=await d.specialSummon(p,c,{position:"choose"});
    if(!z)return;
    z.data.destroyAfterPhase=true;
    if(d.attack&&await d.yesNo(p,"Intercept the attack?"))d.attack.target=z;
  },(d,{p})=>free(d,p)&&fallenMages(d,p).length>0);
  onDestruction("Chain of the Underworld",(d,l)=>!ownLoss(d,l)&&free(d,1-l.p)&&d.players[1-l.p].grave.includes(l.event.card),
    async(d,{p,event:e})=>{
      await d.drawCards(1-p,1);
      if(!d.over&&d.players[1-p].grave.includes(e.card)){
        const z=await d.specialSummon(1-p,e.card,{defense:false});if(z)await boost(d,z,-700);
      }
    });
  define("Spirit Hunting",{activate:{
    when:"any",can:(d,{p})=>d.phase==="battle"&&d.monsters(p).length&&d.monsters(1-p).some(z=>z.defense),
    target:(d,l)=>H.target(d,l,"Change whose position?",(t,q)=>q===l.p,monsters),
    resolve:async(d,l)=>{
      const t=H.t(d,l);if(!t)return;
      await d.changePosition(t,!t.defense);
      await H.destroyAll(d,d.monsters(1-l.p).filter(z=>z.defense));
    }
  }});
  const triCount=(d,p)=>{
    const f=d.players[1-p].flags;
    return (f.specialTurn===d.turn?f.specialCount:0)+(f.flipTurn===d.turn?f.flips:0);
  };
  targeted("Nighmare Tri-Mirror",(d,z,q,p)=>p===q&&z.faceUp&&free(d,p)&&triCount(d,p)>0,async(d,z,{p})=>{
    const stats=copyToken(d,z,d.name(z.card),false);
    stats.copyNo=z.card.token?.copyNo||z.card.no;
    for(let i=0,n=triCount(d,p);i<n&&free(d,p);i++){
      const t=await summonCopy(d,p,stats);
      if(!t)break;t.data.cannotAttack=true;
    }
  });
  const gates=(d,p)=>inHandOrDeck(d,p,"Ancient Gate").concat(d.players[p].grave.filter(namedCard("Ancient Gate")));
  setOnly("Ancient Key",(d,{p})=>free(d,p)>=2,async(d,{p,zone})=>{
    zone.data.giants=[];
    for(let i=0;i<2;i++){
      const z=await d.summonToken(p,token("Stone Giant Token","Rock","EARTH",3,400,2000),{defense:false});
      if(z){
        z.data.noTributeSummon=true;z.data.idleBurn=500;
        zone.data.giants.push(z);
      }
    }
  });
  define("Ancient Key",{
    onEvent:(d,key,p,e)=>{
      if(e.type!=="position-changed"||e.p!==p||!key.data.giants?.includes(e.zone))return;
      if(e.defense)e.zone.data.giantDefended=true;
      else if(e.zone.data.giantDefended)e.zone.data.giantReturned=true;
    },
    ignition:{
      can:(d,{p,zone})=>zone.data.giants?.length===2&&d.tributeLimit(p)>=2&&gates(d,p).length&&
        zone.data.giants.every(m=>m.data.giantReturned&&!m.defense&&d.tributable(p).includes(m)),
      cost:async(d,{zone})=>{
        for(const z of [...zone.data.giants,zone])await d.sendToGrave(z.card,"tribute");
      },
      resolve:async(d,{p})=>{
        const c=await d.pickCard(p,"Play Ancient Gate.",gates(d,p));
        if(!c||d.freeSpellZone(p)<0||d.stopped("spell",p))return;
        const search=d.players[p].deck.includes(c);
        const link=await d.activate(p,{card:c,from:"hand"},null,null);
        if(search)DM.shuffle(d,d.players[p].deck);
        if(link)await d.buildChain([link],null);
      }
    }
  });
  targeted("Spinning Wheel Spindle",(d,z,q,p)=>p!==q,async(d,z)=>{
    const p=d.controllerOf(z);
    if(await d.destroy(z,"effect")&&d.players[z.card.owner].grave.includes(z.card))
      z.card.spindle={p,turn:d.turn+3};
  });
  targeted("Nightmare Binding",(d,z,q,p)=>p!==q&&z.faceUp,async(d,z,l)=>{
    await boost(d,z,-800);z.data.cannotTribute=true;z.data.boundEffects=true;await d.heal(l.p,800,"effect");
  });
  define("Star Blaster",{activate:{
    can:(d,{p})=>d.tributable(p).length>0,
    cost:async(d,l)=>{
      const z=await d.pickZone(l.p,"Tribute which monster?",t=>d.tributable(l.p).includes(t),monsters);
      if(!z)return false;
      l.data.level=H.lvl(d,z);await d.sendToGrave(z.card,"tribute");
    },
    resolve:async(d,l)=>{
      const level=l.data.level+await H.die(d,l.p);
      const c=await d.pickCard(l.p,"Summon a Level "+level+" monster?",d.players[l.p].hand,
        t=>C.isMonster(t.no)&&C.level(t.no)===level,{cancel:true});
      if(c)await d.specialSummon(l.p,c,{position:"choose"});
    }
  }});
  const nextChoices=(d,p,z)=>d.players[p].hand.filter(c=>{
    const e=DM.effectOf(c.no);
    return C.isMonster(c.no)&&C.kind(c.no)!=="ritual"&&!e?.specialOnly&&
      (!e?.normalIf||e.normalIf(d,p))&&C.level(c.no)===H.lvl(d,z);
  });
  targeted("Next World",(d,z,q,p)=>p!==q&&z.faceUp&&d.freeMonsterZone(p)>=0&&
    !d.players[p].flags.noNormalSummon&&nextChoices(d,p,z).length>0,async(d,z,{p})=>{
    const c=await d.pickCard(p,"Normal Summon which monster?",nextChoices(d,p,z));
    if(!c)return;
    const m=await d.placeMonster(p,c,{how:"normal"});
    if(m)await d.summoned(p,m,"normal");
  });
  normal("Necromancy",(d,{p})=>free(d,1-p)>=4&&H.graveMon(d,1-p).length>=4,async(d,{p})=>{
    const pool=H.graveMon(d,1-p);DM.shuffle(d,pool);
    for(const c of pool.slice(0,4)){
      const z=await d.specialSummon(1-p,c,{defense:true});
      if(z)z.data.necromancy=p;
    }
  });
  const fireRevive=async(d,p,c)=>{
    if(!d.players[c.owner].grave.includes(c))return;
    const z=await d.specialSummon(p,c,{defense:false,sealFire:true});
    return z;
  };
  const whipPool=d=>d.players.flatMap(pl=>H.graveMon(d,pl.id,c=>c.destroyedTurn===d.turn));
  normal("Fire Whip",(d,{p})=>free(d,p)&&H.up(d,p).some(z=>H.isAttr(d,z,"FIRE")&&H.isType(d,z,"Fiend"))&&whipPool(d).length>0,
    async(d,{p})=>{
      const pool=whipPool(d);
      const chosen=pool.length<=free(d,p)?pool:await d.pickCards(p,"Revive which monsters?",pool,null,{count:free(d,p)});
      for(const c of chosen||[])await fireRevive(d,p,c);
    });
  define("Gorlag",{noDirect:true,
    selfStats:d=>({atk:500*H.up(d).filter(t=>H.isAttr(d,t,"FIRE")).length}),
    onDestroyByBattle:(d,z,p,t)=>{
      if(d.players[t.card.owner].grave.includes(t.card))(z.data.burned??=[]).push(t.card);
    },
    finishBattle:async(d,z,p)=>{
      for(const c of (z.data.burned||[]).splice(0)){
        if(!d.locate(z)||!free(d,p))break;
        const m=await fireRevive(d,p,c);
        if(m)(z.data.captives??=[]).push(m);
      }
    },
    onLeave:async(d,z)=>H.destroyAll(d,(z.data.captives||[]).filter(m=>d.locate(m)))
  });

  // Equipment and continuous restrictions.
  const liveEquip=(d,z,test)=>z.links.some(k=>k.kind==="equip"&&d.live(k.from)&&test(k.from));
  const maskWorn=(d,z)=>liveEquip(d,z,s=>/Mask/i.test(name(s.card)));
  targeted("Masquerade",(d,z,q,p)=>p!==q&&z.faceUp&&maskWorn(d,z),(d,z,l)=>d.takeControl(z,l.p));
  define("Lev. 2 Power Boost",{...DM.equip((d,z)=>H.lvl(d,z)<=2&&H.isType(d,z,"Insect"),{}),tripleEquip:true});
  // Reuse the movement operation, but check the original equip controller's
  // restrictions, including Union partners and monsters used as equipment.
  const attached=(d,s)=>s.faceUp&&s.equippedTo&&d.locate(s.equippedTo)&&
    s.equippedTo.links.some(k=>k.from===s&&k.kind==="equip");
  const fits=(d,s,m)=>{
    if(!m.faceUp||m===s.equippedTo)return false;
    const p=d.controllerOf(s),e=DM.effectOf(s.card.no);
    if(s.data.union)return p===d.controllerOf(m)&&e?.unionTarget?.(d,m,p);
    // A revival or control binding cannot be reassigned independently.
    if(s.data.revived||s.data.bound||s.equippedTo.data.stolenBy===s)return false;
    if(s.data.parasite)return d.controllerOf(m)!==p;
    if(e?.equipOk)return e.equipOk(d,m,p);
    return C.isSpell(s.card.no)&&C.icon(s.card.no)===DM.ICON.EQUIP||
      C.isTrap(s.card.no)&&C.icon(s.card.no)!==DM.ICON.CONTINUOUS;
  };
  define("Backup Gardna",{ignition:DM.moveEquip(attached,fits)});
  define("Great Kite of Ninja",{...DM.equip((d,z)=>name(z.card)==="Ninja Master Shogun",{}),kite:true,
    ignition:{
      can:(d,{zone,p})=>zone.equippedTo?.data.directTurn!==d.turn&&d.tributable(p).some(m=>m!==zone.equippedTo),
      cost:async(d,l)=>!!await tribute(d,l.p,m=>m!==l.zone.equippedTo),
      resolve:(d,l)=>{const m=l.zone.equippedTo;if(m&&d.locate(m))m.data.directTurn=d.turn;}
    }
  });
  const activeSpells=(d,p)=>H.st(d,1-p).filter(s=>s.faceUp&&isSpell(s.card));
  const enemyModifier=(d,p,t)=>t.src?.owner===1-p&&isSpell(t.src)&&d.controllerOf(t.zone)===p;
  define("Cursebreaker",{fastSpell:true,activate:{
    speed:2,when:["main","chain"],
    can:(d,{p,last})=>last?last.p!==p&&isSpell(last.card):
      activeSpells(d,p).length>0||d.temp.some(t=>enemyModifier(d,p,t)),
    resolve:async(d,{p,prev})=>{
      for(let link=prev;link;link=link.prev)if(link.p!==p&&isSpell(link.card))link.negated=true;
      d.temp=d.temp.filter(t=>!enemyModifier(d,p,t));
      await H.destroyAll(d,activeSpells(d,p));
    }
  }});
  async function wear(d,p,c,m,stats){
    const i=d.freeSpellZone(p);
    if(i<0||!d.locate(m))return;
    d.take(c);
    const s=DM.newZone(c,{faceUp:true,placedTurn:d.turn});
    d.players[p].zones[i]=s;await d.equip(s,m,stats);
    await d.emit({type:"equip",card:c,to:m});
    await d.event({type:"equipped",p,card:c,zone:m});
    return s;
  }
  const harpie=(d,m)=>name(m.card)==="Harpie Lady"||DM.effectOf(m.card.no)?.alias==="Harpie Lady";
  define("Aero Nail",{...DM.equip(harpie,{atk:300}),onToGrave:async(d,c,p,from)=>{
    if(from?.zone==null||d.freeSpellZone(p)<0)return;
    const m=await d.pickZone(p,"Equip Aero Nail again?",(z,q)=>p===q&&z.faceUp&&harpie(d,z),{...monsters,cancel:true});
    if(m)await wear(d,p,c,m,{atk:300});
  }});
  define("Lightning Saber",{...DM.equip(()=>true,{atk:300}),
    equipDestroyByBattle:async(d,z,p)=>{
      if(p!==d.turnPlayer||!z.attackedThisTurn||!await d.yesNo(p,"Halve ATK and attack again?"))return;
      d.temp.push({zone:z,stats:{atkMult:0.5},until:"battle-end"});
      z.attacks=Math.max(0,z.attacks-1);
    }
  });
  define("Plasma Eel",{equipOk:(d,m,p)=>d.controllerOf(m)!==p,battleImmune:()=>true,blocksTribute:true,
    onSummon:async(d,z,p)=>{
      if(d.freeSpellZone(p)<0)return;
      const m=await d.pickZone(p,"Attach Plasma Eel?",(t,q)=>q!==p&&t.faceUp,{...monsters,cancel:true});
      if(m)await wear(d,p,z.card,m,null);
    },
    endPhase:async(d,z,p)=>{if(p!==d.turnPlayer&&z.equippedTo&&d.locate(z.equippedTo))await boost(d,z.equippedTo,-500);}
  });
  const ring="Nibelung's Ring";
  define(ring,{...DM.equip(()=>true,{}),ring:true,blocksTribute:true,
    replaceNormalDraw:async(d,z,p)=>{
      const before=new Set(d.players[p].hand);
      await d.drawCards(p,2,true);
      const drawn=d.players[p].hand.filter(c=>!before.has(c)&&C.isMonster(c.no));
      if(drawn.length&&!d.over){
        const c=await d.pickCard(p,"Discard a monster drawn.",drawn);
        if(c)await d.discard(p,c,"effect");
      }
      return true;
    },
    onToGrave:async(d,c,p,from,why)=>{
      if(why==="equip-lost"&&from?.z?.equippedTo?.card.battleDestroyedTurn===d.turn)await d.toDeck(c,"shuffle","effect");
    }
  });
  targeted("Nibelung's Treasure",(d,z,q,p)=>p!==q&&z.faceUp&&d.freeSpellZone(q)>=0&&d.players[p].deck.some(namedCard(ring)),
    async(d,z,{p})=>{
      const deck=d.players[p].deck;
      if(await wear(d,1-p,deck.find(namedCard(ring)),z,{})){
        DM.shuffle(d,deck);await d.drawCards(p,5);
      }
    });
  define("Forest Wolf",{
    onDestroyByBattle:async(d,z,p,t)=>{
      if(d.players[t.card.owner].grave.includes(t.card)&&await wear(d,p,t.card,z,null))(z.data.prey??=[]).push(t.card);
    },
    onDestroyed:async(d,z,p)=>{
      for(const c of z.data.prey||[])if(free(d,1-p)&&d.players[c.owner].grave.includes(c)&&await d.yesNo(1-p,"Summon "+name(c)+"?"))
        await d.specialSummon(1-p,c,{position:"choose"});
    }
  });

  // Assembly effects. Check both activation orders for the Cup and Seal.
  const cup="Cup of Sealed Soul",seal="Seal of Serket",serket=C.name(DM.numberOf("Mystical Beast of Serket"));
  const piece=(d,p,n)=>d.allZones(p).find(z=>name(z.card)===n&&d.live(z));
  async function assembleSerket(d,p){
    const pair=[piece(d,p,cup),piece(d,p,seal)];
    if(!pair.every(Boolean)||!piece(d,p,"Temple of the Kings")||!free(d,p)||!inHandOrDeck(d,p,serket).length)return;
    for(const z of pair)await d.sendToGrave(z.card,"effect");
    await callNamed(d,p,serket,true);
  }
  for(const title of [cup,seal])setOnly(title,()=>true,(d,l)=>assembleSerket(d,l.p));
  // If Temple is the last piece, wait until it resolves successfully.
  const temple=DM.effectOf(DM.numberOf("Temple of the Kings")).activate;
  define("Temple of the Kings",{activate:{...temple,resolve:async(d,l)=>{
    await temple.resolve(d,l);
    await assembleSerket(d,l.p);
  }}});
  setOnly("Ancient Gate",()=>false,noop); // Played only by the Key.
  const ancient="Ancient Dragon",ruins=(d,p)=>["Ancient Gate","Ancient Giant","Ancient Tome"].map(n=>piece(d,p,n));
  const ancientPool=(d,p)=>inHandOrDeck(d,p,ancient).concat(H.graveMon(d,p,namedCard(ancient)));
  setOnly("Ancient City",()=>true,noop);
  define("Ancient City",{
    ignition:{
      can:(d,{p})=>ruins(d,p).every(Boolean)&&ancientPool(d,p).length>0,
      cost:async(d,{p})=>{for(const z of ruins(d,p))await d.sendToGrave(z.card,"tribute");},
      resolve:async(d,{p})=>{
        const c=await d.pickCard(p,"Summon Ancient Dragon.",ancientPool(d,p));
        if(!c)return;
        const search=d.players[p].deck.includes(c);
        await d.specialSummon(p,c,{position:"choose"});
        if(search)DM.shuffle(d,d.players[p].deck);
      }
    },
    endPhase:async(d,z,p)=>{
      for(const c of H.graveMon(d,p,namedCard(ancient)))if(c.destroyedTurn===d.turn&&free(d,p))
        await d.specialSummon(p,c,{position:"choose"});
    }
  });
  const mirror="Mirror Knight Calling";
  const ritualPool=(d,p)=>d.players[p].hand.filter(c=>C.isMonster(c.no)).concat(d.tributable(p).map(t=>t.card));
  const ritualLevel=(d,c)=>d.zoneOf(c)?.z?H.lvl(d,d.zoneOf(c).z):C.level(c.no);
  normal("Orichalcos Mirror",(d,{p})=>!d.liveWith("noSpecials")&&(free(d,p)||d.tributable(p).length)&&H.deckMon(d,p,namedCard(mirror)).length>0&&
    ritualPool(d,p).reduce((sum,c)=>sum+ritualLevel(d,c),0)>=6,async(d,{p})=>{
    const pool=ritualPool(d,p),chosen=[];
    let total=0;
    while(total<6||(!free(d,p)&&!chosen.some(c=>d.zoneOf(c)?.z))){
      const c=await d.pickCard(p,"Tribute for Level 6 ("+total+" so far).",pool,m=>!chosen.includes(m));
      if(!c)return;
      chosen.push(c);total+=ritualLevel(d,c);
    }
    if(chosen.length>d.tributeLimit(p))return;
    for(const c of chosen)await d.sendToGrave(c,"tribute");
    const m=await summonDeck(d,p,namedCard(mirror),{how:"ritual",byRule:true,position:"choose"});
    if(m)m.data.materials=chosen;
  });
  const mirrorTokens=(d,p)=>copies(d,p,"Mirror Knight Token");
  define(mirror,{specialOnly:true,namedSummonOnly:true,
    onSummon:async(d,z,p)=>{
      if(z.summonedBy!=="ritual")return;
      for(let i=0;i<4&&free(d,p);i++){
        const m=await d.summonToken(p,{...token("Mirror Knight Token","Warrior","DARK",1,0,0),mirror:true},{defense:false});
        if(m)m.counters.shield=1;
      }
    },
    ignition:{can:(d,{zone,p})=>zone.data.usedTurn!==d.turn&&mirrorTokens(d,p).some(m=>!m.counters.shield),
      resolve:(d,{p})=>{for(const m of mirrorTokens(d,p))m.counters.shield=1;}}
  });
  define("Orichalcos Malevolence",{ignition:{
    can:(d,{p,zone})=>zone.data.usedTurn!==d.turn&&d.monsters(1-p).some(t=>t.defense),
    target:(d,l)=>H.target(d,l,"Turn which monster to Attack?",(t,q)=>q!==l.p&&t.defense,monsters),
    resolve:async(d,l)=>{const t=H.t(d,l);if(t)await d.changePosition(t,false);}
  }});
  define("Orichalcos Gigas",{preventDraw:true,
    selfStats:(d,z)=>({atk:(z.card.gigas||0)*500}),
    onDestroyed:async(d,z,p)=>{
      if(d.opts.controllers[p].ai&&d.liveWith("preventDraw",1-p))return;
      if(!free(d,p)||!d.players[p].grave.includes(z.card)||!await d.yesNo(p,"Revive Orichalcos Gigas?"))return;
      const m=await d.specialSummon(p,z.card,{position:"choose"});
      if(m){m.card.gigas=(m.card.gigas||0)+1;m.data.cannotAttackTurn=d.turn;}
    }
  });
  define("Orichalcos Kyutora",{specialOnly:true,
    specialFromHand:(d,p)=>d.players[p].lp>500,specialCost:async(d,p)=>{await d.payLp(p,500);return true;},
    protectsBattle:true,onDestroyed:async(d,z,p)=>{
      const n="Orichalcos Shunoros";
      if(free(d,p)&&inHandOrDeck(d,p,n).length&&await d.yesNo(p,"Summon Shunoros?"))await callNamed(d,p,n,true);
    }
  });

  // Battle windows, summon responses and effects tracked across turns.
  define("Heavy Metal King",{battleStats:(d,z,p,t,attacking)=>attacking?{atk:Math.floor(d.atkOf(t)/2)}:null});
  define("Vampiric Leech",{firstAttack:true,endPhase:async(d,z,p)=>{
    if(d.turnPlayer===p&&z.attackedThisTurn&&!z.defense&&d.players[p].hand.length&&
      await d.yesNo(p,"Discard to switch to Defense?")&&await H.discardOne(d,p))await d.changePosition(z,true);
  }});
  define("Clone Dragon",{specialOnly:true,namedSummonOnly:true,attackCost:1000,
    handQuick:{keep:true,when:"summoned",can:(d,l)=>l.event.p===l.p&&free(d,l.p)>0,
      resolve:async(d,l)=>{
        const z=await d.specialSummon(l.p,l.card,{byRule:true,position:"choose"});
        if(z)z.data.base={atk:C.atk(l.event.card.no),def:C.def(l.event.card.no)};
      }}
  });
  const ruk="Ruklamba the Spirit King";
  const affordable=(d,p,limit)=>d.players[p].hand.filter(c=>C.isMonster(c.no)&&C.atk(c.no)<=limit&&
    C.kind(c.no)!=="ritual"&&!DM.effectOf(c.no)?.specialOnly&&!DM.effectOf(c.no)?.noSpecial);
  define(ruk,{handQuick:{keep:true,when:"lp-damage",can:(d,l)=>l.event.p===l.p&&l.event.amount>=1000&&free(d,l.p)>0,
    resolve:(d,l)=>d.specialSummon(l.p,l.card,{position:"choose"})}});
  armorQuick(ruk,{
    can:(d,l)=>d.tributable(l.p).includes(l.zone)&&affordable(d,l.p,2000).length>0,
    cost:async(d,l)=>{await d.sendToGrave(l.card,"tribute");},
    resolve:async(d,{p})=>{
      let left=2000;
      while(free(d,p)){
        const c=await d.pickCard(p,"Summon up to "+left+" ATK.",affordable(d,p,left),null,{cancel:left<2000});
        if(!c||!await d.specialSummon(p,c,{defense:false}))break;
        left-=Math.max(0,C.atk(c.no));
      }
    }
  });
  define("Tears of a Mermaid",{flipWatch:true,activate:{
    when:["turned-up","chain","flip-summoned"],
    can:(d,l)=>l.last?l.last.p!==l.p&&l.last.wasSet:l.event?.p===1-l.p,
    resolve:(d,{p})=>{d.players[1-p].flags.noAttackTurn=d.turn;if(d.attack?.p===1-p)H.negateAttack(d);}
  }});
  define("Nightmare's Chains",{activate:{
    when:"chain",can:(d,l)=>l.last?.p===1-l.p&&C.isTrap(l.last.card.no)&&H.up(d).some(t=>name(t.card)==="Dark Magician"),
    target:(d,l)=>H.target(d,l,"Bind a Dark Magician.",z=>z.faceUp&&name(z.card)==="Dark Magician",monsters),
    resolve:(d,l)=>{l.prev.negated=true;const t=H.t(d,l);if(t)t.data.chainedMagician=t.data.positionLocked=true;}
  }});
  define("Trap Displacement",{activate:{
    when:"chain",can:(d,l)=>l.last?.p===1-l.p&&C.isTrap(l.last.card.no)&&l.last.targets?.length===1&&
      d.controllerOf(l.last.targets[0])===l.p&&H.isMon(d,l.last.targets[0])&&H.up(d,1-l.p).length>0,
    target:(d,l)=>H.target(d,l,"Redirect the Trap.",(z,q)=>z.faceUp&&q!==l.p,monsters),
    resolve:(d,l)=>{const t=H.t(d,l);if(t)l.prev.targets=[t];}
  }});
  setOnly("Attrition",()=>true,noop);define("Attrition",{attrition:true});
  setOnly("Sinister Justice",()=>true,noop);
  define("Sinister Justice",{smallFusion:true,onEvent:async(d,z,p,e)=>{
    if(e.type==="battle-damage"&&e.dealer&&C.kind(e.dealer.card.no)==="fusion"&&H.lvl(d,e.dealer)<=4)
      await d.heal(p,800,"effect");
  }});
  const sacrificeChoices=(d,p)=>affordable(d,p,Infinity).filter(c=>[5,6].includes(C.level(c.no)));
  define("Revenge Sacrifice",{activate:{
    when:"battle-destroyed",can:(d,l)=>l.event.p===l.p&&d.tributable(1-l.p).includes(l.event.by)&&
      free(d,l.p)&&sacrificeChoices(d,l.p).length>0,
    cost:async(d,l)=>{await d.sendToGrave(l.event.by.card,"tribute");},
    resolve:async(d,{p})=>{
      const c=await d.pickCard(p,"Summon with one Tribute.",sacrificeChoices(d,p));
      if(c)await d.specialSummon(p,c,{position:"choose"});
    }
  }});
  const machinesInDefense=(d,p)=>d.monsters(1-p).filter(z=>z.defense&&d.stats(z).type===DM.typeNo("Machine"));
  normal("Short Circuit",(d,{p})=>machinesInDefense(d,p).length>0,async(d,{p})=>{
    for(const z of machinesInDefense(d,p)){
      if(!z.faceUp)await d.flipUp(z,"position",true);
      await d.changePosition(z,false);
      z.data.shortThrough=d.turn+1;
    }
  });
  const ritualSpell=c=>C.isSpell(c.no)&&C.icon(c.no)===DM.ICON.RITUAL;
  setOnly("Altar of Mist",(d,{p})=>d.players[p].deck.some(ritualSpell),noop);
  define("Altar of Mist",{cannotBeDestroyed:(d,z,p,why)=>why==="effect",
    standby:async(d,z,p)=>{
      if(d.turnPlayer!==p)return;
      z.counters.mist=(z.counters.mist||0)+1;
      if(z.counters.mist<3)return;
      await d.sendToGrave(z.card,"effect");
      await H.searchDeck(d,p,ritualSpell,"Add a Ritual Spell.");
    }
  });
  const attackersOf=(d,p)=>H.up(d,p).filter(z=>!z.defense);
  atAttack("Chaos Barrier Field",async(d,{p})=>{
    const list=attackersOf(d,1-p).sort((a,b)=>d.atkOf(b)-d.atkOf(a));
    if(!d.attack||list.length<2)return;
    H.negateAttack(d);
    d.attack.forcedBattle={attacker:list[0],target:list.at(-1),p:1-p,redirected:true};
  },(d,l)=>attackersOf(d,1-l.p).length>=2);
  const charity=(d,p)=>d.players[p].grave.filter(c=>c.spellDiscard===d.turn);
  normal("Disgraceful Charity",d=>[0,1].some(p=>charity(d,p).length),async d=>{
    for(const p of [0,1])if(charity(d,p).length&&await d.yesNo(p,"Recover cards discarded by Spells?"))
      for(const c of charity(d,p))await d.toHand(c,"effect");
  });
  normal("Brave Attack",(d,{p})=>d.phase==="main1"&&attackersOf(d,p).length>=2&&d.monsters(1-p).length>0&&
    d.players[p].flags.brave!==d.turn,(d,{p})=>{d.players[p].flags.brave=d.turn;});
  const impactPool=(d,p)=>H.graveMon(d,1-p,c=>c.battleDestroyedTurn===d.turn);
  normal("Impact Revive",(d,{p})=>d.phase==="main2"&&free(d,1-p)&&impactPool(d,p).length>0&&
      d.players[p].flags.battledTurn===d.turn&&d.players[p].flags.impact!==d.turn,async(d,{p})=>{
    const c=await d.pickCard(p,"Revive an opposing monster.",impactPool(d,p));
    if(!c)return;
    const z=await d.specialSummon(1-p,c,{position:"choose"});
    if(z){await boost(d,z,500);d.players[p].flags.impact=d.turn;}
  });
  targeted("Time Travel",(d,z,q,p)=>p===q&&!z.card.token,async(d,z,{p})=>{
    const i=d.locate(z).i;
    z.card.travel={i,p,defense:z.defense,faceUp:z.faceUp};
    await d.banish(z.card,"effect");
  });
  async function predict(d,z,p){
    // Page the choices so the handheld menu stays small even for long combos.
    let n=0;
    for(;;){
      const options=Array.from({length:6},(_,i)=>String(n+i));
      options.push("More");
      if(n)options.push("Back");
      const pick=await d.choose(p,"How many Spells will you activate?",options);
      if(pick==="More"){n+=6;continue;}
      if(pick==="Back"){n-=6;continue;}
      n=Number(pick);break;
    }
    z.data.alms={turn:d.turn,n,start:d.players[p].flags.spellCount||0};
    if(n)for(const q of [0,1])await d.heal(q,500*n,"effect");
  }
  setOnly("Magical Alms",()=>true,async(d,l)=>{await d.heal(l.p,1000,"effect");await predict(d,l.zone,d.turnPlayer);});
  define("Magical Alms",{
    standby:(d,z)=>predict(d,z,d.turnPlayer),
    endPhase:async(d,z)=>{
      const a=z.data.alms,p=d.turnPlayer;
      if(a?.turn===d.turn&&(d.players[p].flags.spellCount||0)-a.start<a.n)await d.damage(p,1000*a.n,"effect");
    }
  });
  const tickCounter=(d,z,p)=>{if(p===d.turnPlayer)z.counters.time=(z.counters.time||0)+1;};
  setOnly("Ground Erosion",()=>true,noop);
  define("Ground Erosion",{standby:tickCounter,ignition:{
    can:(d,l)=>l.zone.counters.time>0&&d.monsters(1-l.p).length>0,
    cost:async(d,l)=>{l.data.n=l.zone.counters.time;await d.sendToGrave(l.card,"tribute");},
    target:(d,l)=>H.target(d,l,"Erode which monster zone?",(z,q)=>q!==l.p,monsters),
    resolve:(d,l)=>{
      const t=H.t(d,l);if(!t)return;
      t.data.erosion={negated:t.data.erosion?.negated??t.negated};t.negated=true;
      t.links=t.links.filter(k=>k.kind!=="erosion");
      return d.addLink(t,{kind:"erosion",stats:{atk:-500*l.data.n}});
    }
  }});
  define("Summoning Clock",{standby:tickCounter,activate:{
    stays:true,when:"chain",can:(d,l)=>l.last?.p===1-l.p&&(isSpell(l.last.card)||C.isTrap(l.last.card.no)),resolve:noop
  },ignition:{
    can:(d,l)=>{
      const n=l.zone.counters.time;
      return n>0&&d.tributable(l.p).length>0&&affordable(d,l.p,Infinity).length>=n&&free(d,l.p)+1>=n;
    },
    cost:async(d,l)=>{
      l.data.n=l.zone.counters.time;
      if(!await tribute(d,l.p))return false;
      await d.sendToGrave(l.card,"tribute");
    },
    resolve:async(d,l)=>{
      const pool=affordable(d,l.p,Infinity);
      if(pool.length<l.data.n)return;
      const chosen=await d.pickCards(l.p,"Summon from your hand.",pool,null,{count:l.data.n});
      for(const c of chosen||[])await d.specialSummon(l.p,c,{position:"choose"});
    }
  }});
  // Spells played from unusual locations still go through activation costs,
  // target selection and normal chain cleanup.
  const usableNow=(d,p,c)=>{
    const a=DM.effectOf(c.no)?.activate;
    return !!a&&d.freeSpellZone(p)>=0&&d.canActivate(p,c,a,{fromHand:true});
  };
  async function playNow(d,p,c){
    if(!c||!usableNow(d,p,c))return;
    const link=await d.activate(p,{card:c,from:"hand"},null,null);
    if(link)await d.buildChain([link],null);
  }
  const reroute=async(d,l)=>{
    const prev=l.prev;
    if(!prev||prev.negated)return;
    const a=DM.effectOf(prev.card.no).activate;
    prev.p=l.p;
    if(a?.target){
      prev.targets=[];delete prev.selected;
      if(await a.target(d,prev)===false)prev.negated=true;
    }
  };
  for(const title of ["Spell Transfer","Curse Transfer","Bounce Spell"]){
    const curse=title==="Curse Transfer";
    define(title,{fastSpell:true,activate:{speed:2,when:"chain",
      can:(d,l)=>l.last?.p===1-l.p&&!l.last.fromMonster&&(curse?C.isTrap(l.last.card.no):isSpell(l.last.card)),
      resolve:async(d,l)=>{
        await reroute(d,l);
        const s=l.prev.zone;
        if(title==="Bounce Spell"&&s&&d.locate(s)&&l.prev.stays){
          const i=C.icon(s.card.no)===DM.ICON.FIELD?10:d.freeSpellZone(l.p),old=d.locate(s);
          if(i>=0&&!d.players[l.p].zones[i]){
            d.players[old.p].zones[old.i]=null;d.players[l.p].zones[i]=s;
          }
        }
        if(title==="Spell Transfer"&&await d.yesNo(l.p,"Draw a card?"))await d.drawCards(l.p,1);
      }
    }});
  }
  normal("Magical Neutralizing Force Field",()=>true,async(d,{p})=>{
    const side=await d.choose(p,"Neutralize Spells on which side?",["Mine","Opponent"]);
    const q=side==="Mine"?p:1-p;
    for(const s of d.allZones(q))if(s.faceUp&&C.isSpell(s.card.no))s.negated=true;
    const affected=d.monsters(q);
    for(const z of affected){
      for(const link of z.links)if(link.kind==="equip"&&C.isSpell(link.from.card.no))link.from.negated=true;
      z.links=z.links.filter(l=>l.kind==="equip"||!l.spellModifier);
    }
    d.temp=d.temp.filter(t=>!affected.includes(t.zone)||!t.spellModifier);
  });
  setOnly("Masked Doll",()=>true,noop);define("Masked Doll",{maskGuard:true});
  setOnly("Limit Tribute",()=>true,noop);define("Limit Tribute",{limitTribute:true});
  define("Joyful Doom",{watchTribute:true,activate:{when:"tribute-start",can:(d,l)=>l.event.p!==l.p,
    resolve:async(d,{event:e,p})=>{
      await d.heal(p,e.tributes.reduce((n,z)=>n+d.atkOf(z),0),"effect");
      for(const z of e.tributes)z.links.push({kind:"self",stats:{setAtk:0}});
    }}});
  setOnly("Spell Sanctuary",()=>true,async d=>{
    for(const p of [d.turnPlayer,1-d.turnPlayer])if(d.players[p].deck.some(isSpell))await H.searchDeck(d,p,isSpell,"Choose a Spell.");
  });
  define("Spell Sanctuary",{sanctuarySpells:true});
  define("Spell Textbook",{activate:{
    can:(d,{p,card})=>d.players[p].hand.some(c=>c!==card)&&d.players[p].deck.length,
    cost:async(d,{p})=>{for(const c of d.players[p].hand.slice())await d.discard(p,c,"cost");},
    resolve:async(d,{p})=>{
      const pl=d.players[p];DM.shuffle(d,pl.deck);
      const c=pl.deck[0];
      if(await d.drawCards(p,1)&&pl.hand.includes(c)&&isSpell(c)&&usableNow(d,p,c)&&await d.yesNo(p,"Play "+name(c)+"?"))await playNow(d,p,c);
    }
  }});
  const compensation=(d,p)=>affordable(d,p,Infinity).filter(c=>C.level(c.no)<=4);
  define("Thirst for Compensation",{watchHand:true,activate:{when:"hand-gain",
    can:(d,{p,event:e})=>e.p!==p&&e.count>0&&free(d,p)>0&&compensation(d,p).length>0,
    resolve:async(d,{p,event:e})=>{
      const pool=compensation(d,p),max=Math.min(free(d,p),e.count,pool.length);
      if(!max)return;
      const count=max===1?1:await d.choose(p,"How many monsters?",Array.from({length:max},(_,i)=>max-i));
      if(!count)return;
      const list=await d.pickCards(p,"Choose monsters.",pool,null,{count});
      for(const c of list||[])await d.specialSummon(p,c,{position:"choose"});
    }
  }});
  define("Zombie's Jewel",{watchSpellGrave:true,activate:{when:"spell-grave",
    can:(d,{p,event:e})=>e.p!==p&&d.players[e.p].grave.includes(e.card),
    resolve:async(d,{p,event:e})=>{
      const q=e.p,pl=d.players[q];if(!pl.grave.includes(e.card))return;
      d.take(e.card);d.players[p].hand.push(e.card);await d.emit({type:"to-hand",card:e.card,why:"effect"});
      const c=pl.deck[0];if(!await d.drawCards(q,1)||!pl.hand.includes(c))return;
      if(isSpell(c)&&usableNow(d,q,c)&&await d.yesNo(q,"Play "+name(c)+"?"))return playNow(d,q,c);
      const o=d.mainActions(q).find(a=>a.card===c&&["set-spell","set-monster","summon"].includes(a.act));
      if(o&&await d.yesNo(q,o.label+"?"))await d.doAction(q,o);
    }
  }});
  normal("Hand Control",(d,{p})=>d.players[1-p].hand.length>0,async(d,{p})=>{
    const no=(await d.choose(p,"Declare a Spell.",H.spellNames()))?.value;
    const c=d.players[1-p].hand.find(c=>c.no===no&&isSpell(c));
    if(c)await playNow(d,1-p,c);
  });
  const lostSpells=(d,p)=>d.players.flatMap(pl=>pl.banished).filter(c=>!c.faceDown&&isSpell(c)&&usableNow(d,p,c));
  normal("Aria From Beyond",(d,{p})=>d.players.some(pl=>pl.banished.some(c=>!c.faceDown&&isSpell(c))),async(d,{p})=>{
    await playNow(d,p,await d.pickCard(p,"Play a banished Spell.",lostSpells(d,p)));
  });
  normal("Take One Chance",(d,{p})=>d.players[p].grave.length>0,async(d,{p})=>{
    const pile=d.players[p].grave,c=pile[Math.floor(d.rng()*pile.length)];
    if(!c)return;
    if(C.isMonster(c.no))await d.specialSummon(p,c,{position:"choose"});
    else await playNow(d,p,c);
  });
  const academyPool=(d,p)=>affordable(d,p,Infinity).filter(c=>C.type(c.no)===DM.typeNo("Spellcaster")&&
    DM.tributesFor(c.no,DM.effectOf(c.no))<=Math.min(d.tributeLimit(p),d.tributable(p).length)&&(free(d,p)||C.level(c.no)>4));
  define("Magical Academy",{activate:{
    can:(d,{p,card})=>d.players[p].hand.filter(c=>c!==card).length>=3&&academyPool(d,p).length>0,
    cost:async(d,l)=>{
      const c=l.data.mage=await d.pickCard(l.p,"Summon which Spellcaster?",academyPool(d,l.p));
      if(!c)return false;
      const discards=await d.pickCards(l.p,"Discard two.",d.players[l.p].hand,t=>t!==c,{count:2});
      if(!discards||discards.length!==2)return false;
      for(const card of discards)await d.discard(l.p,card,"cost");
    },
    resolve:async(d,{p,data:{mage:c}})=>{
      if(!academyPool(d,p).includes(c))return;
      for(let i=DM.tributesFor(c.no,DM.effectOf(c.no));i>0;i--)if(!await tribute(d,p))return;
      const m=await d.specialSummon(p,c,{position:"choose"});
      if(m){m.links.push({kind:"self",stats:{level:2,atk:500}});m.data.academy=d.turn;}
    }
  }});
  const recyclePool=(d,p)=>{
    const machine=c=>C.type(c.no)===DM.typeNo("Machine");
    const field=d.monsters(p).filter(z=>!z.card.token&&(z.faceUp?H.isType(d,z,"Machine"):machine(z.card))).map(z=>z.card);
    return DM.fusionsFrom(d,p,field.concat(H.graveMon(d,p,machine)))
      .filter(x=>free(d,p)||x.materials.some(c=>field.includes(c)));
  };
  normal("Recycling Plant",(d,{p})=>recyclePool(d,p).length,async(d,{p})=>{
    const o=await d.choose(p,"Fuse which Machine materials?",recyclePool(d,p).map(x=>({label:name(x.fusion),x})));
    if(!o)return;
    const materials=await DM.fusionMaterials(d,p,o.x);
    for(const c of materials)await d.banish(c,"fusion");
    const m=await d.specialSummon(p,o.x.fusion,{how:"fusion",position:"choose"});
    if(m){m.data.quickAttack=d.turn;m.data.materials=materials;}
  });
  const canSurprise=(d,{p})=>d.turn>0&&d.turnPlayer===p&&d.phase==="main2"&&
    d.players[p].flags.battledTurn===d.turn&&d.players[p].flags.surprise!==d.turn&&
    d.monsters(p).some(m=>m.data.summonTurn===d.turn&&m.data.summonKind!=="flip");
  normal("Surprise Attack from Beyond",canSurprise,(d,l)=>{
    if(canSurprise(d,l))d.players[l.p].flags.surprise=d.turn;
  });
  define("Turn Jump",{activate:{when:"any",can:d=>d.phase==="battle"&&!d.inDamageStep,
    resolve:d=>d.jumpTurns(6)}});

  // Attack responses and forced battles.
  define("Class System",{activate:{when:["chain","before-damage"],
    can:(d,{last,p})=>{
      const a=d.attack;
      return a?.p===1-p&&a.target&&!a.negated&&last?.p===a.p&&last.card===a.attacker.card&&
        d.controllerOf(a.target)===p&&H.lvl(d,a.attacker)<=H.lvl(d,a.target);
    },
    resolve:(d,{prev})=>{prev.negated=true;H.negateAttack(d);}
  }});
  define("Self Tribute",{watchDestruction:true,activate:{when:"would-destroy",
    can:(d,{p,event})=>event.p===p&&d.players[p].lp>1000,
    cost:(d,{p})=>d.payLp(p,1000),
    resolve:(d,{event})=>{for(const m of event.zones)if(d.locate(m))m.data.selfTributeTurn=d.turn;}
  }});
  define("Divine Wind",{watchBurn:true,activate:{when:"monster-burn",
    can:(d,l)=>l.event.p===l.p,
    resolve:async(d,{p,event})=>{event.prevented=true;await d.damage(1-p,event.amount+500,"effect");}
  }});
  define("Aid to the Doomed",{opponentHand:true,activate:{
    when:["destroyed","battle-destroyed"],
    can:(d,l)=>l.event.p===l.p&&d.phase==="battle"&&(l.event.card.token||C.isMonster(l.event.card.no))&&
      (!l.fromHand||d.turnPlayer===l.p||d.players[l.p].hand.length>=3),
    cost:async(d,l)=>{
      if(l.p!==d.turnPlayer&&!l.wasSet)for(let i=0;i<2;i++)if(!await H.discardOne(d,l.p))return false;
    },resolve:stop
  }});
  atAttack("Extinction Fist",async d=>{
    const a=d.attack,materials=a.attacker.data.materials||[];stop(d);
    await d.destroy(a.attacker,"effect");
    for(const c of materials)if(free(d,a.p)&&d.players[c.owner].grave.includes(c))
      await d.specialSummon(a.p,c,{position:"choose"});
  },d=>!d.attack.target&&["ritual","fusion"].includes(C.kind(d.attack.attacker.card.no)));
  atAttack("Guardian Formation",async(d,{p})=>{
    const z=d.attack.target,i=d.freeMonsterZone(p);
    if(!z||!d.locate(z)||i<0)return;
    H.negateAttack(d);const pl=d.players[p];
    pl.zones[d.locate(z).i]=null;pl.zones[i]=z;
    const c=await d.pickCard(p,"Play an Equip Spell?",pl.deck,c=>isSpell(c)&&C.icon(c.no)===DM.ICON.EQUIP&&usableNow(d,p,c),{cancel:true});
    if(c){await playNow(d,p,c);DM.shuffle(d,pl.deck);}
  },(d,{p})=>d.attack.target?.faceUp&&/Guardian/.test(name(d.attack.target.card))&&d.freeMonsterZone(p)>=0);
  for(const tablet of [false,true])onDestruction(tablet?"Mirror Tablet":"Martyr Curse",
    (d,{p,event:e})=>e.p===p&&H.up(d,p).length&&(tablet?e.by&&d.controllerOf(e.by)===1-p:H.up(d,1-p).length),
    async(d,{p,event:e})=>{
      const a=await d.pickZone(p,"Choose your battling monster.",(z,q)=>q===p&&z.faceUp,monsters);
      const b=tablet?e.by:await d.pickZone(p,"Choose their battling monster.",(z,q)=>q!==p&&z.faceUp,monsters);
      if(!a||!b||!d.locate(b))return;
      const old=d.attack,step=d.inDamageStep,neg=b.negated;
      const mod={zone:a,stats:{atk:Math.floor(d.atkOf(b)/2)}};
      if(tablet)d.temp.push(mod);else b.negated=true;
      d.inDamageStep=true;
      try{await d.resolveBattleDamage({attacker:a,target:b,p},d.live(a));}
      finally{d.attack=old;d.inDamageStep=step;b.negated=neg;d.temp=d.temp.filter(t=>t!==mod);}
    });
  define("Mirage Ruler",{trackBattle:true,activate:{when:"attack",stays:true,
    can:(d,l)=>l.event.p!==l.p&&d.monsters(l.p).length>0,resolve:noop},
    onEvent:async(d,z,p,e)=>{
      const state=d.players[p].flags.mirage;
      if(!state||e.p!==p||!["destroyed","battle-destroyed"].includes(e.type)||d.phase!=="battle"||
        d.monsters(p).length||!state.lost.length||state.lp<=1000||!await d.yesNo(p,"Restore the field and pay 1000 LP?"))return;
      await d.sendToGrave(z.card,"tribute");
      for(const m of state.lost)if(d.players[m.card.owner].grave.includes(m.card)&&free(d,p))
        await d.specialSummon(p,m.card,{defense:m.defense});
      const pl=d.players[p],amount=state.lp-pl.lp;pl.lp=state.lp;
      await d.emit({type:"lp",p,amount,lp:pl.lp,why:"effect"});await d.payLp(p,1000);
    }
  });
  define("Mirage Spell",{watchStats:true,activate:{when:"stats-changing",
    can:(d,{event,p})=>event.p===p&&d.controllerOf(event.zone)===p,
    resolve:async(d,{p,event})=>{
      if(d.controllerOf(event.zone)!==p)return;
      event.prevented=true;
      await d.heal(p,event.amount,"effect");
    }
  }});
  define("Disgraced Mage",{shuffleLoss:true,afterDamageCalc:{resolve:async(d,l,o)=>{
    if(!o.card.token)await d.toDeck(o.card,"shuffle","effect");
  }}});
  targeted("Spirit Sword of Sealing",(d,z)=>!z.card.token,async(d,z)=>{
    const {p}=d.locate(z),pl=d.players[p];
    (pl.flags.outside??=[]).push({card:z.card,faceUp:z.faceUp,defense:z.defense});
    const from=d.take(z.card);await d.afterLeave(z.card,from,"sealed");
  });
  setOnly("The Legendary Gambler",()=>true,noop);define("The Legendary Gambler",{gamble:true});
  setOnly("Cursed Twin Dolls",()=>true,async(d,{p,zone:z})=>{
    z.data.banishSide=(await d.choose(1-p,"Choose your role.",["Gain LP","Banish my GY"]))==="Gain LP"?p:1-p;
    for(const c of d.players[z.data.banishSide].grave.slice())await d.banish(c,"effect");
  });
  define("Cursed Twin Dolls",{twinDolls:true,onEvent:async(d,z,p,e)=>{
    if(e.type==="sent-to-grave"&&z.data.banishSide!=null)await d.heal(1-z.data.banishSide,200,"effect");
  }});

  // Parasites, equipment and Armor.
  // Negative numbers are outside the collectible catalog. Equip tokens occupy
  // real back-row slots and disappear instead of being sent to a pile.
  const parasiteNo=-1;
  Object.defineProperty(YUGIOH_CARDS.cards,parasiteNo,{value:["Parasite Token",
    "The equipped monster becomes an Insect and cannot be Tributed.","spell",0,0,0,-1,-1,DM.ICON.EQUIP]});
  define(parasiteNo,{blocksTribute:true,equipOk:(d,m,p)=>d.controllerOf(m)===p});
  async function infest(d,source,q,m){
    const bug=source.data.paracide;
    if(!bug||!d.locate(bug)||!d.locate(source)||d.controllerOf(m)!==q||d.freeSpellZone(q)<0||
        m.links.some(k=>k.from?.data.parasiteSources?.includes(source)))return;
    const c=DM.newCard(parasiteNo,q);
    c.token={name:"Parasite Token"};
    const s=await wear(d,q,c,m,{type:DM.typeNo("Insect")});
    if(s)s.data.parasiteSources=[source,bug];
  }
  setOnly("Reckless Parasite",(d,{p})=>free(d,1-p)&&d.players[1-p].deck.some(namedCard("Parasite Paracide")),
    async(d,{p,zone})=>{
      zone.data.paracide=await summonDeck(d,1-p,namedCard("Parasite Paracide"),{defense:false,byRule:true});
      for(const m of d.monsters(1-p))await infest(d,zone,1-p,m);
    });
  define("Reckless Parasite",{onEvent:async(d,s,p,e)=>{
    if(e.p!==p&&["summoned","special-summoned","flip-summoned"].includes(e.type))
      await infest(d,s,1-p,e.zone);
  }});
  define("Parasite Caterpillar",{equipOk:(d,m,p)=>d.controllerOf(m)!==p,blocksTribute:true,bypass:true,
    afterDamageCalc:{anyBattle:true,can:(d,z,p)=>d.turnPlayer!==p&&d.freeSpellZone(p)>=0,
      resolve:(d,l,o)=>wear(d,l.p,l.card,o,{type:DM.typeNo("Insect")})},
    standby:async(d,z,p)=>{
      if(!z.equippedTo||d.turnPlayer===p)return;
      z.counters.time=(z.counters.time||0)+1;if(z.counters.time<3)return;
      if(!await d.destroy(z.equippedTo,"effect")||!free(d,1-p))return;
      const c=H.deckMon(d,p,namedCard("Poison Butterfly"))[0];
      if(c){await d.specialSummon(1-p,c,{position:"choose",byRule:true});DM.shuffle(d,d.players[p].deck);}
    }
  });
  define("Crystal Seal",{ring:true,blocksTribute:true,bypass:true,cannotBeDestroyed:(d,z,p,why)=>why==="effect",
    activate:{stays:true,can:(d,l)=>H.up(d,1-l.p).length>0,
      target:(d,l)=>H.target(d,l,"Seal a monster.",(z,q)=>q!==l.p&&z.faceUp,monsters),
      resolve:(d,l)=>{
        const z=H.t(d,l);if(!z){l.zone.data.discard=true;return;}
        d.equip(l.zone,z,null);l.zone.data.crystal=d.atkOf(z);
      }}
  });
  define("Trap Buster",{trapBuster:true});
  define("Landstar Shot",{...DM.equip((d,z)=>name(z.card)==="Brigadier of Landstar",{atk:600}),
    onToGrave:async(d,c,p,from,why)=>{
      if(why!=="equip-lost"||from.z.equippedTo.card.destroyedTurn!==d.turn)return;
      const m=await d.pickZone(p,"Lower opposing ATK.",(z,q)=>q!==p&&z.faceUp,monsters);
      if(m)await boost(d,m,-400);
    }
  });
  // This weapon remains a main-deck Equip so existing collections and decks stay valid.
  const weapon="Big Bang Dragon Blow";
  define(weapon,{equipOk:(d,m,p)=>d.controllerOf(m)===p,activate:{can:()=>false,resolve:noop}});
  DM.hermosEquips=(d,p,fromHand)=>{
    const pl=d.players[p];
    const set=H.st(d,p).find(z=>!z.faceUp&&name(z.card)===weapon);
    // Reserve space for Hermos itself if it has not yet been played.
    if(!set&&pl.zones.slice(5,10).filter(Boolean).length>=(fromHand?4:5))return [];
    const f=set?.card||inHandOrDeck(d,p,weapon)[0];
    if(!f)return [];
    const allies=H.up(d,p);
    return pl.hand.concat(allies.map(z=>z.card))
      .filter(c=>!c.token&&name(c)==="Big Bang Blow"&&allies.some(m=>m.card!==c))
      .map(c=>({label:weapon+" ("+name(c)+")",c,f,equip:async()=>{
        const m=await d.pickZone(p,"Equip Big Bang Dragon Blow to which monster?",(z,q)=>p===q&&z.faceUp,monsters);
        if(!m)return;
        const search=pl.deck.includes(f);
        if(set){
          if(!d.locate(set))return;
          set.faceUp=true;await d.equip(set,m,{});
          await d.emit({type:"equip",card:f,to:m});
          await d.event({type:"equipped",p,card:f,zone:m});
        }else if(search||pl.hand.includes(f))await wear(d,p,f,m,{});
        if(search)DM.shuffle(d,pl.deck);
      }}));
  };
  const blast={
    when:"any",speed:2,battleAction:true,can:(d,l)=>l.zone.equippedTo&&d.tributable(l.p).length&&d.monsters(1-l.p).length,
    cost:async(d,l)=>!!await tribute(d,l.p),
    resolve:async(d,{p})=>{
      let sum=0;
      for(const z of d.monsters(1-p).slice()){const atk=d.atkOf(z);if(await d.destroy(z,"effect"))sum+=atk;}
      await d.damage(1-p,sum,"effect");
    }
  };
  define("Big Bang Dragon Blow",{ignition:blast,backQuick:blast});
  define("Data Brain",{...DM.equip((d,z)=>name(z.card)==="Psychic Armor Head",{}),
    onToGrave:(d,c,p,from,why)=>{
      const l=d.effectLink;
      if(why==="equip-lost"&&from.z.equippedTo.card.destroyedTurn===d.turn&&l?.p===1-p&&isSpell(l.card))
        c.brain={turn:d.turn+(p===d.turnPlayer?2:1),no:l.card.no};
    },
    graveMain:{
      can:(d,l)=>l.card.brain?.turn===d.turn&&usableNow(d,l.p,l.card.brain),
      resolve:async(d,l)=>{
        const no=l.card.brain?.no;if(!no)return;
        delete l.card.brain;
        const copy=DM.newCard(no,l.p);await playNow(d,l.p,copy);
        const s=d.zoneOf(copy);
        if(s)s.z.data.brainCopy=true;else d.take(copy);
      }
    }
  });

  // Successive seals and the two arms summoned by Shunoros.
  const seals=["The Seal of Orichalcos","Orichalcos Deuteros","Orichalcos Tritos"];
  for(const i of [1,2])define(seals[i],{
    activate:{can:(d,l)=>!!piece(d,l.p,seals[i-1]),resolve:noop},
    aura:(d,s,p,z,q)=>p===q?{atk:500}:null,
    noExtraDeck:true,tritos:i===2,fieldAlias:DM.numberOf(seals[0]),
    cannotBeDestroyed:DM.effectOf(DM.numberOf(seals[0])).cannotBeDestroyed,
    protectsFromAttack:DM.effectOf(DM.numberOf(seals[0])).protectsFromAttack,
    ignition:{can:(d,l)=>l.zone.data.usedTurn!==d.turn&&d.monsters(l.p).length>0,
      resolve:(d,l)=>d.heal(l.p,d.monsters(l.p).length*500,"effect")},
    onEvent:async(d,z,p,e)=>{
      if(e.type==="attack"&&e.p!==p&&d.attack&&!d.attack.negated&&d.tributable(p).length&&
        await d.yesNo(p,"Tribute to negate this attack?")&&await tribute(d,p)){
        H.negateAttack(d);await d.destroy(e.attacker,"effect");
      }
    }
  });
  const arms=["Orichalcos Aristeros","Orichalcos Dexia"],body="Orichalcos Shunoros";
  define(body,{onSummon:async(d,z,p)=>{
    for(const title of arms)if(free(d,p)&&inHandOrDeck(d,p,title).length&&await d.yesNo(p,"Summon "+title+"?")){
      const m=await callNamed(d,p,title,true);if(m&&title===arms[0])await d.changePosition(m,true);
    }
  }});
  for(const title of arms){
    const left=title===arms[0];
    define(title,{specialOnly:true,namedSummonOnly:true,
      cannotBeDestroyed:(d,z,p)=>!!piece(d,p,body),
      onEvent:async(d,z,p,e)=>{
        if(left&&e.type==="attack"&&e.p!==p&&d.attack&&d.attack.target!==z&&d.canBeAttacked(z,p,e.attacker)&&
          await d.yesNo(p,"Intercept with Aristeros?")){d.attack.target=z;z.defense=true;}
      },
      battleStats:(d,z,p,o,attacking)=>left?(attacking?null:{setDef:d.atkOf(o)+300}):{setAtk:d.battleValue(o)+300},
      battleResult:(d,z,p,a,t)=>{
        const m=piece(d,p,body);
        if(m&&(left?z===t:z===t||z===a))boost(d,m,-(left?d.defOf(z):d.atkOf(z)));
      }
    });
  }
  // These entries load after the engine's initial response-window setup.
  for(const id of YUGIOH_CARDS.anime){
    if(!C.isTrap(id)&&C.icon(id)!==DM.ICON.QUICK)continue;
    const a=DM.effectOf(id).activate;
    a.when??=["main","any"];
    if(["Rare Metal Soul","Infestation","Ambush Shield","Energy Drain (DM)"].includes(C.name(id)))a.when.push("before-damage");
  }
})();
