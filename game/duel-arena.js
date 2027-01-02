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
    // Old saves may list the two finalists from the former arena practice duels.
    for(const key of ["rex","weevil"])
      if(!flags.duelKingdomCleared && !flags.duelKingdom?.wins?.[key])ids.delete(key);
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
  function enter(flags,rng=Math.random){
    const pool=roster(flags);
    if(pool.length<8)return;
    // The player occupies the first slot. Store the other seven and their pairings.
    const seats=[];
    while(seats.length<7){
      const named=pool.filter(k=>!KameGame.isClassmate(k));
      const choices=named.length && rng()<.75?named:pool;
      const key=choices[Math.floor(rng()*choices.length)];
      seats.push(key);
      pool.splice(pool.indexOf(key),1);
    }
    return flags.duelBracket=shuffled(seats,rng);
  }
  // The duel engine uses -1 for a draw. Only a seat index can score.
  const decided=result=>result?.winner===0 || result?.winner===1;
  function advance(flags,result,rng=Math.random){
    const draw=flags.duelBracket;
    if(!draw||!decided(result))return;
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
  function register(player,mode,code,tournament=false){
    const {flags:f,realms:r}=player, fee=fees[mode];
    if(!fee || !(r.dp>=fee))return;
    let event;
    if(mode==="Tournament"){
      DuelClub.prepare(r);
      if(f.duelBracket || DuelClub.mainCount(r.decks[r.deckSlot].main)<40)return;
      event=enter(f);
      if(!event)return;
    }else{
      if(f.duelLimited || !ArenaDraft.available(r,code))return;
      event=f.duelLimited=ArenaDraft.start(mode,code,Math.random,tournament);
      ArenaDraft.collect(event,r);
    }
    r.dp-=fee;
    return event;
  }
  // Settle once against the exact round or pool that started the match.
  // Earlier tournament wins have already paid 2,000 DP and 100 EXP each.
  function settle(player,event,result){
    if(!event || !decided(result))return;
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
      // Single matches pay twice the fee. Knockout prizes are per round.
      const early=event.field?.length>1;
      const prize=event.field ? (draft?(early?3500:7000):(early?3000:5500)) : 2*fees[event.mode];
      dp=win?prize:0;
      exp=draft?KameGame.duelExp(result,150,50):KameGame.duelExp(result);
      tokens=win?1:0;
      if(win && event.field?.length>1){
        // Replace the round object so a stale result cannot pay twice.
        f.duelLimited=ArenaDraft.advance(event);
        ArenaDraft.collect(f.duelLimited,r);
      }else{
        if(win && event.field)f.duelArenaTitles=(f.duelArenaTitles||0)+1;
        delete f.duelLimited;
      }
    }else return;
    dp=Math.min(dp,Player.MAX_REALM_BALANCE-r.dp);
    tokens=Math.min(tokens,Number.MAX_SAFE_INTEGER-(r.packTokens||0));
    r.dp+=dp;
    r.packTokens=(r.packTokens||0)+tokens;
    return {...KameGame.addExp(r,exp),dp,tokens};
  }
  return {roster,record,opponent,enter,advance,shuffled,fees,register,settle,decided};
})();

