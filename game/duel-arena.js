// Arena opponents are keyed by character or by a specific Domino High student.
window.DuelArena=(()=>{
  "use strict";
  const students=()=>["DH_00","DH_01","DH_02"].flatMap(map=>
    WORLD_MAPS[map].people.filter(p=>KameGame.isClassmate(p.script)).map(p=>p.script));
  function roster(flags){
    const ids=new Set(flags.duelFaced||[]);
    const won=wins=>Object.keys(wins||{}).filter(key=>wins[key]);
    for(const key of won(flags.duelSchoolWins).concat(won(flags.duelKingdom?.wins)))ids.add(key);
    if(flags.duelInvited||flags.duelTournament)
      for(const key of ["yugi","tea","joey","tristan"])ids.add(key);
    if(flags.duelKaibaDefeated||flags.duelTournament)ids.add("kaiba");
    for(const key of Realms.kingdom.bracket.slice(0,flags.duelKingdom?.stage||0))ids.add(key);
    const known=students();
    return [...ids].filter(key=>Array.isArray(YUGIOH_DUELISTS[key]?.deck)||known.includes(key));
  }
  function record(flags,rival){
    const keys=rival.tag ? ["para","dox"] : [rival.studentId ||
      Object.keys(YUGIOH_DUELISTS).find(k=>YUGIOH_DUELISTS[k]===rival)];
    flags.duelFaced=[...new Set([...(flags.duelFaced||[]),...keys.filter(Boolean)])];
  }
  function opponent(key){
    if(!KameGame.isClassmate(key))return YUGIOH_DUELISTS[key];
    const student=KameGame.classmate(key);
    return {...student,name:"Student "+(students().indexOf(key)+1)};
  }
  function shuffled(items,rng=Math.random){
    const out=items.slice();
    for(let i=out.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  function enter(flags,rng){
    const pool=roster(flags);
    if(pool.length<8)return;
    // The player occupies the first slot. Store the other seven and their pairings.
    return flags.duelBracket=shuffled(pool,rng).slice(0,7);
  }
  function advance(flags,result,rng=Math.random){
    const draw=flags.duelBracket;
    if(!draw||result?.winner==null)return;
    if(result.winner===1){delete flags.duelBracket;return;}
    if(draw.length===1){
      flags.duelArenaTitles=(flags.duelArenaTitles||0)+1;
      delete flags.duelBracket;
      return;
    }
    // Simulate the other tables by picking one winner per pair.
    flags.duelBracket=[];
    for(let i=1;i<draw.length;i+=2)flags.duelBracket.push(draw[i+(rng()<.5?0:1)]);
  }
  const fees={Tournament:2000,Draft:4000,Sealed:3000};
  function register(player,mode,code){
    const {flags:f,realms:r}=player, fee=fees[mode];
    if(!fee || !(r.dp>=fee))return;
    let event;
    if(mode==="Tournament"){
      DuelClub.prepare(r);
      if(f.duelBracket || DuelClub.mainCount(r.decks[r.deckSlot].main)<40)return;
      event=enter(f);
      if(!event)return;
    }else{
      if(f.duelLimited || !ARENA_PACKS[code])return;
      event=f.duelLimited=ArenaDraft.start(mode,code);
      ArenaDraft.collect(event,r);
    }
    r.dp-=fee;
    return event;
  }
  // Settle once against the exact round or pool that started the match.
  // Earlier tournament wins have already paid 2,000 DP and 100 EXP each.
  function settle(player,event,result){
    if(!event || ![0,1].includes(result?.winner))return;
    const {flags:f,realms:r}=player, win=result.winner===0;
    let dp,exp,tokens;
    if(event===f.duelBracket){
      const final=event.length===1;
      dp=win?(final?5000:2000):0;
      exp=win?(final?200:100):25;
      tokens=final?(win?3:1):0;
      advance(f,result);
    }else if(event===f.duelLimited && event.deck){
      const draft=event.mode==="Draft";
      dp=win?(draft?1500:1000):0;
      exp=draft?(win?150:50):(win?100:25);
      tokens=win?1:0;
      delete f.duelLimited;
    }else return;
    dp=Math.min(dp,Player.MAX_MONEY-r.dp);
    tokens=Math.min(tokens,Number.MAX_SAFE_INTEGER-(r.packTokens||0));
    r.dp+=dp;
    r.packTokens=(r.packTokens||0)+tokens;
    return {...KameGame.addExp(r,exp),dp,tokens};
  }
  return {roster,record,opponent,enter,advance,shuffled,fees,register,settle};
})();

// Limited play uses temporary pools. Each pack has nine distinct cards,
// at least four low-level summons and at most one Fusion. Collate at most
// three copies across a draft (or each sealed pool) so 40 are always legal.
window.ArenaDraft=(()=>{
  "use strict";
  const card=n=>YUGIOH_CARDS.cards[n];
  const fusion=n=>card(n)[2]==="fusion";
  const starter=n=>card(n)[5]>0 && card(n)[5]<=4 && !fusion(n) &&
    card(n)[2]!=="ritual" && !DuelMonsters.effectOf(n)?.specialOnly;
  function openPack(code,pulled,rng){
    const pool=DuelArena.shuffled(ARENA_PACKS[code].ids.filter(n=>(pulled[n]||0)<3),rng);
    const pack=pool.filter(starter).slice(0,4);
    for(const n of pool){
      if(pack.includes(n)||fusion(n)&&pack.some(fusion))continue;
      pack.push(n);
      if(pack.length===9)break;
    }
    for(const n of pack)pulled[n]=(pulled[n]||0)+1;
    return DuelArena.shuffled(pack,rng);
  }
  function value(n){
    const c=card(n);
    if(fusion(n))return -1;
    if(starter(n))return Math.max(c[6],c[7]*.78)+300;
    if(c[2]==="spell"||c[2]==="trap")return 1250-KameGame.rarityRank(n)*120;
    return c[2]==="ritual"||DuelMonsters.effectOf(n)?.specialOnly?50:c[6]-c[5]*170;
  }
  function build(pool){
    const sorted=pool.slice().sort((a,b)=>value(b)-value(a));
    const monsters=sorted.filter(starter).slice(0,18);
    const rest=sorted.filter(n=>!fusion(n));
    for(const n of monsters)rest.splice(rest.indexOf(n),1);
    return monsters.concat(rest.slice(0,40-monsters.length),sorted.filter(fusion));
  }
  function finish(state){
    state.deck={main:build(state.pools[0]),side:[],name:state.mode};
    state.foe=build(state.pools[1]);
  }
  function start(mode,code,rng=Math.random){
    const state={mode,code,pools:[[],[]],pack:[],round:1,pulled:{}};
    if(mode==="Sealed"){
      for(const pool of state.pools){
        const counts={};
        for(let i=0;i<6;i++)pool.push(...openPack(code,counts,rng));
      }
      finish(state);
    }else state.pack=openPack(code,state.pulled,rng);
    return state;
  }
  function pick(state,no,rng=Math.random){
    if(!state.pack.includes(no))throw Error("Card outside draft pack");
    state.last=null;
    function take(p,n){
      state.pools[p].push(n);
      state.pack.splice(state.pack.indexOf(n),1);
      if(!state.pack.length){
        if(state.round===12)return finish(state);
        state.round++;
        state.pack=openPack(state.code,state.pulled,rng);
      }
    }
    // Odd-sized packs alternate the opening pick naturally. A human pick
    // always gives the CPU exactly one pick, possibly from the next pack.
    take(0,no);
    const ai=state.pools[1],need=ai.filter(starter).length<Math.ceil(ai.length*.42);
    const score=n=>value(n)+(need&&starter(n)?600:0);
    state.last=state.pack.reduce((best,n)=>score(n)>score(best)?n:best);
    take(1,state.last);
  }
  // The event pool stays separate for deck construction. Only the player's
  // pool earns permanent copies. Old paused events have no credited count.
  function collect(state,realms){
    const pool=state.pools[0], from=state.credited??0;
    if(from>=pool.length)return;
    DuelClub.gain(realms,pool.slice(from));
    state.credited=pool.length;
  }
  return {start,pick,build,starter,collect};
})();
