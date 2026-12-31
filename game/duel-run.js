// Kaiba Corp's Duel Circuit. A clear also awards the original starter list, regardless of deck edits.
// Set checklists in print order, including repeated cards.
window.DuelRun=(()=>{
  "use strict";
  const lists={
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
  const relics={
    "Repair chip":"Recover 400 LP after each victory.",
    "Gold circuit":"Earn 250 extra DP per victory.",
    "Spare sleeve":"Win an extra card after each duel.",
    "Coolant cell":"Rest sites restore all LP.",
    "Trade pass":"Market purchases cost half price."
  };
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
  function start(starter,rng=Math.random){
    const main=ids(lists[starter]),run={starter,lp:8000,dp:0,stage:0,map:layout(0,rng),path:[],
      deck:{main,side:[],name:"Circuit"},trunk:{},earned:[],relics:[],wins:0};
    DuelClub.gain(run,main);
    return run;
  }
  function routes(run){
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
  const price=(r,n)=>has(r,"Trade pass")?n/2:n;
  function reward(run,type,n,rng=Math.random){
    const cards=[],messages=[];
    if(type==="relic"){
      const options=Object.keys(relics).filter(k=>!has(run,k));
      if(!options.length)return reward(run,"dp",600,rng);
      const key=pick(options,rng);
      run.relics.push(key);
      messages.push(key+" acquired! "+relics[key]);
    }else if(type==="hp"){
      const gain=Math.min(8000-run.lp,n);
      run.lp+=gain;
      messages.push("Recovered "+gain+" LP. You have "+run.lp+" LP.");
    }else if(type==="dp"){
      run.dp+=n;
      messages.push("You earned "+n+" DP.");
    }else if(type==="pack"){
      const code=pick(Object.keys(ARENA_PACKS),rng);
      cards.push(...ArenaDraft.openPack(code,rng).pack);
      messages.push("Opened a "+ARENA_PACKS[code].name+" pack!");
    }else if(type==="cards")cards.push(...n);
    DuelClub.gain(run,cards);
    run.earned.push(...cards);
    return {cards,messages};
  }
  function visit(run,node,rng=Math.random){
    if(!routes(run).includes(node))throw Error("Unreachable circuit node");
    const rewards=[];
    switch(node.kind){
      case "rest": rewards.push(reward(run,"hp",has(run,"Coolant cell")?8000:2500,rng));break;
      case "cache":rewards.push(reward(run,"pack",1,rng));break;
      case "event":{
        const [story,type,n]=pick([
          ["A sponsor wires you a bonus.","dp",900],
          ["You find a sealed case under the console.","pack",1],
          ["A technician offers you a prototype.","relic",1],
          ["A collector leaves you three cards.","cards",ArenaDraft.openPack(pick(Object.keys(ARENA_PACKS),rng),rng).pack.slice(3,6)],
          ["A service drone patches your duel disk.",run.lp<8000?"hp":"dp",run.lp<8000?1500:650]
        ],rng);
        const drop=reward(run,type,n,rng);
        drop.messages.unshift(story);
        rewards.push(drop);
        break;
      }
      case "market":run.market=true;break;
      default:run.encounter={node,foe:foe(run,node,rng)};return rewards;
    }
    run.path.push(node.lane);
    return rewards;
  }
  function buy(run,type,rng=Math.random){
    const base={pack:650,relic:1000,hp:400}[type],cost=price(run,base);
    if(!run.market || !base || cost>run.dp || (type==="hp" && run.lp===8000) ||
       (type==="relic" && run.relics.length===Object.keys(relics).length))return;
    run.dp-=cost;
    return reward(run,type,1500,rng);
  }
  function settle(run,result,rng=Math.random){
    const {foe,node}=run.encounter;
    run.lp=Math.max(0,Math.min(8000,result.lp[0]));
    if(result.winner===1 || !run.lp){run.end="lost";delete run.encounter;return [];}
    if(result.winner!==0)return []; // Replay a draw against the same deck.
    delete run.encounter;
    run.path.push(node.lane);
    run.wins++;
    const big=node.kind==="elite"||node.kind==="boss";
    const dp=(node.boss?1400:big?800:400)+run.stage*150+(has(run,"Gold circuit")?250:0);
    const drops=[reward(run,"dp",dp,rng),reward(run,"cards",
      DuelArena.shuffled(foe.deck,rng).slice(0,(big?2:1)+(has(run,"Spare sleeve")?1:0)),rng)];
    if(has(run,"Repair chip")&&run.lp<8000)drops.push(reward(run,"hp",400,rng));
    if(big||rng()<.35)drops.push(reward(run,"pack",1,rng));
    if(big)drops.push(reward(run,"relic",1,rng));
    if(node.boss){
      if(run.stage===titles.length-1)run.end="won";
      else {run.map=layout(++run.stage,rng);run.path=[];}
    }
    return drops;
  }
  function bank(player,run){
    if(!run.end||player.flags.duelRun!==run)return;
    const r=player.realms,dp=Math.min(run.dp,Player.MAX_MONEY-r.dp);
    const cards=run.end==="won"?run.earned.concat(ids(lists[run.starter])):run.earned;
    DuelClub.gain(r,cards);
    r.dp+=dp;
    const record=player.flags.circuitRecord||={clears:0,relics:[]};
    if(run.end==="won")record.clears++;
    record.relics=[...new Set([...record.relics,...run.relics])];
    delete player.flags.duelRun;
    return {dp,count:cards.length};
  }
  return {start,routes,visit,buy,price,settle,bank,titles,relics,foe};
})();
