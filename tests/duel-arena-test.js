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
      assert(pool.every(n=>ids.includes(n)&&pool.filter(m=>m===n).length<=3));
      const deck=p?state.foe:state.deck.main;
      assert.equal(DuelClub.mainCount(deck),40);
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
const table=D.create({decks:[ARENA_PACKS.MFC.ids,[]],controllers:[D.ai(),D.ai()]});
table.phase="main1";
assert(table.players[0].fusion.some(c=>D.effectOf(c.no)?.contact===true));
assert.doesNotThrow(()=>table.mainActions(0));
console.log("390 Draft and Sealed tables passed across all 13 sets.");
