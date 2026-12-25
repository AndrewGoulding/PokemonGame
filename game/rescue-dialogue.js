// Item 6 provides the contexts and voice categories. These lines are original.
window.RescueDialogue=(()=>{
  "use strict";
  const F=RescueFriends;
  // Species assignments are provisional. Prefer explicit story roles.
  function voice(s,key){
    const n=F.speciesName(key);
    if(key===RescueQuiz.hero(s))return "starter_hero";
    if(key===s.partner)return "partner";
    if(F.legendary.has(n)||F.profile(n)?.dialogue==="legendary_unique"||RescueRules.bosses[n])return "legendary_story_boss";
    const types=RescueBattle.profiles[n]?.types||[];
    if(types.includes("Psychic")||types.includes("Steel"))return "calm_or_wise_species";
    if(F.size(n)>1||types.some(t=>["Fighting","Dragon","Dark"].includes(t)))return "tough_or_fierce_species";
    if(RescueBattle.profiles[n]?.hp<=15)return "cute_small_species";
    return "generic_recruit";
  }
  // Each voice has a greeting, joining, standby, leadership, farewell, check
  // and four Gummi responses (favorite, liked, neutral, disliked).
  const lines={
    starter_hero:["Time to check the team.","I'll take this one.","I'll stay close to home.","I'll lead the way.","This is my home.","My bag is packed.",
      "My favorite!","I could eat another.","That hit the spot.","A bit bitter for me."],
    partner:["Ready for another trip?","Save me a spot beside you!","I'll look after the base.","Count on me to get us home.","We started this together.","I've got your back.",
      "You remembered my favorite!","Let's share the next one!","Thanks for the snack.","You can have the next one."],
    legendary_story_boss:["What brings you here?","I will lend you my strength.","I shall return to my watch.","I will choose our path.","Our paths may cross again.","My strength is yours.",
      "A rare delight.","A fine offering.","I accept your gift.","An unusual flavor."],
    cute_small_species:["You came to see me!","Can I come along?","I'll wait right here!","Follow my footprints!","I'll miss you!","All set, even my toes!",
      "My very favorite! Yum!","More, please!","Thanks for the treat!","Ooh, my tongue tingles!"],
    tough_or_fierce_species:["Got a job for me?","Put me up front!","I'll train here for a while.","Stay close. I'll clear the way.","Keep fighting out there.","Ready for a tough climb.",
      "Now that's a snack!","That'll keep me going.","Fuel for training.","Whew! That's sharp."],
    calm_or_wise_species:["I was hoping you'd stop by.","I can help with the route.","I'll study the map here.","Let's plan our first step.","Thank you for our journeys.","I've checked our supplies.",
      "Exactly the flavor I hoped for.","A lovely choice.","Thank you for thinking of me.","A little too strong for me."],
    generic_recruit:["Good to see you!","I'd like to come along.","I'll wait for you here.","I know a good route.","Take care out there.","Ready when you are.",
      "That's my favorite!","That was tasty!","Thanks for the Gummi.","I prefer a different flavor."]
  };
  function reaction(key,id){
    const type=RescueIQData.types[id-86];
    const scores=RescueBattle.profiles[F.speciesName(key)].types.map(t=>RescueIQ.affinity(type,t));
    const best=Math.max(...scores);
    return best===7?"favorite":best===4?"liked":best===3?"neutral":"disliked";
  }
  function line(s,key,trigger,id){
    const row=lines[voice(s,key)];
    switch(trigger){
      case "idle_greeting":return row[0];
      case "add_to_team_confirm":return row[1];
      case "remove_from_team":return row[2];
      case "make_leader":return row[3];
      case "say_farewell":return row[4];
      case "summary_screen_quip":return row[5];
      case "give_gummi":return row[6+["favorite","liked","neutral","disliked"].indexOf(reaction(key,id))];
      case "dungeon_hp_high":return "I'm doing well.";
      case "dungeon_hp_half":return "I'm getting tired.";
      case "dungeon_hp_low":return "I need help!";
      case "dungeon_level_up":return voice(s,key)==="legendary_story_boss"?"My strength grows.":"I leveled up!";
    }
  }
  return {voice,reaction,line};
})();
