"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const file of ["data/duel-cards","data/duel-anime","data/duel-manga","data/duel-video-games",
  "data/duel-toei","data/duel-game-prints","game/duel-engine","game/duel-anime","game/duel-manga",
  "game/duel-video-games","game/duel","game/kame-game","data/duel-draft","game/duel-arena"])require("../"+file);
let seed=7;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const codes=Object.keys(ARENA_PACKS);
assert.equal(codes.length,13);
const names=new Set();
for(const code of codes){
  const ids=ARENA_PACKS[code].ids;
  for(const id of ids){
    assert(DuelMonsters.playable(id)&&KameGame.packOf(id),code+" "+id);
    names.add(id);
  }
  const set=ARENA_PACKS[code], special=["SOD","RDS"].includes(code);
  const totals={};
  for(let j=0;j<24;j++){
    let first=true;
    const {pack,ultimate}=ArenaDraft.openPack(code,()=>{if(first){first=false;return (j+.5)/24;}return rng();});
    assert.equal(pack.length,9);
    assert.equal(new Set(pack).size,9);
    for(const [i,n] of pack.entries()){
      const rarity=set.base[n];
      if(i!==4)assert(["c","sp","ssp"].includes(rarity));
      else{
        assert(["r","s","u","x"].includes(rarity));
        if(ultimate)assert(ultimate===n && set.ult.includes(n));
        const key=ultimate?"ult":rarity;
        totals[key]=(totals[key]||0)+1;
      }
    }
  }
  assert.deepEqual(totals,special?{ult:2,u:1,s:6,r:15}:{x:1,u:2,s:6,r:15});
  for(const mode of ["Draft","Sealed"])for(let i=0;i<15;i++){
    let state=ArenaDraft.start(mode,code,rng);
    const wallet={trunk:{[ids[0]]:4}}, expected={...wallet.trunk};
    ArenaDraft.collect(state,wallet);
    if(mode==="Draft"){
      for(let step=0;!state.deck;step++){
        const {pools,round}=state,pack=ArenaDraft.choices(state);
        assert(round>=1 && pack.length>0);
        assert.equal(pools[0].length,step);

        assert.equal(new Set(pack).size,pack.length);
        const no=pack[Math.floor(rng()*pack.length)];
        ArenaDraft.pick(state,no,rng);
        assert.equal(pools[0].at(-1),no);
        ArenaDraft.collect(state,wallet);
        expected[no]=(expected[no]||0)+1;
        if(step===24){
          state=JSON.parse(JSON.stringify(state));
          ArenaDraft.collect(state,wallet);
          assert.deepEqual(wallet.trunk,expected);
        }
      }
      assert(state.round>=14);
      assert.equal(state.pack.length,0);
    }
    if(mode==="Sealed")for(const no of state.pools[0])expected[no]=(expected[no]||0)+1;
    ArenaDraft.collect(state,wallet);
    assert.deepEqual(wallet.trunk,expected);
    // Loading a pre-update event credits only the human pool, once.
    const old={trunk:{}}, legacy={pools:state.pools};
    ArenaDraft.collect(legacy,old);
    ArenaDraft.collect(legacy,old);
    assert.equal(Object.values(old.trunk).reduce((a,b)=>a+b),state.pools[0].length);
    for(const [p,pool] of state.pools.entries()){
      if(mode==="Draft")assert(pool.every(n=>pool.filter(v=>n===v).length<=3));
      else assert(pool.length>=63 && pool.length===state.pools[0].length);
      assert(pool.every(n=>ids.includes(n)));
      assert.equal(state.finishes[p].length,pool.length);
      for(const [i,n] of pool.entries()){
        const key=state.finishes[p][i];
        assert(set[key].includes(n));
      }
      if(!p)assert.deepEqual(state.deck,{name:mode,main:[],side:[]});
      const deck=p?state.foe:ArenaDraft.build(pool,code);
      assert.equal(DuelClub.mainCount(deck),state.size);
      assert.equal(state.size,40);
      assert(deck.every(n=>deck.filter(m=>m===n).length<=3));
      const copies=pool.slice();
      for(const n of deck){
        assert(copies.includes(n));
        copies.splice(copies.indexOf(n),1);
      }
    }
  }
}
assert.equal(names.size,1351);
const D=DuelMonsters;
assert.equal(ARENA_PACKS.LOB.base[D.numberOf("Blue-Eyes White Dragon")],"u");
assert.equal(ARENA_PACKS.PSV.base[D.numberOf("Jinzo")],"x");
assert.equal(ARENA_PACKS.LOB.base[D.numberOf("Raigeki")],"s");
const mixed=ArenaDraft.start("Draft","SOD",()=>0);
const foil=mixed.pack[4];
assert.equal(ArenaDraft.rarity(mixed,foil,"pack"),"Ultimate Rare");
ArenaDraft.pick(mixed,foil,rng);
assert.equal(ArenaDraft.rarity(JSON.parse(JSON.stringify(mixed)),foil,0),"Ultimate Rare");
let rolls=0;
const repeat=ArenaDraft.start("Sealed","RDS",()=>++rolls<=120?0:rng());
assert(repeat.pools[0].filter(n=>n===repeat.pools[0][4]).length>=6);
assert.equal(ArenaDraft.rarity(repeat,repeat.pools[0][4],4),"Ultimate Rare");
assert(repeat.pools[0].length>63);
assert.equal(repeat.pools[0].length,repeat.pools[1].length);
assert.deepEqual(repeat.deck.main,[]);
assert.equal(DuelClub.mainCount(ArenaDraft.build(repeat.pools[0],repeat.code)),40);
assert.equal(DuelClub.mainCount(repeat.foe),40);
const blocked=ArenaDraft.start("Draft","LOB",rng);
const [a,b]=blocked.pack;
blocked.round=14;
blocked.pack=[a,b];
blocked.pools=[[a,a,a],[a,a,a,b,b,b]];
delete blocked.finishes;
assert.throws(()=>ArenaDraft.pick(blocked,a,rng),/Illegal/);
ArenaDraft.pick(blocked,b,rng);
assert.equal(blocked.round,15);
while(!blocked.deck)ArenaDraft.pick(blocked,ArenaDraft.choices(blocked)[0],rng);
assert.deepEqual(blocked.deck.main,[]);
assert.equal(DuelClub.mainCount(ArenaDraft.build(blocked.pools[0],blocked.code)),40);
assert.equal(DuelClub.mainCount(blocked.foe),40);
const table=D.create({decks:[ARENA_PACKS.MFC.ids,[]],controllers:[D.ai(),D.ai()]});
table.phase="main1";
assert(table.players[0].fusion.some(c=>D.effectOf(c.no)?.contact===true));
assert.doesNotThrow(()=>table.mainActions(0));
console.log("390 Draft and Sealed tables passed across all 13 sets.");

