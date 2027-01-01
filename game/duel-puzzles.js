// Puzzle records supply the complete field at Main Phase 1.
// Every attempt owns its cards, zones and links, even on an immediate retry.
window.DuelPuzzles=(()=>{
  "use strict";
  const tiers=["Beginner","Intermediate","Advanced","Ultimate Masters"];
  function create(puzzle,opts){
    const DM=DuelMonsters;
    const d=DM.create({...opts,first:0,decks:[[],[]],puzzle:true});
    d.turn=2;
    d.phase="main1";
    for(const [p,state] of puzzle.players.entries()){
      const pl=d.players[p];
      pl.lp=state.lp;
      for(const key of ["hand","deck","grave","banished","fusion"])
        pl[key]=state[key].map(no=>DM.newCard(no,p));
      for(const [i,no,face,defense] of state.zones){
        const card=DM.newCard(no,p);
        if(no===0)card.token={name:"Sheep Token",atk:0,def:0,level:1,type:DM.typeNo("Beast"),attribute:DM.ATTR.EARTH};
        if(i<5&&!card.token)card.proper=true;
        pl.zones[i]=DM.newZone(card,{faceUp:!!face,defense:!!defense,placedTurn:0});
        if(card.token)pl.zones[i].data.cannotTribute=true;
      }
    }
    // Initial links are already resolved. Do not pay costs, trigger
    // responses or count them as spell activations this turn.
    for(const [p,i,q,j] of puzzle.equips){
      const eq=d.players[p].zones[i],target=d.players[q].zones[j];
      d.equip(eq,target,DM.effectOf(eq.card.no).equipStats);
    }
    return d;
  }
  return {tiers,create};
})();
