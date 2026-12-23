// Stage the opening on the street so the player can watch from the edge of the lot.
window.KamurochoStory=(()=>{
  "use strict";
  const move=(who,...moves)=>Overworld.act([{who,moves}]);
  const steps=(n,dir)=>Array(n).fill("walk_"+dir);
  const pager="Kiryu: (This is where Nishiki said he’d meet me. Guess I beat him here. 724106, huh? That’s code for “Whatcha up to?” …I’m waiting for your slow ass to show up. May as well have a look around and see if I can find him.)";
  const objective="Meet Nishiki";
  async function collect(player,say){
    if(player.realms.debtCollected || player.location.map!=="Kamurocho")return;
    const {x,y}=Overworld.position();
    if(!KAMUROCHO.inLot(x,y))return;
    const {cast}=KAMUROCHO;
    const actors=new Set();
    function add(id,x,y,facing,look){
      actors.add(id);
      Overworld.addObject(id,{x,y,facing},look);
    }
    function remove(id){
      Overworld.removeObject(id);
      actors.delete(id);
    }
    const local=sprite=>({sprite,width:16,height:32,frames:9});
    Overworld.follower.hide(true);
    try{
      // Saves from before the trigger was added can start anywhere in the lot.
      await move("player",...steps(Math.abs(50-x),x>50?"left":"right"),
        ...steps(Math.abs(54-y),y>54?"up":"down"),"face_up");
      add("debtor",49,53,"left",{...cast.debtor.look,prone:true});
      add("kiryu",47,53,"right",cast.kiryu.look);
      Overworld.showAreaName("Kamurocho");
      await move("kiryu","walk_right");
      await say(["Businessman: Stop… P-Please… No more… I’m sorry… Sorry!",
        "Yakuza: When you pick a fight in this town, you’d better pick carefully. Especially when you’re carrying a wad of cash."]);
      await move("kiryu","walk_in_place_right","delay_24");
      await say("He takes the money out of the guy’s wallet.");
      await move("kiryu","walk_up",...steps(3,"right"));
      await say(["“Kamurocho 21st Century Redevelopment Plan Begins”","December 9, 1988\nKamurocho, Tokyo"]);

      add("yoshio",52,52,"down",local("cooltrainer_m"));
      add("emi",53,54,"up",local("beauty"));
      add("friend",54,54,"left",local("man"));
      await move("player","face_right");
      await say(["Drunk Student: Emi-chan, you can’t bail yet! Besides, you could wave cash around forever and not find a taxi at this hour!",
        "Emi: Oh, hush you! If you really cared, you’d pay my cab fare!",
        "Drunk Student: Aw, why don’t I book us a suite at the Plaza instead? You and me can get it on till the break of dawn! Eh? Eh?"]);
      await Overworld.act([
        {who:"yoshio",moves:["walk_faster_down","face_up","emote_exclamation_mark"]},
        {who:"kiryu",moves:["walk_fast_right","walk_right"]}
      ]);
      await say("Drunk Student: What the hell!? That friggin’ hurt, man!");
      await move("kiryu","walk_right");
      await move("friend","face_up");
      await say("Student’s Friend: Yo, get your ass back here!");
      await move("friend","emote_double_excl_mark");
      await say(["Drunk Student: Hey, asshole. You gonna just walk away after plowing into me like that? I believe you owe me an apology! Get down on your knees, punk!",
        "Student’s Friend: Yoshio, don’t. Not this guy!","Yoshio: Huh?"]);
      await move("kiryu","face_left","delay_24");
      await say("Student’s Friend: (bowing) Sorry to bother you, sir.");

      // Follow at a distance to the open east-west lane beside the lot.
      await Overworld.act([
        {who:"kiryu",moves:["walk_right","walk_down","face_down"]},
        {who:"player",moves:["walk_down",...steps(4,"right"),"walk_down","face_up"]}
      ]);
      await Overworld.fadeToBlack();
      remove("friend");
      remove("emi");
      remove("yoshio");
      await Overworld.fadeFromBlack();
      await say("10:43 PM");
      add("limo",62,56,"left",{sprite:"kmr_limo",width:32,height:32,frames:9,inanimate:true});
      await move("limo",...steps(6,"fast_left"));
      add("president",56,55,"left",{...cast.president.look,profileRight:true});
      await move("kiryu","walk_down","walk_down","face_right");
      await say("Loan Shark: Hey. How’d it go, huh?");
      await move("kiryu","walk_in_place_right");
      await say(["Kiryu: It’s done. Pardon the loose change. I didn’t bring an envelope.",
        "Loan Shark: Don’t sweat it. Cash is cash. Spends just fine without an envelope. You Dojima boys work fast. Sure makes my life easier. Anyway. Here’s your cut. Ten percent, as promised.",
        "Kiryu: Thanks."]);
      await move("president","walk_in_place_left");
      await say(["Loan Shark: Also, here’s a little bonus from me. Consider it a gift to commemorate our first job together.",
        "Kiryu: That isn’t necessary…",
        "Loan Shark: Most heavies take half these days. I’ve got you working cut-rate. Getting real yakuza at this price? You’re the one doing me a favor here, trust me.",
        "Kiryu: Still…",
        "Loan Shark: Look around you. Other kids your age are waving 10G bills at cabs. A proper yakuza’s got to keep up appearances. Consider it a gift to commemorate our first job together. Here. Take it.",
        "Kiryu: …Thank you.",
        "Loan Shark: Just don’t make my mistake and lend it to an idiot. 300 grand’s a drop in the bucket, sure… But if I don’t collect, it sends the wrong message. Right?",
        "Kiryu: I guess so.",
        "Loan Shark: Lend money in this town long enough, you learn a thing or two. The world these days… Hardly anyone knows what money’s worth anymore. You may not have book smarts, kid… But knowing the street’ll get you further in life than a fancy degree. Am I right?",
        "Kiryu: I really couldn’t say. Will that be all then?"]);
      await move("president","delay_24");
      await say(["Loan Shark: Hey. Why don’t you come work for me, son? A man with your skills could really rake in the cash. And a lot easier than on a yakuza payroll. Every meal a feast, every night an orgy… And that’s just the beginning. Money makes the world go ‘round. It can even buy happiness, if you spend it wisely. It takes a long time to make it as a yakuza. But money’s a good shortcut. Come work for me, and you’ll get places quicker.",
        "Kiryu: Three years ago, I might have taken you up on that offer. But once you’re yakuza… There’s no turning back.",
        "Loan Shark: That’s your answer, then?",
        "Kiryu: I wonder if being a yakuza can lead to a fulfilling life too…",
        "Loan Shark: Heh, beats me. I’ve never been a yakuza. I couldn’t tell you. Well, call me if you change your mind. See ya around."]);
      await move("president","face_down","delay_16");
      remove("president");
      await move("limo",...steps(7,"faster_right"));
      remove("limo");
      await say("Kiryu: What an asshole… Waste of my time.");
      await move("kiryu","walk_up","emote_exclamation_mark");
      await say(pager);
      player.realms.debtCollected=true;
    }finally{
      for(const id of actors)remove(id);
      Overworld.follower.refresh();
      Overworld.follower.hide(false);
    }
    await move("player","walk_right");
  }
  function companion(player,map){
    return player.realms.debtCollected && WORLD_MAPS[map]?.realm==="kamurocho" ? KAMUROCHO.cast.kiryu.look : null;
  }
  function talk(say){
    return say(objective);
  }
  return {collect,companion,talk};
})();