// Kame Game limited events unlock alongside shop sets. No personal
// duplicate protection or collection cards can influence the pack.
const shop=ArenaDraft.options({exp:999999},true);
assert.equal(shop.length,9);
assert.deepEqual(ArenaDraft.options({},true),shop.slice(0,1));
assert.equal(ArenaDraft.options({},false).length,13);
const locked={realms:{dp:10000},flags:{}};
assert(!DuelArena.register(locked,"Draft",shop[1].code));
assert.equal(locked.realms.dp,10000);
assert(!locked.flags.duelLimited);
for(const [i,{code,name}] of shop.entries()){
  const key=KameGame.PACK_SETS[i],set=YUGIOH_SETS[key];
  assert.equal(name,set.name);
  const xp=(set.level-1)*(50+5*(set.level-2));
  assert.equal(ArenaDraft.available({exp:xp},code),true);
  if(xp)assert.equal(ArenaDraft.available({exp:xp-1},code),false);
  for(let j=0;j<72;j++){
    let n=0;
    const {pack}=ArenaDraft.openPack(code,()=>++n===9?(j+.5)/72:rng());
    assert.equal(pack.length,9);
    assert(pack.every(id=>KameGame.packOf(id)===key));
    assert(pack.slice(0,8).every(id=>KameGame.rarityOf(id)==="c"));
    assert.equal(KameGame.rarityOf(pack[8]),j===0?"x":j<6?"u":j<18?"s":"r");
  }
  for(const mode of ["Sealed","Draft"])for(let trial=0;trial<15;trial++){
    const state=ArenaDraft.start(mode,code,rng);
    while(!state.deck){
      const options=ArenaDraft.choices(state);
      ArenaDraft.pick(state,options[Math.floor(rng()*options.length)],rng);
    }
    assert.deepEqual(state.deck.main,[]);
    for(const [seat,pool] of state.pools.entries()){
      assert(pool.every(id=>KameGame.packOf(id)===key));
      assert.deepEqual(state.finishes[seat],pool.map(KameGame.rarityOf));
      const deck=seat?state.foe:ArenaDraft.build(pool,code);
      assert.equal(DuelClub.mainCount(deck),40);
      assert(deck.every(n=>deck.filter(m=>m===n).length<=3));
    }
  }
}
console.log("270 Kame Game Draft and Sealed tables, shop unlocks and rarity odds passed.");
