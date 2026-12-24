// Story state belongs to the rescue team, independent of the trainer's party and clock.
window.RescueStory=(()=>{
  "use strict";
  const route=[0,1,2,3,4,5,7,8,9,11,13,42,15,17];
  const shop=Object.fromEntries(RescueFriends.areas.filter(a=>["S","P"].includes(a.method)).map(a=>[a.name,a.price]));
  const rewards=["Sky Blue Plains","Boulder Cave","Dragon Cave","Mt. Moonview"];
  const birds={5:"Zapdos",9:"Moltres",11:"Articuno"};
  const done=(s,id)=>s.cleared.includes(id);
  const has=(s,key)=>s.story.includes(key);
  function give(s,key){
    if(!has(s,key))s.story.push(key);
  }
  function load(s,raw){
    s.story=Array.isArray(raw?.story)?[...new Set(raw.story.filter(k=>typeof k==="string"))]:[];
    s.jobs={};
    for(const id of [1,2,13,42])s.jobs[id]=Math.max(0,raw?.jobs?.[id]|0);
    if(s.cleared.length)give(s,"awake");
    if(done(s,3)){give(s,"friends");give(s,"Team Meanies");}
    if(done(s,15))give(s,"base");
    const request=raw?.request;
    if(request&&[0,1,2].includes(request.zone)&&done(s,request.zone)&&jobs(s).includes(request.reward))
      s.request={zone:request.zone,reward:request.reward};
  }
  function site(key){
    if(["Punish bad Mankey","Smeargle","Save Medicham"].includes(key))return "bulletin";
    if(["Whiscash","Dive"].includes(key))return "Whiscash";
    if(["Pond","Ekans"].includes(key))return "pondVisitor";
    if(key==="base")return "builder";
    if(key==="Relic mail")return "mailbox";
    if(key==="friends")return "Wigglytuff";
    return "visitor";
  }
  const at=(s,place)=>events(s).filter(entry=>site(entry.key)===place);
  function pending(s,id,n){
    const left=n-s.jobs[id];
    return left>0?"Complete "+left+" more "+(left===1?"job":"jobs")+" from the Post Office board east of the square.":"";
  }
  function need(s,key){
    if(has(s,key))return "";
    const hint={bulletin:"Check the bulletin board at the Pelipper Post Office.",
      Whiscash:"Visit Whiscash at the pond north of the square.",pondVisitor:"Visit the west bank of Whiscash Pond.",
      Wigglytuff:"Talk to Wigglytuff about Friend Areas.",mailbox:"Check your mailbox at the base.",builder:"Talk to Mankey at the base west of Pokémon Square."};
    return hint[site(key)]||"Talk to the visitor beside Butterfree in Pokémon Square.";
  }
  const clear=(s,id)=>done(s,id)?"":"Clear "+Rescue.zones[id].name+" first.";
  const area=(s,key)=>has(s,key)?"":rewards.includes(key)?"Earn "+key+" from a rescue job.":
    "Buy "+key+" from Wigglytuff.";
  const plains=s=>clear(s,28)||area(s,"Sky Blue Plains");
  const water=s=>need(s,"Dive")||(["Squirtle","Totodile","Mudkip","Psyduck"].some(n=>[s.hero,s.partner].includes(n))||
    has(s,"Marill")?"":"Rescue Marill at the Post Office or bring a Water Pokémon.");
  const surf=s=>has(s,"Surf")?"":"Find Surf on Solar Cave B20F.";
  const fleeing=s=>has(s,"Fugitives")&&!done(s,13);
  function lock(s,id){
    if(fleeing(s)&&![8,9,11,13,47,48].includes(id))return "Find Ninetales on Mt. Freeze before returning to the square.";
    if(id===47&&done(s,9))return "Rock Path was a detour before Mt. Blaze.";
    if(id===48&&done(s,13))return "Snow Path was a detour before Mt. Freeze.";
    if(id===17&&done(s,17)&&!has(s,"Fly"))return "Find Fly on Wyvern Hill 30F.";
    const bits=RescueRules.dungeons[id]?.requires||0;
    if((bits&16)&&!done(s,17))return clear(s,17);
    if((bits&2)&&!has(s,"Dive"))return need(s,"Dive");
    if((bits&4)&&!has(s,"Waterfall"))return "Find Waterfall on Solar Cave B15F.";
    if((bits&8)&&!has(s,"Surf"))return surf(s);
    // Preserve destinations already cleared on saves from before the campaign.
    if(done(s,id))return "";
    if(id===47)return clear(s,8);
    if(id===48)return clear(s,9);
    if(id>=43&&id<=46)return has(s,"mail"+id)?"":"Open its Wonder Mail invitation at the Post Office after Thunderwave Cave.";
    if(id>=75){
      if(id>=92||id===88)return clear(s,17);
      if([78,79,83,81,90,91].includes(id))return need(s,"friends");
      if([77,85,86,87].includes(id))return need(s,"Team Meanies");
      return clear(s,13);
    }
    const index=route.indexOf(id);
    if(index>=0){
      if(index&& !done(s,route[index-1]))return clear(s,route[index-1]);
      switch(id){
        case 2:return pending(s,1,2)||need(s,"Dugtrio");
        case 3:return need(s,"friends")||pending(s,2,5)||need(s,"Team Meanies")||need(s,"Caterpie");
        case 8:return need(s,"Whiscash")||need(s,"Fugitives");
        case 42:return pending(s,13,3)||need(s,"Punish bad Mankey");
        case 15:return pending(s,42,4)||need(s,"Rescue party")||pending(s,42,6)||need(s,"base")||need(s,"Underground");
        default:return "";
      }
    }
    if(id===53)return need(s,"base")||area(s,"Sky Blue Plains")||need(s,"Smeargle");
    if(!done(s,17))return clear(s,17);
    switch(id){
      case 19:case 36:return need(s,"Dive");
      case 20:return clear(s,19)||clear(s,28)||Object.values(birds).filter(n=>!has(s,n)).map(n=>
        "Return to "+Rescue.zones[Object.keys(birds).find(i=>birds[i]===n)].name+" to recruit "+n+".")[0]||need(s,"Legendary Island")||water(s);
      case 21:return clear(s,20)||need(s,"Meteor report");
      case 23:return clear(s,60)||need(s,"Ho-Oh")||need(s,"Western expedition")||surf(s);
      case 26:return plains(s)||surf(s)||need(s,"Save Medicham");
      case 27:return clear(s,19)||need(s,"Relic mail")||need(s,"Shiftry");
      case 28:return clear(s,29);
      case 29:return surf(s)||area(s,"Southern Island")||need(s,"Kecleon robbery");
      case 31:return area(s,"Furnace Desert");
      case 32:return area(s,"Boulder Cave");
      case 33:return area(s,"Dragon Cave");
      case 34:return surf(s)||(has(s,"Red Hill")?"":"Meet Spinda in the square and revisit Xatu in Great Canyon.");
      case 37:return clear(s,34)||surf(s);
      case 35:return clear(s,37)||surf(s);
      case 60:return clear(s,35)||surf(s);
      case 38:return area(s,"Secretive Forest");
      case 40:return has(s,"9-Tail Crest")?"":"Rescue Medicham on Wish Cave B20F, then escort Gengar up Mt. Freeze.";
      case 41:return area(s,"Serene Sea")||need(s,"Dive");
      case 59:return area(s,"Serene Sea")||water(s);
      case 56:return has(s,"Waterfall")?"":"Find Waterfall on Solar Cave B15F.";
      case 57:return area(s,"Aged Chamber AN")||area(s,"Aged Chamber O?");
      case 58:case 62:return plains(s);
      default:return "No route available.";
    }
  }

  // Each entry is a one-time conversation or a notice-board mission.
  function events(s){
    const list=[],h=k=>has(s,k),c=i=>done(s,i);
    function offer(key,label,...lines){
      if(!h(key))list.push({key,label,lines});
    }
    if(c(1)&&s.jobs[1]>=2&&!c(2))offer("Dugtrio","Dugtrio","Dugtrio: An earthquake struck last night. Skarmory carried our son Diglett to Mt. Steel! Please save him!");
    if(c(2)){
      offer("friends","Wigglytuff","Wigglytuff: Friends are treasures! Here's Wild Plains and Mist-Rise Forest!","Magnemite: We want to join too!","Wigglytuff: Power Plant it is! Friend Areas and the first dojo mazes are open.");
      if(h("friends")&&s.jobs[2]>=2&&!c(3))offer("Team Meanies","Missing mail","Gengar: We're Team Meanies! Ekans, Medicham, take every last rescue request!","Pelipper brings a fresh delivery. More dojo mazes are open.");
      if(h("Team Meanies")&&s.jobs[2]>=5&&!c(3))offer("Caterpie","Caterpie","Caterpie: Metapod is lost in Sinister Woods! Team Meanies said I'd have to join them if they get there first!");
    }
    if(c(7)&&!c(8)){
      offer("Whiscash","Whiscash Pond","Whiscash: A human grabbed a tail of Ninetales. Gardevoir shielded the human from a curse.","The human fled. Legend says that human would become a Pokémon, upsetting nature's balance.");
      if(h("Whiscash"))offer("Fugitives","Gengar's claim","Gengar: I heard Xatu! There's a human right here! Get rid of that human and the disasters will stop!","Alakazam: At dawn, all rescue teams will set out to catch you.",s.partner+": I believe in you. Let's leave through Lapis Cave and find Ninetales.");
    }
    if(c(13)&&!c(42)&&s.jobs[13]>=3)offer("Punish bad Mankey","Wynaut's job","Wynaut: The Mankey gang is running wild in Uproar Forest! Will you stop them?","Wobbuffet: Wobbuffet!");
    if(c(42)&&!c(15)){
      if(!h("base")&&h("Chestnuts"))offer("base","Give Chestnuts","Mankey: Two peeled Chestnuts?! All right, we'll finish the work!","Caterpie: Look! Our rescue team base is finally finished!");
      if(s.jobs[42]>=4)offer("Rescue party","Square meeting","Shiftry: Team ACT still hasn't returned from Magma Cavern!","Blastoise, Octillery and Golem volunteer to bring them back.");
      if(h("Rescue party")&&s.jobs[42]>=6&&h("base"))offer("Underground","Rescue Team ACT","Blastoise: We couldn't get past the quakes...","Shiftry: Who else will go?",s.partner+": We will! Let's save Alakazam's team in Magma Cavern!");
    }
    if(h("base")&&h("Sky Blue Plains"))offer("Smeargle","Smeargle's plea","Smeargle: They want me to wear a paw print on my back! I ran to Howling Forest and got lost. Help!");
    if(c(17)){
      offer("Medicham","Medicham","Medicham: Lombre nearly drowned at sea. Ask him what happened!");
      if(h("Medicham"))offer("Lombre","Lombre","Lombre: A wave swept me out to Stormy Sea! Whiscash knows how to get there.");
      if(h("Lombre"))offer("Dive","Whiscash Pond","Whiscash: Take HM Dive. If you lose it, look in Solar Cave. You can now explore Stormy Sea and Solar Cave.");
      if(h("Surf"))offer("Clear Wing","Spinda","Spinda collapses in the square.","Spinda: I was searching for the mirage Pokémon. Please take this Clear Wing to Xatu in Great Canyon.");
      if(c(19)){
        offer("Relic mail","Pokémon News","Buried Relic discovered! Ancient ruins lie beneath the ground. Ask Shiftry for directions.");
        if(h("Relic mail"))offer("Shiftry","Shiftry","Shiftry: Looking for treasure? Here, I'll mark Buried Relic on your map.");
      }
      if(h("Surf")&&h("Southern Island"))offer("Kecleon robbery","Kecleon's alarm","A blue blur races past the base overnight.","Kecleon: Thief! Someone stole all my TMs! They headed for Northern Range!");
      if(c(28)&&c(19)&&Object.values(birds).every(h)){
        offer("Alakazam","Alakazam","Alakazam: The three birds sense a disturbance. Meet them on Legendary Island.");
        if(h("Alakazam"))offer("Legendary Island","Legendary Island","The birds combine their powers into a Vortex Stone. The path to Lugia in Silver Trench opens!");
      }
      if(h("Lugia"))offer("Meteor report","Blastoise & Xatu","Blastoise: I found a cave where a piece of the meteor fell! Something strange was inside.","Xatu: We shall call it Meteor Cave.");
      if(h("Ho-Oh"))offer("Western expedition","Charizard returns","Charizard: Blastoise and I didn't even see what beat us in Western Cave...");
      if(!plains(s)){
        offer("Pond","Whiscash Pond","Medicham: Ekans, did you hear? There's a cave that grants wishes!","Complete a rescue job, then return to the pond.");
        if(h("Pond day"))offer("Ekans","Whiscash Pond","Ekans: We went to Wish Cave, but I lost Medicham!","Complete another rescue job, then check the notice board.");
        if(h("Ekans day"))offer("Save Medicham","Medicham's SOS","Medicham: I'm trapped on B20F of Wish Cave. Please rescue me!");
      }
      if(h("Wish Stone"))offer("Gengar missing","Team Meanies","Medicham: Gengar keeps disappearing. He's been going to Mt. Freeze alone...");
      if(h("Gengar missing"))offer("Escort","Gengar","Gengar: Take me to Ninetales at the peak of Mt. Freeze. Don't ask why.");
      if(c(60))offer("Farewell","Spinda's farewell","Spinda: You really found the mirage Pokémon! I'll start my own journey again!");
    }
    return list;
  }
  function objective(s){
    const id=route.find(i=>!done(s,i));
    if(id===undefined)return "Check the board for new leads or select a locked dungeon for a hint.";
    if(id===15&&!has(s,"Chestnuts"))return "Find two Chestnuts on Uproar Forest B9F for the Mankey.";
    return lock(s,id)||"Next stop: "+Rescue.zones[id].name+".";
  }
  function jobs(s){
    if(!done(s,1))return [];
    const options=["Poké"];
    if(has(s,"friends"))options.push(...rewards.filter(k=>!has(s,k)&&(k===rewards[0]||done(s,17))));
    if(done(s,17)&&!has(s,"Marill"))options.push("Marill");
    return options;
  }
  function finishJob(s,reward){
    const stage=[42,13,2,1].find(id=>done(s,id));
    if(stage!==undefined)s.jobs[stage]++;
    if(has(s,"Ekans"))give(s,"Ekans day");
    else if(has(s,"Pond"))give(s,"Pond day");
    if(reward!=="Poké")give(s,reward);
    s.money+=reward==="Poké"?500:100;
    s.rescues++;
    if(s.run)RescueFriends.settle(s);
    delete s.request;
    Rescue.endRun(s);
    return [reward==="Poké"?"Job complete! Earned 500 Poké.":reward==="Marill"?
      "Marill joined your team! You can now explore deep water.":"Received the Friend Area "+reward+"!",objective(s)];
  }
  function floorEvent(s,{zone,depth}){
    const item=({36:{15:"Waterfall",20:"Surf"},33:{30:"Fly"},27:{15:"Rock Part",25:"Ice Part",35:"Steel Part"}})[zone]?.[depth];
    if(zone===27&&item){
      const guard=Object.keys(RescueRules.bosses).find(n=>RescueRules.bosses[n].zone===zone&&RescueRules.bosses[n].from===depth);
      if(s.run?.pending?.includes(guard))return;
    }
    if(item&&!has(s,item)){
      give(s,item);
      if(zone===27&&["Rock Part","Ice Part","Steel Part"].every(n=>has(s,n))){
        give(s,"Music Box");
        return "The three parts click together into a Music Box!";
      }
      return "Found "+item+"!";
    }
    if(zone===42&&depth===9&&done(s,42)&&!has(s,"Chestnuts")){
      give(s,"Chestnuts");return "You gathered two Chestnuts! Give them to the Mankey at your base.";
    }
    if(zone===26&&depth===20&&!has(s,"Wish Stone")){
      give(s,"Wish Stone");return "Medicham: You saved me! Take this Wish Stone. See you in the square!";
    }
    if(zone===16&&depth===2&&!done(s,15))return "Charizard: Groudon knocked us out. Alakazam's still down there!";
  }
  const scenes={
    0:["Butterfree: My baby's safe! Thank you!","Caterpie: You're my hero!","Let's form a rescue team! With all these disasters, so many Pokémon need our help.","Pelipper delivers a rescue badge, a toolbox and a letter.","Magnemite: Two of our friends are stuck together in Thunderwave Cave!"],
    1:["Magnemite: Our friends are free! Thank you!","Pelipper: The mailbox is empty. Head east from the square to the Post Office. Take rescue jobs from the board outside!"],
    2:["Diglett: I'm too scared to move...","Magnemite flies Diglett across the ravine.","Magnemite: Could we join you? We'll need a place to live.","Visit Wigglytuff for Friend Areas."],
    3:["Metapod: Caterpie came looking for me? Thank you!","Jumpluff: Shiftry went to save my friend in Silent Chasm. Neither has come back!"],
    4:["Jumpluff: Shiftry's fan stirred up a terrible storm!","Zapdos: Who dares disturb my sleep? If you want Shiftry back, come to Mt. Thunder!"],
    5:["Zapdos releases Shiftry as Team ACT arrives.","Alakazam: You were human once? Xatu at the Hill of the Ancients can see the past and future. Cross Great Canyon."],
    7:["Xatu: The balance of the world is upset. Your transformation and the disasters are linked.","Gengar listens from behind a rock. Back in the square, Whiscash has a legend to tell."],
    8:["The rescue teams are closing in. Beyond the cave lies a volcano.","We'll cross Mt. Blaze! We can train on Rock Path first."],
    9:["Moltres: The volcano suffers from the disasters too! Promise to find the cause.","The air grows cold. Snow Path loops back to the entrance of Frosty Forest."],
    11:["Absol: Wait, Articuno! The disasters started before they arrived. I will go with them.","Gardevoir appears in a dream. The truth awaits on Mt. Freeze."],
    13:["Team ACT catches up at the peak.","Ninetales: Stop! The human in the legend is someone else. You did not cause these disasters!","A quake shakes the mountain. Groudon has awakened! Team ACT heads underground.","Back home, Pelipper delivers proof of your innocence. Rescue jobs are waiting."],
    42:["Wynaut offers a peeled Chestnut. The Mankey agree to help remodel the base.","Mankey: No more work until we get two more! Look on B9F of Uproar Forest."],
    15:["Alakazam: You saved us! Groudon has gone back to sleep.","Xatu: A falling star is hurtling toward us. Only Rayquaza can destroy it.","Gardevoir: You came to this world to save it. When you succeed, we must say goodbye.","Xatu and Alakazam send a Teleport Gem. Take it to Sky Tower!"],
    17:["Rayquaza looks up. The star fills the sky!","A Hyper Beam splits the meteor. Gengar drags you out of the darkness.","Gardevoir: Your work is done. It's time to return to the human world.","As your friends celebrate at the Hill of the Ancients, you fade into light.","A familiar voice calls out. You wish to stay with your partner... and return to the team!","The Teleport Gem has shattered. Find Fly to return here. New stories await in Pokémon Square."],
    19:["The sea calms as Kyogre retreats. Check the mailbox at your base for news of an ancient ruin."],
    29:["Latios: I stole those TMs to save my sister. She fell into Pitfall Valley. Please help Latias!","Latios joined the team."],
    28:["Latias: You came for me!","Kecleon forgives Latios. Latias joins Latios on Southern Island."],
    34:["Entei's flames turn the Clear Wing into the Red Wing. Seek Raikou in Lightning Field."],
    37:["Raikou charges the Red Wing. Take the Sunset Wing to Suicune in Northwind Field."],
    35:["Suicune transforms the Sunset Wing into the Rainbow Wing. Ho-Oh awaits on Mt. Faraway."],
    60:["The mirage Pokémon spreads its rainbow wings. Return to challenge Ho-Oh again to recruit it."],
    40:["Gengar: I abandoned Gardevoir. I was afraid... I just want to make things right.","The 9-Tail Crest glows. Gardevoir awakens, free of the curse, with no memory of her trainer.","Gardevoir joins your rescue team."],
    53:["Smeargle: You saved me! I'd love to paint your flag. Count me in!"],
    62:["Celebi joins your rescue team in the forest clearing."]
  };
  function finish(s,id,first){
    const lines=first?[...scenes[id]||[]]:[];
    if(id===47||id===48)lines.push(s.partner+": A dead end! Let's go back and try the other path.");
    if(id===7&&has(s,"Clear Wing")&&!has(s,"Red Hill")){
      give(s,"Red Hill");lines.push("Xatu: The Clear Wing belongs to the mirage Pokémon. Begin your search in Fiery Field.");
    }
    if(id===13&&has(s,"Escort")&&!has(s,"9-Tail Crest")){
      give(s,"9-Tail Crest");lines.push("Ninetales: Gengar, you were the human who fled. Even I cannot lift the curse now. Take this 9-Tail Crest into Murky Cave.");
    }
    const gift=({40:"Gardevoir",53:"Smeargle",62:"Celebi"})[id];
    if(gift)give(s,gift);
    if(id===29&&!has(s,"Latios")){
      give(s,"Latios");
      const encounter=RescueData.zones[id].floors.at(-1)[2].find(([k])=>RescueData.species[k][0]==="Latios");
      s.levels.Latios=encounter[1];
    }
    if(id===28){give(s,"Latias");give(s,"Latios");}
    return lines;
  }
  return {load,has,give,at,site,fleeing,shop,events,jobs,finishJob,objective,lock,floorEvent,finish};
})();
