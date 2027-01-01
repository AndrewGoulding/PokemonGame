// Kamurocho side activities. Buy-ins and payouts use only the local wallet.
window.KamurochoLeisure=(()=>{
  "use strict";
  const catalog={
    circuit:["Pocket Circuit",300,"Drive clockwise for three laps. Hold Up for gas, steer with Left and Right."],
    pool:["Nine-ball",500,"Hit the lowest ball first. Sink the nine to win."],
    darts:["Darts 301",200,"Stop both sights. Reach exactly zero in 15 darts."],
    road:["Coast Highway",100,"Steer past traffic and reach the checkpoint."],
    moto:["Midnight Pass",100,"Lean through bends. Pass the riders before time runs out."],
    flight:["Sky Patrol",100,"Fly through the gates and shoot the incoming drones."],
    wings:["Star Orchard",100,"Destroy every nest. Collect crystals to upgrade your ship."],
    ring:["JCC tournament",1000,"Back a fighter and win three bouts."],
    arena:["Coliseum",500,"Survive three Ultimax matches. Damage carries over."],
    search:["Equipment search",1000,"Hire a scout and choose a route for gear."],
    office:["Real estate",1000,"Buy properties and manage five collection days."],
    club:["Cabaret manager",1000,"Seat guests and match their interests to staff."],
    phone:["Telephone club",500,"Read the caller and pick the right replies."],
    chess:["Chess",0,"Play a rated match against a nearby opponent."],
    shogi:["Shogi",200,"Checkmate the king. Captured pieces can be dropped."],
    river:["River fishing",200,"Hold A to reel. Keep the fish inside the green bar."],
    sea:["Sea fishing",400,"A tougher catch. Hold A to reel, release to sink."],
    poker:["Hold'em",2000,"200 chips. Each chip pays back ¥10."],
    blackjack:["Blackjack",2000,"200 table coins. Each pays back ¥10."],
    roulette:["Roulette",500,"Single zero. Bet on a color, group or number."],
    baccarat:["Baccarat",500,"Back Player, Banker or a tie. Closest to nine wins."],
    chohan:["Cho-han",500,"Predict the parity of two dice."],
    ceelo:["Cee-lo",500,"Beat the banker. A pair scores the other die."],
    koi:["Koi-koi",500,"Match months. Collect sets and bank or keep going."],
    kabu:["Oicho-kabu",500,"Choose a hand and get closer to nine than the dealer."]
  };
  const chessStart=400;
  function restore(raw){
    const best={};
    for(const id of Object.keys(catalog)){
      const n=raw?.best?.[id];
      if(Number.isSafeInteger(n)&&n>=0)best[id]=n;
    }
    const chessSolved={};
    for(const row of Object.values(window.CHESS_PUZZLES||{}).flat()){
      if(raw?.chessSolved?.[row.id]===true)chessSolved[row.id]=true;
    }
    const high=n=>Number.isSafeInteger(n)&&n>0?n:0;
    // Pre-split saves have one Glicko record. Seed each format with a
    // separate copy, retaining the old migration for unused 1000 starts.
    const legacy={elo:raw?.chessElo,rd:raw?.chessRD,ratedAt:raw?.chessRatedAt};
    if(legacy.elo===1000&&!legacy.ratedAt&&(legacy.rd==null||legacy.rd===250))legacy.elo=chessStart;
    const chessRatings={};
    for(const key of ["untimed","rapid","bullet","blitz","chess960"]){
      const saved=raw?.chessRatings?.[key]??legacy;
      const elo=Number.isSafeInteger(saved.elo)&&saved.elo>=100?saved.elo:chessStart;
      const rd=Number.isFinite(saved.rd)&&saved.rd>=55&&saved.rd<=350?saved.rd:(elo===chessStart?250:80);
      chessRatings[key]={elo,rd,ratedAt:high(saved.ratedAt)};
    }
    return {best,chessSolved,rushBest:high(raw?.rushBest),survivalBest:high(raw?.survivalBest),chessRatings};
  }
  function enter(r,id){
    if(!Object.hasOwn(catalog,id)||!Number.isSafeInteger(r.yen)||r.yen<catalog[id][1])return false;
    r.yen-=catalog[id][1];return true;
  }
  function settle(r,id,score,payout=0){
    const record=r.leisure??=restore();
    if(Number.isSafeInteger(score)&&score>0)record.best[id]=Math.max(record.best[id]||0,score);
    const paid=Number.isSafeInteger(payout)&&payout>0?Math.min(Realms.MAX_YEN-r.yen,payout):0;
    r.yen+=paid;return paid;
  }
  return {chessStart,catalog,restore,enter,settle};
})();
