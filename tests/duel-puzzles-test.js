"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const file of ["cards","anime","manga","video-games","toei","game-prints","puzzles"])require("../data/duel-"+file);
for(const file of ["engine","anime","manga","video-games","puzzles"])require("../game/duel-"+file);
const DM=DuelMonsters;
const solutions={
  1:["battle phase","ryu",0,"beautiful",1,"ill",0,"mys"],
  2:["summon la","battle phase",0,0],
  3:["activate mooy",0,"activate mooy",0,"activate ook","activate trem"],
  4:["summon the bistro","battle phase","bistro"],
  5:["summon panther","activate rai","battle phase","kur","pan",0],
  6:["battle phase",0,0,"ring",0],
  12:["activate poly",0,0,"battle phase",0,"de-fusion",0,0,0,0,0,0],
  17:["use",0,"activate book",0,"flip","use",0,"summon tsu",1,"flip","use",0,"battle phase",0],
  18:["use",0,"activate book",0,"flip","use",0,"summon tsu",1,"flip","use",0,"battle phase","rel"],
  24:["activate mega",0,"activate mega",1,"battle phase",2,0,1,0,0,0],
  25:["activate mega",0,"activate mega",1,"activate mega",2,"battle phase",0,0,1,0,0,1]
};
function attempt(row,steps){
  let count=0;
  const ctrl={choose(d,r){
    assert(++count<100,row.id);
    if(r.type==="respond")return r.options.length-1;
    const labels=r.options.map(o=>o.label??(o.zone?d.name(o.zone.card):o.card?d.name(o.card):"?"));
    const next=steps?steps.shift():r.type==="main"?"end turn":0;
    const i=typeof next==="number"?next:labels.findIndex(x=>x.toLowerCase().includes(next));
    assert(i>=0&&i<labels.length,row.id+" "+next+" in "+labels.join("|"));
    return r.max>1?[i]:i;
  }};
  return DuelPuzzles.create(row,{controllers:[ctrl,DM.ai()]});
}
(async()=>{
  const snapshot=JSON.stringify(DUEL_PUZZLES),cards=[];
  assert.equal(DUEL_PUZZLES.length,36);
  for(const [i,row] of DUEL_PUZZLES.entries()){
    assert.equal(row.id,["begin","inter","advance"][Math.floor(i/12)]+"_"+String(i%12+1).padStart(2,"0"));
    const d=attempt(row);
    assert.equal(d.turnPlayer,0);
    assert.equal(d.phase,"main1");
    for(const [p,src] of row.players.entries()){
      const pl=d.players[p];
      assert.equal(pl.lp,src.lp);
      for(const k of ["hand","deck","fusion","grave","banished"]){
        assert.deepEqual(pl[k].map(c=>c.no),src[k]);
        cards.push(...src[k]);
      }
      assert.equal(pl.zones.filter(Boolean).length,src.zones.length);
      for(const [slot,no,up,def] of src.zones){
        const z=pl.zones[slot];
        assert.deepEqual([z.card.no,+z.faceUp,+z.defense],[no,up,def]);
        cards.push(no);
      }
    }
    for(const [p,a,q,b] of row.equips){
      const eq=d.players[p].zones[a],target=d.players[q].zones[b];
      assert.equal(eq.equippedTo,target);
      assert(target.links.some(l=>l.from===eq&&l.stats));
    }
    if(row.id==="begin_06"){
      const ring=()=>d.mainActions(0).some(o=>o.label==="Activate Ring of Destruction");
      assert(ring());
      d.opts.puzzle=false;
      assert(!ring());
      d.opts.puzzle=true;
    }
    const end=await d.run();
    // Toll makes the attack optional. Ectoplasmer can tribute Berserk
    // Gorilla for exactly 1000 damage before the turn limit is checked.
    if(row.id==="advance_09")assert.deepEqual(end,{winner:0,reason:"lp"});
    else assert.equal(end.reason,"turn-limit",row.id);
    if(solutions[i+1]){
      const fresh=attempt(row,solutions[i+1].slice());
      assert.notEqual(fresh.players[0].deck[0],d.players[0].deck[0]);
      assert.equal((await fresh.run()).winner,0,row.id);
    }
  }
  assert.equal(cards.length,2945);
  assert.equal(new Set(cards).size,451);
  assert.equal(JSON.stringify(DUEL_PUZZLES),snapshot);
  console.log("36 puzzle setups and turn limits checked, 12 puzzles cleared.");
})();
