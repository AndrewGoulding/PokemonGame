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
      for(let step=0;step<54;step++){
        const {pack,pools,round}=state;
        assert.equal(round,1+Math.floor(step*2/9));
        assert.equal(pack.length,9-step*2%9);
        assert.equal(pools[0].length,step);
        assert.equal(pools[1].length,step);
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
      assert.equal(state.round,12);
      assert.equal(state.pack.length,0);
    }
    if(mode==="Sealed")for(const no of state.pools[0])expected[no]=(expected[no]||0)+1;
    ArenaDraft.collect(state,wallet);
    assert.deepEqual(wallet.trunk,expected);
    // Loading a pre-update event credits only the human pool, once.
    const old={trunk:{}}, legacy={pools:state.pools};
    ArenaDraft.collect(legacy,old);
    ArenaDraft.collect(legacy,old);
    assert.equal(Object.values(old.trunk).reduce((a,b)=>a+b),54);
    for(const [p,pool] of state.pools.entries()){
      assert.equal(pool.length,54);
      assert(pool.every(n=>ids.includes(n)));
      assert.equal(state.finishes[p].length,54);
      for(const [i,n] of pool.entries()){
        const key=state.finishes[p][i];
        assert(set[key].includes(n));
      }
      const deck=p?state.foe:state.deck.main;
      assert.equal(DuelClub.mainCount(deck),state.size);
      assert(state.size<=40);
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
const repeat=ArenaDraft.start("Sealed","RDS",()=>0);
assert.equal(repeat.pools[0].filter(n=>n===repeat.pools[0][4]).length,6);
assert.equal(ArenaDraft.rarity(repeat,repeat.pools[0][4],4),"Ultimate Rare");
assert(repeat.size<40);
const table=D.create({decks:[ARENA_PACKS.MFC.ids,[]],controllers:[D.ai(),D.ai()]});
table.phase="main1";
assert(table.players[0].fusion.some(c=>D.effectOf(c.no)?.contact===true));
assert.doesNotThrow(()=>table.mainActions(0));
console.log("390 Draft and Sealed tables passed across all 13 sets.");
