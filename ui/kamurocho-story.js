// The cast and opening collection come from the archived prologue. Stage
// them in the walkable lot, with the trainer present as a witness.
window.KamurochoStory=(()=>{
  "use strict";
  const move=(who,...moves)=>Overworld.act([{who,moves}]);
  async function collect(player,say,multichoice){
    if(player.realms.debtCollected || player.location.map!=="Kamurocho")return;
    const {x,y}=Overworld.position();
    const {lot,cast}=KAMUROCHO;
    if(!KAMUROCHO.inLot(x,y))return;
    // An older save may already be anywhere inside the plot.
    const east=lot.r-72,mid=lot.y+2;
    const steps=(delta,negative,positive)=>Array(Math.abs(delta)).fill("walk_"+(delta<0?negative:positive));
    await move("player",...steps(east-1-x,"left","right"),...steps(mid+1-y,"up","down"),"face_up");
    Overworld.addObject("debtor",{x:east-2,y:mid,facing:"left"},cast.debtor.look);
    Overworld.addObject("kiryu",{x:east-5,y:mid,facing:"right"},cast.kiryu.look);
    try{
      Overworld.showAreaName("Kamurocho");
      await say("Kamurocho, December 1988.\nA man backs up against the rubble.");
      await move("kiryu","walk_right","walk_right");
      await say(["Man: Tell Toko Credit I'll pay\non Friday. I swear I will!",
        "Kiryu: It's Friday."]);
      await Overworld.act([
        {who:"kiryu",moves:["walk_fast_right"]},
        {who:"debtor",moves:["lock_facing_direction","walk_faster_right","unlock_facing_direction","emote_exclamation_mark"]}
      ]);
      await say("The man swings at Kiryu and misses.\nHis wallet lands at your feet.");
      const choice=await multichoice("What will you do?",18,0,["Pass it over","Ask how much"]);
      await move("debtor","face_down");
      if(choice===0){
        await say(["{PLAYER} hands Kiryu the wallet.",
          "Man: Please! My daughter's train\npass is in there."]);
      }else{
        await say(["{PLAYER}: How much do you owe him?",
          "Man: Three hundred thousand yen.\nIt's all in there. Just leave\nmy daughter's train pass."]);
      }
      await move("kiryu","face_down");
      await say(["Kiryu counts out ¥300,000. He puts\nthe pass back in the wallet.",
        "Kiryu: That's the debt paid.\nHere. Give this back to her."]);
      await move("kiryu","face_right");
      await move("debtor","face_left","delay_16","face_right");
      await say("Man: Thanks... both of you.");
      await move("debtor",...Array(4).fill("walk_fast_right"),...Array(8).fill("walk_fast_down"));
      Overworld.removeObject("debtor");
      await move("kiryu","walk_down","face_right");
      await move("player","face_left");
      await say(["Kiryu: Kazuma Kiryu. What's your\nname?",
        "My name's {PLAYER}. Are you sure\nhe's all right?",
        "Kiryu: He walked out on his own.\nYou saw him, too.",
        "Kiryu: I've got to take this money\nto Toko Credit. Walk with me,\n{PLAYER}.",
        "Kiryu joined your party!"]);
      player.realms.debtCollected=true;
    }finally{
      Overworld.removeObject("debtor");
      Overworld.removeObject("kiryu");
    }
    Overworld.follower.refresh();
    await move("player","walk_right");
  }
  function companion(player,map){
    return player.realms.debtCollected && WORLD_MAPS[map]?.realm==="kamurocho" ? KAMUROCHO.cast.kiryu.look : null;
  }
  function talk(say){
    return say("Kiryu: Let's stay together until I\nget this cash to Toko Credit.");
  }
  return {collect,companion,talk};
})();
