// Puzzle records supply the complete field at Main Phase 1.
// Every attempt owns its cards, zones and links, even on an immediate retry.
window.DuelPuzzles=(()=>{
  "use strict";
  // Retain source IDs for saved clears. Display numbers follow tier order.
  const tiers=["Beginner","Intermediate","Advanced"];
  const difficulty={wct06_18:"begin",wct06_16:"inter",wct06_29:"inter",wct06_22:"advance"};
  function groups(){
    return ["begin","inter","advance"].map(tier=>
      DUEL_PUZZLES.filter(row=>(row.tier??difficulty[row.id]??row.id.split("_")[0])===tier));
  }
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
      for(const [i,no,face,defense,owner=p] of state.zones){
        const card=DM.newCard(no,owner);
        if(no===0)card.token={name:"Sheep Token",atk:0,def:0,level:1,type:DM.typeNo("Beast"),attribute:DM.ATTR.EARTH};
        if(i<5&&!card.token)card.proper=true;
        pl.zones[i]=DM.newZone(card,{faceUp:!!face,defense:!!defense,placedTurn:0});
        if(i>=5&&face&&DM.effectOf(no)?.reusableTrap)pl.zones[i].data.on=true;
        if(card.token)pl.zones[i].data.noTributeSummon=true;
      }
    }
    // Initial links are already resolved. Do not pay costs, trigger
    // responses or count them as spell activations this turn.
    if(puzzle.continuous){
      const [p,i,q,j]=puzzle.continuous;
      const source=d.players[p].zones[i];
      DM.effectOf(source.card.no).bindTarget(d,source,d.players[q].zones[j]);
    }
    for(const [p,i,q,j] of puzzle.equips){
      const eq=d.players[p].zones[i],target=d.players[q].zones[j];
      const effect=DM.effectOf(eq.card.no);
      d.equip(eq,target,effect.equipStats);
      if(DM.card.name(eq.card.no)==="Snatch Steal"){
        target.data.stolenBy=eq;
        target.data.returnTo=target.card.owner;
      }
      if(effect.equipShield)target.data.shield=eq;
    }
    return d;
  }
  function reward(player,puzzle,result){
    const cleared=player.flags.duelPuzzles ||= {};
    if(result.winner!==0 || cleared[puzzle.id])return null;
    const rank=groups().findIndex(rows=>rows.some(row=>row.id===puzzle.id))+1;
    if(!rank)return null;
    const dp=1000*rank, progress=KameGame.addExp(player.realms,100*rank);
    player.realms.dp+=dp;
    cleared[puzzle.id]=true;
    return {...progress,dp};
  }
  return {tiers,groups,create,reward};
})();
