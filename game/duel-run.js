// Kaiba Corp's Duel Circuit. Only a victory awards the original starter list, regardless of deck edits.
// Set checklists in print order, including repeated cards.
window.DuelRun=(()=>{
  "use strict";
  // Only used to pay out runs that began before starter drafting.
  const legacyLists={
    // https://yugipedia.com/wiki/Set_Card_Lists:Starter_Deck:_Yugi_Evolution_(TCG-EN)
    yugi:[
      "Dark Magician", "Mystical Elf", "Feral Imp", "Winged Dragon, Guardian of the Fortress #1",
      "Summoned Skull", "Beaver Warrior", "Gaia The Fierce Knight", "Celtic Guardian",
      "Great White", "Giant Soldier of Stone", "Mystic Clown", "Neo the Magic Swordsman",
      "Gazelle the King of Mythical Beasts", "Warrior Dai Grepher", "Dark Blade", "Wall of Illusion",
      "Man-Eater Bug", "Sangan", "Kuriboh", "Giant Rat",
      "Sonic Bird", "Zombyra the Dark", "Royal Magical Library", "Black Luster Soldier",
      "Black Luster Ritual", "Dark Hole", "Dian Keto the Cure Master", "Fissure",
      "Monster Reborn", "Change of Heart", "Last Will", "Card Destruction",
      "Remove Trap", "The Reliable Guardian", "Axe of Despair", "Malevolent Nuzzler",
      "Mystical Space Typhoon", "Mystic Plasma Zone", "Swords of Revealing Light", "Pot of Greed",
      "Trap Hole", "Waboku", "Magic Jammer", "Seven Tools of the Bandit",
      "Spellbinding Circle", "The Eye of Truth", "Backup Soldier", "Shift",
      "Disappear", "Raigeki Break",
    ],
    // https://yugipedia.com/wiki/Set_Card_Lists:Starter_Deck:_Kaiba_(TCG-NA)
    kaiba:[
      "Blue-Eyes White Dragon", "Hitotsu-Me Giant", "Ryu-Kishin", "The Wicked Worm Beast",
      "Battle Ox", "Koumori Dragon", "Judge Man", "Rogue Doll",
      "Kojikocy", "Uraby", "Gyakutenno Megami", "Mystic Horseman",
      "Terra the Terrible", "Dark Titan of Terror", "Dark Assailant", "Master & Expert",
      "Unknown Warrior of Fiend", "Mystic Clown", "Ogre of the Black Shadow", "Dark Energy",
      "Invigoration", "Dark Hole", "Ookazi", "Ryu-Kishin Powered",
      "Swordstalker", "La Jinn the Mystical Genie of the Lamp", "Rude Kaiser", "Destroyer Golem",
      "Skull Red Bird", "D. Human", "Pale Beast", "Fissure",
      "Trap Hole", "Two-Pronged Attack", "De-Spell", "Monster Reborn",
      "The Inexperienced Spy", "Reinforcements", "Ancient Telescope", "Just Desserts",
      "Lord of D.", "The Flute of Summoning Dragon", "Mysterious Puppeteer", "Trap Master",
      "Sogen", "Hane-Hane", "Reverse Trap", "Remove Trap",
      "Castle Walls", "Ultimate Offering",
    ],
  };
  const titles=["Relay station","Cipher vault","Summit core"];
  const bosses=[["rex","weevil","mako"],["mai","keith","bakura"],["yugi","kaiba","pegasus"]];
  const {descriptions:relics,rarity,maxLP,entryLP}=CircuitRelics;
  const pick=(a,rng)=>a[Math.floor(rng()*a.length)];
  const ids=names=>names.map(n=>DuelMonsters.numberOf(n));
  function layout(stage,rng){
    const boss=pick(bosses[stage],rng);
    const rows=[["duel"],["event","duel","cache"],["duel","elite","duel"],
      ["market","event","rest"],["duel","elite","event"],["rest","market","rest"],["boss"]];
    const map=rows.map((kinds,col)=>DuelArena.shuffled(kinds,rng).map((kind,lane)=>({
      kind,col,lane, next:[], ...(kind==="boss"?{boss}:{})
    })));
    // Adjacent routes share junctions. Outer lanes can always rejoin the middle.
    for(const row of map.slice(0,-1))for(const n of row){
      const next=map[n.col+1];
      n.next=next.filter(m=>row.length===1 || next.length===1 || n.lane===m.lane ||
        (n.lane!==1 ? m.lane===1 : m.lane===0 || rng()<.5)).map(m=>m.lane);
    }
    return map;
  }
  function starterChoices(run){
    if(!run.draft)return [];
    const main=run.deck.main;
    const fusionFull=main.length-DuelClub.mainCount(main)>=20;
    return run.draft.pack.filter(no=>!(run.trunk[no]>=3)&&
      !(fusionFull&&YUGIOH_CARDS.cards[no][2]==="fusion"));
  }
  function openStarterPack(run,rng){
    delete run.draft.cursor;
    // Skip packs with no legal pick. Visiting each set once also bounds retries.
    for(const key of DuelArena.shuffled(KameGame.PACK_SETS,rng)){
      run.draft.key=key;
      run.draft.pack=KameGame.rollPacks(run.trunk,key,1,rng);
      if(starterChoices(run).length)return;
    }
    // Extremely unlikely if every roll hit the copy limit.
    const pool=YUGIOH_SETS[run.draft.key].common.map(n=>DuelMonsters.numberOf(n))
      .filter(no=>!(run.trunk[no]>=3)&&YUGIOH_CARDS.cards[no][2]!=="fusion");
    run.draft.pack[0]=pick(pool,rng);
  }
  const entryFee=5000;
  function start(player,rng=Math.random){
    if(player.flags.duelRun||!(player.realms.dp>=entryFee))return;

    const run={entryFee,starter:[],draft:{},lp:8000,dp:0,stage:0,map:layout(0,rng),path:[],
      deck:{main:[],side:[],name:"Circuit"},trunk:{},earned:[],relics:[],wins:0};
    openStarterPack(run,rng);
    player.realms.dp-=entryFee;
    player.flags.duelRun=run;
    return run;
  }
  function draftCard(run,no,rng=Math.random){
    if(!starterChoices(run).includes(no))throw Error("Invalid starter pick");
    run.deck.main.push(no);
    run.starter.push(no);
    DuelClub.gain(run,[no]);
    if(DuelClub.mainCount(run.deck.main)===40)delete run.draft;
    else openStarterPack(run,rng);
  }
  function routes(run){
    if(run.draft)return [];
    const i=run.path.length;
    const lanes=i?run.map[i-1][run.path[i-1]].next:[0];
    return lanes.map(j=>run.map[i][j]);
  }
  function foe(run,node,rng=Math.random){
    if(node.boss){
      const rival=YUGIOH_DUELISTS[node.boss];
      return {name:rival.name,deck:KameGame.opponentDeck(rival),lp:[5000,6500,8000][run.stage]};
    }
    const elite=node.kind==="elite", tier=run.stage+(elite?1:0);
    const cap=[1200,1550,1800,2000][tier];
    const monsters=YUGIOH_CARDS.cards.flatMap((c,no)=>c && c[2]==="normal" && c[5]<=4 &&
      c[6]>=cap-450 && c[6]<=cap && c[7]<=cap+200 && DuelMonsters.playable(no) && KameGame.packOf(no)?[no]:[]);
    const support=["Reinforcements","Castle Walls","De-Spell","Remove Trap","Rush Recklessly","Trap Hole",
      "Fissure","Waboku","Malevolent Nuzzler","Monster Reborn","Mystical Space Typhoon","Axe of Despair"];
    const deck=DuelArena.shuffled(monsters,rng).slice(0,13).flatMap(no=>[no,no]);
    const spells=ids(support.slice(0,6+tier*2));
    deck.push(...DuelArena.shuffled([...spells,...spells,...spells],rng).slice(0,14));
    return {name:(elite?"Ace ":"Duelist ")+(10+Math.floor(rng()*90)),deck,lp:2000+run.stage*1500+(elite?1500:0)};
  }
  const has=(r,name)=>r.relics.includes(name);
  const price=(r,n)=>has(r,"Trade pass")?Math.round(n*.7):n;
  function reward(run,type,n,rng=Math.random){
    const cards=[],messages=[];
    if(type==="relic"){
      const key=typeof n==="string"?n:CircuitRelics.roll(run,n,rng);
      if(!key)return reward(run,"dp",600,rng);
      run.relics.push(key);
      messages.push(rarity[key]+" relic • "+key+"! "+relics[key]);
    }else if(type==="hp"){
      const gain=Math.min(maxLP(run)-run.lp,n);
      run.lp+=gain;
      messages.push("Recovered "+gain+" LP. You have "+run.lp+" LP.");
    }else if(type==="dp"){
      if(has(run,"Lucky Coin")&&rng()<.2){n*=2;messages.push("Lucky Coin doubled your reward!");}
      run.dp+=n;
      messages.push("You earned "+n+" DP.");
    }else if(type==="pack"){
      const sets=KameGame.PACK_SETS;
      if(has(run,"Pack Scanner"))return {choice:"pack",options:DuelArena.shuffled(sets,rng).slice(0,3),messages};
      return reward(run,"open",pick(sets,rng),rng);
    }else if(type==="open"){
      cards.push(...KameGame.rollPacks(run.trunk,n,1,rng));
      messages.push("Opened a "+YUGIOH_SETS[n].name+" pack!");
    }else if(type==="cards")cards.push(...n);
    DuelClub.gain(run,cards);
    run.earned.push(...cards);
    return {cards,messages};
  }
  function signal(run,rng){
    const events=[
      ["A sponsor wires you a bonus.","dp",900,"900 DP"],
      ["You find a sealed case under the console.","pack",1,"Booster pack"],
      ["A technician offers you a prototype.","relic",0,"Random relic"],
      ["A collector leaves you three cards.","gift",3,"Three cards"],
      run.lp<maxLP(run)?["A service drone patches your duel disk.","hp",1500,"Heal 1,500 LP"]:
        ["A service drone pays a rebate.","dp",650,"650 DP"]
    ];
    const drop={choice:"event",options:DuelArena.shuffled(events,rng).slice(0,2),messages:[]};
    const amplified=has(run,"Signal Amplifier");
    if(drop.options.slice(0,amplified?2:1).some(o=>o[1]==="gift")){
      drop.gift=KameGame.rollPacks(run.trunk,pick(KameGame.PACK_SETS,rng),1,rng).slice(0,3);
    }
    return amplified?drop:choose(run,drop,0,rng);
  }
  function choose(run,drop,index,rng=Math.random){
    if(!drop.choice||!drop.options[index])throw Error("Invalid circuit reward");
    const choice=drop.choice,value=drop.options[index];
    delete drop.choice;
    if(choice==="pack")return reward(run,"open",value,rng);
    if(choice==="card")return reward(run,"cards",[value],rng);
    const [story,type,n]=value;
    const prize=type==="gift"?reward(run,"cards",drop.gift,rng):
      reward(run,type,n,rng);
    prize.messages.unshift(story);
    return prize;
  }
  const cardCount=run=>has(run,"Spare sleeve")?4:3;
  const boosterChance=run=>has(run,"Treasure Detector")?60:10;
  function victoryCards(run,deck,rng){
    const count=cardCount(run);
    const pool=DuelArena.shuffled(deck,rng);
    if(!has(run,"Collector's Binder"))return [reward(run,"cards",pool.slice(0,count),rng)];
    return Array.from({length:count},()=>{
      const options=[];
      while(options.length<3&&pool.length){
        const i=pool.findIndex(no=>!options.includes(no));
        options.push(...pool.splice(i<0?0:i,1));
      }
      return {choice:"card",options,messages:[]};
    });
  }
  function visit(run,node,rng=Math.random){
    if(!routes(run).includes(node))throw Error("Unreachable circuit node");
    const rewards=[];
    switch(node.kind){
      case "rest": rewards.push(reward(run,"hp",has(run,"Coolant cell")?4000:2500,rng));break;
      case "cache":rewards.push(reward(run,"pack",1,rng));break;
      case "event":rewards.push(signal(run,rng));break;
      case "market":run.market=stock(run,rng);break;
      default:run.encounter={node,foe:foe(run,node,rng)};return rewards;
    }
    run.path.push(node.lane);
    return rewards;
  }
  function stock(run,rng=Math.random){
    const pool=Object.keys(YUGIOH_CARDS.packById).map(Number).filter(no=>DuelMonsters.playable(no));
    const card=DuelArena.shuffled(pool,rng).slice(0,9);
    const pack=DuelArena.shuffled(KameGame.PACK_SETS,rng).slice(0,5);
    const relic=[];
    while(relic.length<3){
      const key=CircuitRelics.roll({...run,relics:run.relics.concat(relic)},0,rng);
      if(!key)break;
      relic.push(key);
    }
    return {card,pack,relic};
  }
  function marketPrice(run,type,item){
    const base=type==="card"?{c:150,r:250,s:400,u:600,x:800}[KameGame.rarityOf(item)]:
      {pack:650,relic:1000,hp:400}[type];
    return price(run,base);
  }
  function buy(run,type,item,rng=Math.random){
    if(!run.market)return;
    const cost=marketPrice(run,type,item);
    if(!Number.isFinite(cost)||cost>run.dp)return;
    if(type==="hp"){
      if(run.lp>=maxLP(run))return;
    }else{
      const offers=run.market[type];
      if(!Array.isArray(offers)||!offers.includes(item)||(type==="relic"&&has(run,item)))return;
      offers.splice(offers.indexOf(item),1);
    }
    run.dp-=cost;
    run.spentDP=(run.spentDP||0)+cost;
    if(type==="card")return reward(run,"cards",[item],rng);
    if(type==="pack")return reward(run,"open",item,rng);
    return reward(run,type,type==="hp"?1500:item,rng);
  }
  function settle(run,result,rng=Math.random){
    const {foe,node}=run.encounter;
    run.lp=Math.max(0,Math.min(maxLP(run),result.lp[0]));
    if(result.winner===1 || !run.lp){run.end="lost";delete run.encounter;return [];}
    if(result.winner!==0)return []; // Replay a draw against the same deck.
    delete run.encounter;
    run.path.push(node.lane);
    run.wins++;
    const big=node.kind==="elite"||node.kind==="boss";
    const dp=(node.boss?1400:big?800:400)+run.stage*150+(has(run,"Gold circuit")?250:0);
    const drops=[reward(run,"dp",dp,rng),...victoryCards(run,foe.deck,rng)];
    if(has(run,"Repair chip")&&run.lp<maxLP(run))drops.push(reward(run,"hp",250,rng));
    if(has(run,"Perfect Victory")&&result.hurt===false&&run.lp<maxLP(run))drops.push(reward(run,"hp",1000,rng));
    if(big||rng()<boosterChance(run)/100)drops.push(reward(run,"pack",1,rng));
    if(big)drops.push(reward(run,"relic",node.boss?2:1,rng));
    if(node.boss){
      if(run.stage===titles.length-1)run.end="won";
      else {run.map=layout(++run.stage,rng);run.path=[];}
    }
    return drops;
  }
  // Settle the live encounter and credit the permanent Duelist profile together.
  function finishDuel(player,run,result,rng=Math.random){
    if(player.flags.duelRun!==run||run.end||!run.encounter)return;
    const {node}=run.encounter;
    const drops=settle(run,result,rng);
    if(run.encounter)return {drops}; // A replay cannot award EXP.
    const exp=run.end==="lost"?15:node.boss?125:node.kind==="elite"?75:40;
    return {drops,progress:KameGame.addExp(player.realms,exp)};
  }
  function bank(player,run){
    if(!run.end||player.flags.duelRun!==run)return;
    const r=player.realms,won=run.end==="won",drafted=Array.isArray(run.starter);
    // Older drafts paid 5,000 DP before the fee was saved. Fixed decks were free.
    const refund=won?(run.entryFee??(drafted?5000:0)):0;
    const total=run.dp+(run.spentDP||0)+refund;
    const dp=Math.min(total,Player.MAX_REALM_BALANCE-r.dp);
    const cards=won?run.earned.concat(drafted?run.starter:ids(legacyLists[run.starter])):run.earned;
    DuelClub.gain(r,cards);
    r.dp+=dp;
    const record=player.flags.circuitRecord||={clears:0,relics:[]};
    if(won)record.clears++;
    record.relics=[...new Set([...record.relics,...run.relics])];
    delete player.flags.duelRun;
    // The final boss ends the run without incrementing the zero-based stage.
    const sectors=won?titles.length:run.stage;
    const bonus=10*run.wins+50*sectors+(won?100:0);
    return {dp,count:cards.length,refund,capped:dp<total,
      progress:bonus?KameGame.addExp(r,bonus):null};
  }
  // Retire discontinued relics when reopening a saved circuit or its records.
  function refreshRelics(flags){
    for(const data of [flags.duelRun,flags.circuitRecord]){
      if(data?.relics)data.relics=data.relics.filter(key=>Object.hasOwn(relics,key));
    }
  }
  return {stock,marketPrice,cardCount,boosterChance,refreshRelics,entryFee,start,starterChoices,draftCard,routes,visit,buy,price,settle,finishDuel,bank,titles,relics,rarity,foe,choose,maxLP,entryLP};
})();