// Event printings stay with individual pulls. The permanent Trunk counts card IDs.
window.ArenaDraft=(()=>{
  "use strict";
  // Keep historical printings separate. Shop sets use the same card IDs,
  // rarities and slot odds as Kame Game, without consulting either Trunk.
  const shopCodes=Object.fromEntries(KameGame.PACK_SETS.map(key=>["KG-"+YUGIOH_SETS[key].label,key]));
  const shopSets={};
  for(const [code,key] of Object.entries(shopCodes)){
    const base={};
    for(const tier of ["common","rare","super","ultra","secret"]){
      for(const name of YUGIOH_SETS[key][tier]){
        const id=DuelMonsters.numberOf(name);
        base[id]=KameGame.rarityOf(id);
      }
    }
    shopSets[code]={base,name:YUGIOH_SETS[key].name,key};
  }
  const sets={...ARENA_PACKS,...shopSets};
  const available=(r,code)=>Object.hasOwn(ARENA_PACKS,code)||
    (Object.hasOwn(shopSets,code)&&KameGame.packsSold(r).includes(shopSets[code].key));
  const options=(r,shop)=>Object.keys(shop?shopSets:ARENA_PACKS).filter(c=>available(r,c))
    .map(code=>({code,name:sets[code].name}));
  const packsPerPlayer=7;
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
    const set=sets[code];
    if(set.key){
      const pack=DuelClub.pullPack(YUGIOH_SETS[set.key],rng).map(DuelMonsters.numberOf);
      return {pack,ultimate:null};
    }
    const key=premium(set,rng()), list=set[key];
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
    const base=sets[state.code].base[no];
    if(slot==="pack")return state.ultimate===no?"ult":base;
    if(Number.isInteger(slot))return state.finishes?.[0][slot]||base;
    // The editor groups identical IDs. Show both finishes if the pool has both.
    const types=new Set();
    state.pools[0].forEach((id,i)=>{if(id===no)types.add(state.finishes?.[0][i]||base);});
    return types.size>1?"mixed":types.values().next().value||base;
  }
  function rarity(state,no,slot){
    const key=printing(state,no,slot);
    return key==="mixed"?labels[sets[state.code].base[no]]+" / Ultimate Rare":labels[key];
  }
  function rarityRank(state,no,slot){
    const key=printing(state,no,slot);
    return -rank(key==="mixed"?"ult":key);
  }
  function add(state,p,no){
    if(!state.finishes)state.finishes=state.pools.map(pool=>pool.map(n=>sets[state.code].base[n]));
    state.finishes[p].push(printing(state,no,"pack"));
    state.pools[p].push(no);
  }
  function value(n,code){
    const c=card(n);
    if(fusion(n))return -1;
    if(starter(n))return Math.max(c[6],c[7]*.78)+300;
    if(c[2]==="spell"||c[2]==="trap")return 1250+Math.max(0,rank(sets[code].base[n])-2)*120;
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
    return monsters.concat(rest.slice(0,size-monsters.length),sorted.filter(fusion).slice(0,20));
  }
  const ready=state=>state.pools.every(pool=>legal(pool).filter(n=>!fusion(n)).length>=40);
  const choices=(state,p=0)=>{
    const counts={};
    for(const n of state.pools[p])counts[n]=(counts[n]||0)+1;
    return state.pack.filter(n=>!(counts[n]>=3));
  };
  function finish(state){
    state.size=40;
    state.deck=state.previous||{main:[],side:[],name:state.mode};
    delete state.previous;
    state.foe=build(state.pools[1],state.code);
  }
  function sealed(state,count,rng){
    state.reveal=state.pools[0].length;
    do{
      for(const p of [0,1]){
        const {pack,ultimate}=openPack(state.code,rng);
        state.ultimate=ultimate;
        for(const no of pack)add(state,p,no);
      }
    }while(--count>0 || !ready(state));
    state.ultimate=null;
    finish(state);
  }
  function take(state,p,no){
    add(state,p,no);
    state.pack.splice(state.pack.indexOf(no),1);
    if(p===1)state.last=no;
  }
  // Pass a blocked pick to the other seat. Discard only cards neither can take.
  function draft(state,p,rng,simulate=false){
    while(true){
      if(!state.pack.length){
        if(state.round>=state.target && ready(state))return finish(state);
        state.round++;
        Object.assign(state,openPack(state.code,rng));
        p=(state.round-1)%2;
      }
      let options=choices(state,p);
      if(!options.length){
        p=1-p;
        options=choices(state,p);
        if(!options.length){state.pack=[];continue;}
      }
      if(p===0 && !simulate)return;
      const ai=state.pools[p],need=ai.filter(starter).length<Math.ceil(ai.length*.42);
      const score=n=>value(n,state.code)+(need&&starter(n)?600:0);
      take(state,p,options.reduce((best,n)=>score(n)>score(best)?n:best));
      p=1-p;
    }
  }
  function pick(state,no,rng=Math.random){
    if(state.deck || !choices(state).includes(no))throw Error("Illegal draft pick");
    state.last=null;
    take(state,0,no);
    draft(state,1,rng);
  }
  function resume(state,rng=Math.random){
    // Migrate paused drafts and the original short-deck fallback.
    state.target??=12;
    if(state.deck && ready(state))return;
    if(state.mode==="Sealed")return sealed(state,1,rng);
    delete state.deck;
    draft(state,0,rng);
  }
  function deal(mode,code,pools,rng,extra=false,simulate=false){
    const finishes=pools.map(pool=>pool.map(n=>sets[code].base[n]));
    const state={mode,code,pools,finishes,pack:[],round:0,target:extra?3:2*packsPerPlayer};
    if(mode==="Sealed")sealed(state,extra?3:packsPerPlayer,rng);
    else draft(state,0,rng,simulate);
    return state;
  }
  // Other tables use the same pack rules. Carry the winning seat's pool forward.
  function otherTables(state,rng){
    const {field,mode,code}=state;
    for(let i=1;i<field.length;i+=2){
      const pair=field.slice(i,i+2);
      const table=deal(mode,code,pair.map(n=>n.pool),rng,!!pair[0].pool.length,true);
      for(const [j,seat] of pair.entries())seat.pool=table.pools[j];
    }
  }
  function start(mode,code,rng=Math.random,tournament=false){
    const state=deal(mode,code,[[],[]],rng);
    if(tournament){
      const field=DuelArena.shuffled(Array.from({length:8},(_,i)=>({name:"Duelist "+(i+1),pool:[]})),rng);
      // Two anonymous entrants play off for the last spot in the quarterfinals.
      state.prelim=[field[6].name,field.pop().name];
      state.field=field;
      otherTables(state,rng);
    }
    return state;
  }
  function advance(state,rng=Math.random){
    const field=[];
    for(let i=1;i<state.field.length;i+=2)field.push(state.field[i+(rng()<.5?0:1)]);
    const next=deal(state.mode,state.code,[state.pools[0].slice(),field[0].pool.slice()],rng,true);
    next.field=field;
    next.credited=state.credited;
    next.pickView=state.pickView;
    next.finishes[0].splice(0,state.pools[0].length,...state.finishes[0]);
    if(next.deck)next.deck=state.deck;
    else next.previous=state.deck;
    otherTables(next,rng);
    return next;
  }
  // The event pool stays separate for deck construction. Only the player's
  // pool earns permanent copies. Old paused events have no credited count.
  function collect(state,realms){
    const pool=state.pools[0], from=state.credited??0;
    if(from>=pool.length)return;
    DuelClub.gain(realms,pool.slice(from));
    state.credited=pool.length;
  }
  return {packsPerPlayer,options,available,start,advance,resume,choices,pick,build,starter,collect,openPack,rarity,rarityRank};
})();
