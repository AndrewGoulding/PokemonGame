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

// Event printings stay with individual pulls. The permanent Trunk counts card IDs.
window.ArenaDraft=(()=>{
  "use strict";
  const card=n=>YUGIOH_CARDS.cards[n];
  const fusion=n=>card(n)[2]==="fusion";
  const starter=n=>card(n)[5]>0 && card(n)[5]<=4 && !fusion(n) &&
    card(n)[2]!=="ritual" && !DuelMonsters.effectOf(n)?.specialOnly;
  const labels={c:"Common",sp:"Short Print",ssp:"Super Short Print",r:"Rare",
    s:"Super Rare",u:"Ultra Rare",x:"Secret Rare",ult:"Ultimate Rare"};
  const rank=key=>Object.keys(labels).indexOf(key);
  // One premium slot, replacing a Rare. Odds and print-run assumptions in docs/arena-packs.md.
  function premium(set,roll){
    if(set.ult){
      if(roll<2/24)return "ult";
      if(roll<3/24)return "u";
    }else{
      if(roll<1/24)return "x";
      if(roll<3/24)return "u";
    }
    return roll<9/24?"s":"r";
  }
  function openPack(code,rng=Math.random){
    const set=ARENA_PACKS[code], key=premium(set,rng()), list=set[key];
    const hit=list[Math.floor(rng()*list.length)];
    const pack=[], common=[...set.c,...set.sp||[],...set.ssp||[]];
    const weight=no=>({c:4,sp:2,ssp:1})[set.base[no]];
    let total=common.reduce((sum,n)=>sum+weight(n),0);
    for(let i=0;i<8;i++){
      let roll=rng()*total;
      const at=common.findIndex(n=>(roll-=weight(n))<0);
      const [no]=common.splice(at,1);
      total-=weight(no);
      pack.push(no);
    }
    pack.splice(4,0,hit);
    return {pack,ultimate:key==="ult"?hit:null};
  }
  function printing(state,no,slot){
    const base=ARENA_PACKS[state.code].base[no];
    if(slot==="pack")return state.ultimate===no?"ult":base;
    if(Number.isInteger(slot))return state.finishes?.[0][slot]||base;
    // The editor groups identical IDs. Show both finishes if the pool has both.
    const types=new Set();
    state.pools[0].forEach((id,i)=>{if(id===no)types.add(state.finishes?.[0][i]||base);});
    return types.size>1?"mixed":types.values().next().value||base;
  }
  function rarity(state,no,slot){
    const key=printing(state,no,slot);
    return key==="mixed"?labels[ARENA_PACKS[state.code].base[no]]+" / Ultimate Rare":labels[key];
  }
  function rarityRank(state,no,slot){
    const key=printing(state,no,slot);
    return -rank(key==="mixed"?"ult":key);
  }
  function add(state,p,no){
    if(!state.finishes)state.finishes=state.pools.map(pool=>pool.map(n=>ARENA_PACKS[state.code].base[n]));
    state.finishes[p].push(printing(state,no,"pack"));
    state.pools[p].push(no);
  }
  function value(n,code){
    const c=card(n);
    if(fusion(n))return -1;
    if(starter(n))return Math.max(c[6],c[7]*.78)+300;
    if(c[2]==="spell"||c[2]==="trap")return 1250+Math.max(0,rank(ARENA_PACKS[code].base[n])-2)*120;
    return c[2]==="ritual"||DuelMonsters.effectOf(n)?.specialOnly?50:c[6]-c[5]*170;
  }
  function legal(pool){
    const copies={};
    return pool.filter(n=>(copies[n]=(copies[n]||0)+1)<=3);
  }
  function build(pool,code,size=40){
    const sorted=legal(pool).sort((a,b)=>value(b,code)-value(a,code));
    const monsters=sorted.filter(starter).slice(0,Math.min(size,18));
    const rest=sorted.filter(n=>!fusion(n));
    for(const n of monsters)rest.splice(rest.indexOf(n),1);
    return monsters.concat(rest.slice(0,size-monsters.length),sorted.filter(fusion));
  }
  function finish(state){
    // Preserve every pull even if a pool has fewer than 40 legal main cards.
    state.size=Math.min(40,...state.pools.map(pool=>legal(pool).filter(n=>!fusion(n)).length));
    state.deck={main:build(state.pools[0],state.code,state.size),side:[],name:state.mode};
    state.foe=build(state.pools[1],state.code,state.size);
  }
  function start(mode,code,rng=Math.random){
    const state={mode,code,pools:[[],[]],finishes:[[],[]],pack:[],round:1};
    if(mode==="Sealed"){
      for(const p of [0,1])for(let i=0;i<6;i++){
        const {pack,ultimate}=openPack(code,rng);
        state.ultimate=ultimate;
        for(const no of pack)add(state,p,no);
      }
      state.ultimate=null;
      finish(state);
    }else Object.assign(state,openPack(code,rng));
    return state;
  }
  function pick(state,no,rng=Math.random){
    if(!state.pack.includes(no))throw Error("Card outside draft pack");
    state.last=null;
    function take(p,n){
      add(state,p,n);
      state.pack.splice(state.pack.indexOf(n),1);
      if(!state.pack.length){
        if(state.round===12)return finish(state);
        state.round++;
        Object.assign(state,openPack(state.code,rng));
      }
    }
    // Odd-sized packs alternate the opening pick naturally. A human pick
    // always gives the CPU exactly one pick, possibly from the next pack.
    take(0,no);
    const ai=state.pools[1],need=ai.filter(starter).length<Math.ceil(ai.length*.42);
    const score=n=>value(n,state.code)+(need&&starter(n)?600:0);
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
  return {start,pick,build,starter,collect,openPack,rarity,rarityRank};
})();
