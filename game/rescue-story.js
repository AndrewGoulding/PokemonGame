// Story state belongs to the rescue team, independent of the trainer's party and clock.
window.RescueStory=(()=>{
  "use strict";
  const route=[0,1,2,3,4,5,7,8,9,11,13,42,15,17];
  const shop=Object.fromEntries(RescueFriends.areas.filter(a=>["S","P"].includes(a.method)).map(a=>[a.name,a.price]));
  const rewards=["Sky Blue Plains","Boulder Cave","Dragon Cave","Mt. Moonview"];
  const birds={5:"Zapdos",9:"Moltres",11:"Articuno"};
  const done=(s,id)=>s.cleared.includes(id);
  const has=(s,key)=>s.story.includes(key);
  // B24E StoryMonData at 08116760, 08116794, 081167BC and 0811681C.
  // Write the actual joining moves once. Older teams keep their saved builds.
  const gifts={
    Smeargle:[5,138],Latios:[30,108,43,185,134],Latias:[28,108,225,185,134],
    Gardevoir:[5,234,56,187,217]
  };
  function recruitGift(s,name){
    const [level,...ids]=gifts[name];
    s.levels[name]=level;
    s.moves[name]=ids.map(id=>RescueLearnsets.moves[id][0]);
  }
  function give(s,key){
    if(has(s,key))return;
    s.story.push(key);
    if(["Latios","Latias","Gardevoir"].includes(key))recruitGift(s,key);
    if(key==="Dive"&&!RescueItems.owned(s,231))RescueBag.reward(s,231,1);
    if(key==="Legendary Island")give(s,"Vortex Stone");
    if(key==="friends"&&has(s,"Magnemite waiting")){
      s.story.splice(s.story.indexOf("Magnemite waiting"),1);
      if(s.records)RescueRecords.join(s);
    }
    if(key==="Smeargle joined"){
      recruitGift(s,"Smeargle");
      const waiting=s.story.indexOf("Smeargle waiting");
      if(waiting>=0)s.story.splice(waiting,1);
      RescueRecords.join(s);
    }
    if(key==="Gardevoir"){
      const waiting=s.story.indexOf("Gardevoir waiting");
      if(waiting>=0)s.story.splice(waiting,1);
      if(s.records)RescueRecords.join(s);
    }
  }
  const D=RescueDirection,checks=D.checks;
  function talkKind(s){
    const id=RescueLearnsets.species.findIndex(row=>row?.[0]===s.partner);
    return D.talk[id]??D.talk[0];
  }
  // Keep the cartridge message index for movement and prompts even when
  // an alternate partner has a different number of lines in a speech.
  function scene(s,key,staged=false,guests=[]){
    const species=RescueQuiz.hero(s),hero=heroName(s),kind=talkKind(s);
    const usesLeader=key==="trial"||key==="dais"||wings[key]||key==="Save Medicham"||key==="wishReceipt"||["part15","part25","part35","musicBox"].includes(key);
    const recipient=usesLeader?leaderName(s):hero;
    const partner=partnerName(s);
    const names={area:guests[0]||"Friend Area",first:guests[0]||"teammate",second:guests[1]||"teammate",hero:recipient,partner,species,get team(){return s.teamName||hero+" & "+partner;}};
    const lines=RescueScenes[key]||[],result=[];
    function emit(line,i,first=true,script=D.groundSpeech[key]?.[i]){
      // Gengar recalls the original hero's dream, then thanks the current leader at base.
      const thanks=+key===40&&i===42;
      // The founding scene names the team after its pages have been queued.
      const render=(raw=line)=>raw.replace(/@(hero|partner|species|team|first|second|area)\b/g,(_,k)=>thanks&&k==="hero"?leaderName(s):names[k]);
      if(!staged)return result.push(render());
      const prompt=D.questions[key]?.[i];
      const question=prompt&&[prompt[0].map(label=>label.replaceAll("@partner",()=>partner)),prompt[1]];
      const fieldText=D.centeredPages[key]&&render(D.centeredPages[key][i]);
      const speech=script&&render(script);
      result.push({get text(){return render();},speech,fieldText,key,index:i,card:D.cards[key]?.[i],question,beat:first?D.beats[key]?.[i]:null});
    }
    for(let i=0;i<lines.length;i++){
      const group=D.voices[key]?.[i];
      if(!group){
        const reply=D.dungeonVoices[key]?.[i]?.[kind];
        emit(reply?"@partner: "+reply:lines[i],i);
        continue;
      }
      let consumed=0;
      while(consumed<group[1].length&&lines[i+consumed]==="@partner: "+group[1][consumed])consumed++;
      if(!consumed)throw Error("Unmatched voice at "+key+"/"+i);
      const spoken=D.partnerSpeech[key]?.[i],timed=spoken?.[kind]||spoken?.[0];
      (group[kind]||group[0]).forEach((line,j)=>emit("@partner: "+line,i,!j,timed?"@partner: "+timed[j]:null));
      // A multi-page speech may end with a camera return. Keep it on
      // the final spoken page even if this partner uses fewer lines.
      const last=i+consumed-1;
      if(staged&&consumed>1&&D.exits[key]?.[last]&&D.beats[key]?.[last]){
        const page=result.at(-1);
        page.index=last;
        page.beat??=D.beats[key][last];
      }
      i=last;
    }
    return result;
  }
  const wings={34:"Red Wing",37:"Sunset Wing",35:"Rainbow Wing"};
  const teamNameLimit=10;
  const teamName=value=>typeof value==="string"?Array.from(value.replace(/[\x00-\x1f\x7f]/g,"").trim()).slice(0,teamNameLimit).join("").trim():"";
  // Keep the scripted recruit's species key stable for stats, saves and AI.
  const displayName=(s,n)=>s.run?.nicknames?.[n]||s.nicknames?.[n]||(n==="Smeargle"&&s.artistName?s.artistName:n);
  const heroName=s=>s.nicknames?.[RescueFriends.identity(s,RescueQuiz.hero(s))]||s.playerName||RescueQuiz.hero(s);
  const leaderName=s=>RescueFriends.leader(s)===RescueFriends.identity(s,RescueQuiz.hero(s))?
    heroName(s):s.nicknames?.[RescueFriends.leader(s)]||RescueFriends.speciesName(RescueFriends.leader(s));
  const partnerName=s=>displayName(s,RescueFriends.identity(s,s.partner));
  function load(s,raw){
    const artist=teamName(raw?.artistName);
    if(artist)s.artistName=artist;
    if(Number.isInteger(raw?.flagKind)&&raw.flagKind>0&&raw.flagKind<=15)s.flagKind=raw.flagKind;
    if(raw?.flagPending===true)s.flagPending=true;
    const name=teamName(raw?.teamName);
    if(name)s.teamName=name;
    s.story=Array.isArray(raw?.story)?[...new Set(raw.story.filter(k=>typeof k==="string"))]:[];
    for(const id of [234,235])if(has(s,RescueItems.label(id)))give(s,"figure"+id);
    s.jobs={};
    for(const id of [1,2,13,42])s.jobs[id]=Math.max(0,raw?.jobs?.[id]|0);
    if(s.cleared.length)give(s,"awake");
    if(done(s,3)){give(s,"friends");give(s,"Team Meanies");}
    if(done(s,15)){give(s,"base");give(s,"Teleport Gem");}
    for(const [id,wing] of Object.entries(wings))if(done(s,+id))give(s,wing);
    if(has(s,"Legendary Island"))give(s,"Vortex Stone");
    if(raw?.ordinaryPending===true)s.ordinaryPending=true;
    if(mornings.includes(raw?.baseMorning)&&!has(s,raw.baseMorning))s.baseMorning=raw.baseMorning;
    if(has(s,"Shiftry"))give(s,"Relic rumor");
    if(has(s,"Ekans"))give(s,"Pond plan");
    if(has(s,"Escort"))for(const k of ["Gengar day","Freeze rumor","Freeze day"])give(s,k);
    if(done(s,40))give(s,"Murky escort");
    RescueMissions.load(s,raw?.missions);
    const request=raw?.request;
    if(request&&[0,1,2].includes(request.zone)&&done(s,request.zone)&&(request.reward==="Marill"||jobs(s).includes(request.reward)))
      s.request={zone:request.zone,reward:request.reward};
  }
  function site(key){
    if(["Gengar missing","Punish bad Mankey","Smeargle","Save Medicham"].includes(key))return "bulletin";
    if(["Whiscash","Dive"].includes(key))return "Whiscash";
    if(["Pond","Pond plan","Ekans"].includes(key))return "pondVisitor";
    if(key==="base")return "builder";
    if(key==="Relic mail")return "mailbox";
    if(key==="friends")return "Wigglytuff";
    return "visitor";
  }
  // Only the selected next-day scene can run. The other candidates must
  // not also appear as visitors in the square that day.
  const at=(s,place,staged=false)=>events(s,staged).filter(entry=>site(entry.key)===place&&
    (!mornings.includes(entry.key)||entry.key===s.baseMorning));
  function pending(s,id,n){
    const left=n-s.jobs[id];
    return left>0?"Complete "+left+" more "+(left===1?"job":"jobs")+" from the Post Office board east of the square.":"";
  }
  function need(s,key){
    if(has(s,key))return "";
    if(["Dugtrio","Team Meanies","Caterpie","Escort","Murky escort"].includes(key))return "Talk to "+visitorSpecies[key]+" outside the rescue team base.";
    if(key==="Dive"&&!has(s,"Lombre"))return has(s,"Medicham")?
      "Ask Lombre in Pokémon Square what happened at sea.":"Talk to Medicham outside the rescue team base.";
    if(key==="Ho-Oh")return area(s,"Rainbow Peak")||"Return to Mt. Faraway 40F to recruit Ho-Oh. Leave four size stars free.";
    if(key==="Legendary Island")return has(s,"Alakazam")?
      "Visit Legendary Island from the base or talk to Zapdos beside Butterfree in Pokémon Square.":
      "Talk to Alakazam beside Butterfree in Pokémon Square about the tornado.";
    if(mornings.includes(key))return "Finish an outing and return to the rescue team base for "+
      (key==="Kecleon robbery"?"news of the theft.":key==="Meteor report"?"Blastoise’s meteor report.":"Charizard’s Western Cave expedition.");
    if(key==="Relic rumor")return "Ask Lombre in Pokémon Square about the Buried Relic.";
    if(key==="Shiftry")return "Ask Shiftry in Pokémon Square where to find the Buried Relic.";
    const hint={bulletin:"Check the bulletin board at the Pelipper Post Office.",
      Whiscash:"Visit Whiscash at the pond north of the square.",pondVisitor:"Visit the west bank of Whiscash Pond.",
      Wigglytuff:"Talk to Wigglytuff about Friend Areas.",mailbox:"Check your mailbox at the base.",builder:"Talk to Mankey at the base west of Pokémon Square."};
    return hint[site(key)]||"Talk to the visitor beside Butterfree in Pokémon Square.";
  }
  const clear=(s,id)=>done(s,id)?"":"Clear "+Rescue.zones[id].name+" first.";
  const area=(s,key)=>has(s,key)?"":rewards.includes(key)?"Check the base mailbox for a job rewarding "+key+".":
    "Buy "+key+" from Wigglytuff.";
  // Scenario checks at 08001E46 and 08001F20 use inventory and storage.
  // Departure checks below separately consider moves and held items.
  const hmAvailable=(s,id)=>RescueItems.quantity(s,id)>0||s.storage[id]>0;
  const spindaReady=s=>has(s,"Spinda arrived")||hmAvailable(s,226);
  const plains=s=>clear(s,28)||area(s,"Sky Blue Plains");
  const water=(s,id)=>RescueFriends.rosterParty(s).slice(0,RescueRules.dungeons[id].party).some(n=>
    RescueBattle.profiles[RescueFriends.speciesName(n)]?.types.includes("Water"))?"":"Bring a Water-type Pokémon on the departing team.";
  function hmRequirement(s,id,bits){
    // B24E 0x108F42 and 0x108F4A pair moves with HMs in mask order.
    for(const [bit,name] of [[1,"Fly"],[2,"Dive"],[4,"Waterfall"],[8,"Surf"]]){
      if(!(bits&bit)||bit===1&&!done(s,17))continue;
      const team=RescueFriends.rosterParty(s).slice(0,RescueRules.dungeons[id].party);
      const item=RescueItems.hmId(name);
      if(RescueItems.carried(s,item,team)||team.some(n=>RescueMoves.known(s,n).includes(name)))continue;
      if(s.storage[item])return "Withdraw "+name+" from Kangaskhan Storage or bring a teammate who knows it.";
      if(RescueItems.owned(s,item))return "Bring "+name+" on the departing team or take it from its holder.";
      if(bit===1)return "Find Fly on Wyvern Hill 30F.";
      if(bit===2)return need(s,"Dive")||"Bring Dive or a teammate who knows it. Find a replacement in Solar Cave B10F.";
      if(bit===4)return "Find Waterfall on Solar Cave B15F.";
      return surfHint;
    }
  }
  const surfHint="Find Surf on Solar Cave B20F. Bring a leader who can cross water.";
  const fleeing=s=>has(s,"Fugitives")&&!done(s,13);
  function campRoute(s){
    return [8,9,11,13].find(id=>!done(s,id));
  }
  // B01P01A groups 5–7. After team formation, the leader returns
  // alone and the partner's morning greeting is silent.
  function ordinary(s,result,staged=false){
    if(fleeing(s)||s.postgamePending)return [];
    const pages=[],solo=RescueFriends.flexible(s);
    if(result==="success")pages.push(...scene(s,solo?"soloEvening":"ordinaryEvening",staged));
    if(pendingMorning(s)||(!has(s,"wynautVisit")&&at(s,"bulletin").some(e=>e.key==="Punish bad Mankey")))return pages;
    pages.push(...scene(s,"nextMorning",staged));
    if(staged)pages.push({silent:true,key:"ordinaryWake",beat:D.beats.ordinaryWake[0]});
    if(!solo)pages.push(...scene(s,result==="failure"?"ordinaryLoss":"ordinaryMorning",staged));
    return pages;
  }
  function setback(s,zone,staged=false){
    const id=Rescue.entrance(zone);
    if([1,2,3,4,5,7,15,17].includes(id)){
      if(done(s,id))return [];
      // Also record an attempt when losing a run from an older save.
      give(s,"entry"+id);
      if(id===1)give(s,"First request");
      return scene(s,"failed"+(zone===6?id:zone),staged);
    }
    if(!fleeing(s))return [];
    let key="failed"+zone;
    if(zone===47)key=done(s,8)?"failedRockBlaze":"failedRockLapis";
    if(zone===48)key=done(s,11)?"failedSnowFreeze":"failedSnowForest";
    if((zone===11||zone===12)&&has(s,"faced 12"))key=zone===12?"grottoBird":"forestBird";
    return scene(s,key,staged);
  }
  function lock(s,id){
    if(fleeing(s)&&![8,9,11,13,47,48].includes(id))return "Find Ninetales on Mt. Freeze before returning to the square.";
    if(id===47&&done(s,9))return "Rock Path was a detour before Mt. Blaze.";
    if(id===48&&done(s,13))return "Snow Path was a detour before Mt. Freeze.";
    const bits=RescueRules.dungeons[id]?.requires||0;
    if((bits&16)&&!done(s,17))return clear(s,17);
    const missing=bits&&hmRequirement(s,id,bits);
    if(missing)return missing;
    // Preserve destinations already cleared on saves from before the campaign.
    if(done(s,id))return bits&16?water(s,id):"";
    if(id===47)return fleeing(s)?"":clear(s,8);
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
        case 2:return pending(s,1,checks.Dugtrio)||need(s,"Dugtrio");
        case 3:return need(s,"friends")||pending(s,2,checks["Team Meanies"])||need(s,"Team Meanies")||
          pending(s,2,checks["Team Meanies"]+checks.Caterpie)||need(s,"Caterpie");
        case 8:return need(s,"Whiscash")||need(s,"Fugitives");
        case 42:return pending(s,13,checks["Punish bad Mankey"])||need(s,"Punish bad Mankey");
        case 15:return pending(s,42,checks["Rescue party"])||need(s,"Rescue party")||pending(s,42,checks["Rescue party"]+checks.Underground)||need(s,"base")||need(s,"Underground");
        default:return "";
      }
    }
    if(id===53)return need(s,"base")||area(s,"Sky Blue Plains")||need(s,"Smeargle");
    if(!done(s,17))return clear(s,17);
    switch(id){
      case 19:return need(s,"Dive");
      case 36:return has(s,"Solar Cave open")||hmAvailable(s,231)?"":need(s,"Dive");
      case 20:return clear(s,19)||clear(s,28)||Object.values(birds).filter(n=>!has(s,n)).map(n=>
        "Return to "+Rescue.zones[Object.keys(birds).find(i=>birds[i]===n)].name+" to recruit "+n+".")[0]||need(s,"Legendary Island")||water(s,id);
      case 21:return clear(s,20)||(!has(s,"Lugia")?"Return to Silver Trench B99F to recruit Lugia.":need(s,"Meteor report"));
      case 23:return clear(s,60)||need(s,"Ho-Oh")||need(s,"Western expedition");
      case 26:return plains(s)||need(s,"Save Medicham");
      case 27:return clear(s,19)||need(s,"Relic mail")||need(s,"Relic rumor")||need(s,"Shiftry");
      case 28:return clear(s,29);
      case 29:return has(s,"Kecleon robbery")?"":!has(s,"Robbery ready")&&!hmAvailable(s,226)?surfHint:
        area(s,"Southern Island")||need(s,"Kecleon robbery");
      case 31:return area(s,"Furnace Desert");
      case 32:return area(s,"Boulder Cave");
      case 33:return area(s,"Dragon Cave");
      case 34:return has(s,"Red Hill")?"":"Meet Spinda in the square and revisit Xatu in Great Canyon.";
      case 37:return clear(s,34);
      case 35:return clear(s,37);
      case 60:return clear(s,35);
      case 38:return area(s,"Secretive Forest");
      case 40:return has(s,"9-Tail Crest")?need(s,"Murky escort"):"Rescue Medicham on Wish Cave B20F, then escort Gengar up Mt. Freeze.";
      case 41:return area(s,"Serene Sea");
      case 59:return area(s,"Serene Sea")||water(s,id);
      case 56:return "";
      case 57:return area(s,"Aged Chamber AN")||area(s,"Aged Chamber O?");
      case 58:case 62:return plains(s);
      default:return "No route available.";
    }
  }

  // A failed attempt changes the approach even if the team never met
  // the boss. Silent Chasm only has the initial briefing.
  function approach(s,zone,staged=false){
    const key="entry"+zone;
    if(done(s,zone)||!RescueScenes[key])return [];
    const retry=has(s,key)||(zone===17&&has(s,"towerView"))||
      (zone===15&&(has(s,"cavernPit")||has(s,"faced 16")));
    give(s,key);
    function walkIn(name){
      const pages=scene(s,name,staged);
      const beat=D.beats[name]?.departure;
      if(staged&&beat)pages.push({silent:true,beat});
      return pages;
    }
    if(retry)return walkIn("return"+zone);
    if(zone===15)return [...scene(s,"magmaMorning",staged),...walkIn(key)];
    if(zone===17){
      give(s,"towerView");
      return [...scene(s,"towerFarewell",staged),...walkIn("cloudArrival"),...scene(s,"towerView",staged),...walkIn(key)];
    }
    return walkIn(key);
  }

  // Play at floor entry, before either a scripted fight or a map battle.
  // Loading an existing floor never calls this hook.
  function encounter(s,staged=false){
    const {zone,depth,revisit}=s.run;
    if(zone===16&&depth===2){
      if(revisit||has(s,"cavernPit"))return [];
      give(s,"cavernPit");
      return scene(s,"cavernPit",staged);
    }
    if(zone>=75&&depth===Rescue.floorCount(zone)&&Rescue.floor.guards.length)return scene(s,"encounterMaze",staged);
    if(zone===53&&depth===15)return scene(s,revisit?"empty53":"rescueSmeargle",staged);
    if(zone===62&&depth===99)return scene(s,has(s,"Celebi")?"empty62":"encounter62",staged);
    const key=zone===27?"27-"+depth:String(zone);
    if(!RescueScenes["encounter"+key])return [];
    if(!Rescue.floor.guards.length){
      if(!revisit||depth!==Rescue.zones[zone].floors.length)return [];
      return scene(s,"empty"+key,staged);
    }
    const faced="faced "+key;
    const variant=revisit?"rematch":has(s,faced)?"retry":"encounter";
    if(!revisit&&RescueScenes["retry"+key])give(s,faced);
    return scene(s,(RescueScenes[variant+key]?variant:"encounter")+key,staged);
  }
  const visitorSpecies={Dugtrio:"Dugtrio","Team Meanies":"Gengar",Caterpie:"Caterpie",
      Fugitives:"Gengar","Rescue party":"Shiftry",
      Underground:"Blastoise",Medicham:"Medicham",Lombre:"Lombre",
      "Clear Wing":"Spinda",Shiftry:"Shiftry","Kecleon robbery":"Kecleon",Alakazam:"Alakazam",
      "Legendary Island":"Zapdos","Meteor report":"Blastoise","Western expedition":"Charizard",
      "Freeze rumor":"Medicham",Escort:"Gengar","Murky escort":"Gengar","Relic rumor":"Lombre","Smeargle joined":"Smeargle",Gardevoir:"Gardevoir",Farewell:"Spinda"};
  // GETOUT_S07E01A advances the scenario even on a failed outing.
  // Square group 50 and pond group 4 share eleven conversation flags.
  function relicNews(s){
    return has(s,"Relic mail")&&!done(s,27)&&(!has(s,"Relic outing")||
      !has(s,"Relic rumor")||!has(s,"Shiftry")||!has(s,"greeted local3-4-0")||
      D.square[50].some(([,k])=>!has(s,"greeted "+k)));
  }
  function heard(s,key){
    if(key==="isChansey")give(s,"Chansey greeting");
    if(key==="seaside1")give(s,"Dugtrio returned");
    if(key==="seaside22")give(s,"Dugtrio left");
    if(key==="local3-4-0"||key.startsWith("square50-"))give(s,"greeted "+key);
  }
  // Optional conversations never consume the story visitor or award progress.
  function squareTalk(s){
    const c=id=>done(s,id),h=key=>has(s,key);
    let group;
    if(c(17))group=h("Luminous Cave")?1:38;
    else if(c(15))group=h("faced 18")?36:35;
    else if(h("Underground"))group=h("cavernPit")?30:29;
    else if(h("Rescue party"))group=27;
    else if(c(42)||h("Punish bad Mankey"))group=25;
    else if(c(13))group=24;
    else if(c(7))group=18;
    else if(c(5))group=15;
    else if(c(4))group=14;
    else if(c(3))group=13;
    else if(h("friends"))group=11;
    else if(c(1))group=8;
    else group=7;
    const entries=D.square[group].slice();
    if(h("friends")&&!c(4))entries.push(...D.square[12]);
    if(spindaReady(s)&&!h("Clear Wing"))entries.push(...D.square[42]);
    if(relicNews(s))entries.push(...D.square[50]);
    if(h("Clear Wing")&&!h("Farewell"))entries.push(...D.square[44]);
    return entries;
  }
  function shopGreeting(s,name){
    const shop=name==="PurpleKecleon"?"Purple Kecleon":name;
    const key=squareTalk(s).findLast(row=>row[0]===shop)?.[1];
    if(!key||has(s,"greeted "+key))return;
    // The Magma Cavern return and first visit share EVENT_M01E09A_8N.
    if(has(s,"greeted "+key.replace(/30(?=-|$)/,"29")))return;
    return key;
  }
  function officeTalk(s){
    const c=id=>done(s,id),h=k=>has(s,k);
    if(c(17)){
      if(!h("Luminous Cave"))return [0,1,2,3,4].map(i=>"local4-28-"+i);
      const entries=h("Dugtrio returned")?["local4-1-9","local4-1-10"]:["seaside1"];
      entries.push("local4-1-1","local4-1-2",h("Sky Blue Plains")?"constrictor":"skyBlueHint");
      const leader=RescueFriends.speciesName(RescueFriends.leader(s));
      if(!relicNews(s))entries.push(h("Chansey greeting")?"happyChansey":leader==="Chansey"?"isChansey":
        RescueFriends.members(s).some(n=>RescueFriends.speciesName(n)==="Chansey")?"metChansey":"rareChansey");
      if(h("Ekans day")&&!h("Wish Stone"))entries.push("local4-6-0");
      if(h("Gengar missing")&&!h("Escort"))entries.push("local4-10-0","local4-10-1");
      return entries;
    }
    if(c(15))return [0,1,2].map(i=>"local4-"+(h("faced 18")?26:25)+"-"+i);
    if(h("Underground"))return ["local4-23-0"];
    if(h("Rescue party"))return [h("Dugtrio left")?"waitingDiglett":"seaside22"];
    if(c(42))return ["seaside21"];
    if(h("Punish bad Mankey"))return ["seaside20"];
    if(c(13))return ["seaside19"];
    if(c(5))return c(7)?["swim"]:["swim","jobTip"];
    if(c(4))return ["seaside16"];
    return c(3)?["local4-16-0","seaside16"]:[];
  }
  function dojoOpen(s){
    return has(s,"friends")||done(s,3)||done(s,17);
  }
  function dojoSpeech(s,index,maze){
    return scene(s,"dojo"+(index+(fleeing(s)?10:0)),false,[maze]);
  }
  // EVENT_DIVIDE_NEXT_DAY checks SUB3, SUB5, then SUB6 and stops
  // after starting a single event. Preserve the selection on save/reload.
  const mornings=["Meteor report","Western expedition","Kecleon robbery"];
  function pendingMorning(s){
    if(!s.baseMorning||s.postgamePending||s.run)return;
    return at(s,"visitor").find(e=>e.key===s.baseMorning)?.key;
  }
  const firstMail=s=>done(s,0)&&!done(s,1)&&!done(s,17)&&!has(s,"First request");
  function yardGuests(s){
    const keys=["Dugtrio","Team Meanies","Caterpie","Medicham","Escort","Murky escort"];
    return at(s,"visitor").filter(e=>keys.includes(e.key));
  }
  function baseTalk(s){
    const h=k=>has(s,k),c=id=>done(s,id);
    if(h("Murky escort")&&!c(40))return ["local101-90-0"];
    if(h("9-Tail Crest")&&!h("Murky escort"))return ["local101-88-1"];
    if(h("Escort")&&!h("9-Tail Crest"))return ["local101-87-0"];
    if(h("Wish Stone")&&!h("Gengar missing"))return ["local101-84-1","local101-84-2"];
    if(c(42)&&!h("base"))return ["local101-77-3","local101-77-4"];
    if(c(3)&&!c(4))return ["local101-37-0"];
    if(h("Caterpie")&&!c(3))return ["local101-32-0"];
    return [];
  }
  function pondTalk(s,site){
    if(site!=="Whiscash"&&site!=="pondVisitor")return;
    const elder=site==="Whiscash";
    if(!done(s,7)&&!done(s,13)&&!done(s,17)){
      const group=done(s,4)?15:done(s,3)?14:has(s,"Caterpie")?13:done(s,2)?12:done(s,1)?11:10;
      if(elder||[12,14,15].includes(group))return "local3-"+group+"-"+(elder?0:1);
    }
    if(done(s,7)&&!done(s,13)&&!done(s,17)&&!elder)return "local3-16-1";
    if(done(s,13)&&!done(s,15)&&!done(s,17)){
      if(has(s,"Underground"))return elder?"united":"cavernNews";
      if(has(s,"Rescue party"))return elder?"resolve":"takeCare";
      if(done(s,42))return elder?"afterQuake":"scared";
      if(has(s,"Punish bad Mankey"))return elder?"quake":"silk";
      return elder?"local3-20-0":"cleared";
    }
    if(done(s,15)&&!done(s,17))return elder?(has(s,"faced 18")?"clouds":"starWarning"):has(s,"faced 18")?"local3-27-1":"skySupport";
    if(has(s,"Luminous Cave")&&!has(s,"Team formation"))return elder?"evolveAdvice":"evolveFriends";
    if(done(s,17)&&has(s,"Team formation")){
      if(!elder)return "local3-1-0";
      if(relicNews(s))return "local3-4-0";
      if(has(s,"Dive")&&!done(s,19))return "lostDive";
      return done(s,19)?"young":"local3-1-2";
    }
    if(elder&&has(s,"Whiscash"))return "retell";
  }
  // T01P02A group 9 returns Ekans to the bank in scenario 51/6.
  const ekansWaiting=s=>has(s,"Ekans")&&!has(s,"Ekans day")&&!has(s,"Save Medicham");
  // Keep conversations between two speakers intact. Separate independent
  // replies on the same bank so one visitor never reads another's lines.
  function pondLocals(s){
    const key=pondTalk(s,"pondVisitor");
    if(!key)return [];
    if(key==="local3-14-1")return [key,"local3-14-2"];
    if(key==="local3-16-1")return [key,"local3-16-2"];
    if(key==="local3-27-1")return [key,"local3-27-2","local3-27-3"];
    if(key==="evolveFriends")return ["evolveChild","evolveMetapod","local3-30-2","local3-30-3"];
    if(["cleared","silk","scared","takeCare","cavernNews","skySupport"].includes(key))
      return key==="skySupport"?[key+"Child",key+"Mother",key+"Metapod"]:[key+"Child",key+"Metapod"];
    return [key];
  }
  function escort(s,id){
    if(id===13)return has(s,"Escort")&&!has(s,"9-Tail Crest");
    return id===40&&has(s,"Murky escort")&&!done(s,40);
  }
  // Each entry is a one-time conversation or a notice-board mission.
  function events(s,staged=false){
    const hints={"Gengar missing":"Talk to Team Meanies in the Square tomorrow.","Freeze rumor":"Check for Gengar tomorrow.",Pond:"Return to the pond tomorrow.","Pond plan":"Return to the pond tomorrow.",
      Ekans:"Check the bulletin board tomorrow.","Save Medicham":"Reach Wish Cave B20F.",
      "Relic mail":"Ask Lombre in Pokémon Square about the ruins.",friends:"Friend Areas and the first dojo mazes are open.",
      "Team Meanies":"More dojo mazes are open.",Dive:"Solar Cave is also open.",
      Underground:"Go to Magma Cavern to rescue Alakazam's team.",Escort:"Take Gengar to the peak of Mt. Freeze."};
    const list=[],h=k=>has(s,k),c=i=>done(s,i);
    function offer(key,label){
      if(h(key))return;
      list.push({key,label,get lines(){
        if(key==="Farewell"&&RescueFriends.speciesName(RescueFriends.leader(s))==="Ho-Oh")
          return scene(s,"FarewellHoOh",staged);
        if(key==="Clear Wing")return [...scene(s,"spindaArrival",staged),...scene(s,key,staged)];
        if(key==="Underground")return [...scene(s,key,staged),...scene(s,"beforeMagma",staged),hints[key]];
        if(key==="Dive"){
          const lines=scene(s,key,staged);
          // Resolve the gift during the conversation. Browsing the event
          // list must never add items. Existing HMs stay where they are.
          const gift={key:"diveGift",index:0,beat:D.beats.diveGift[0],text:"Received HM Dive!",
            claim(){
              if(RescueItems.owned(s,231))return false;
              const where=RescueBag.reward(s,231,1);
              if(where==="storage")this.text="Your Toolbox is full. HM Dive was sent to storage.";
              return where!=="full";
            }};
          lines.splice(12,0,staged?gift:gift.text);
          return [...lines,hints[key]];
        }
        if(key==="Fugitives"){
          const farewell=scene(s,"departure",staged);
          const replies=["local101-53-2","local101-53-5"].flatMap(k=>scene(s,k,staged));
          // Both friends call out before the partner's final reply.
          const at=staged?farewell.findIndex(line=>line.index===25):25;
          if(staged){
            // The friends call after the team starts walking away. The
            // response can have a different page count for each partner.
            replies[0].beat=farewell[at].beat;
            farewell[at].beat=null;
            farewell.splice(farewell.findIndex(page=>page.card!=null),0,
              {silent:true,beat:D.beats.departure.departure});
          }
          farewell.splice(at,0,...replies);
          return [...scene(s,key,staged),...farewell,...scene(s,"lapisArrival",staged)];
        }
        return [...scene(s,key,staged),...(hints[key]?[hints[key]]:[])];
      }});
    }
    if(c(1)&&s.jobs[1]>=checks.Dugtrio&&!c(2))offer("Dugtrio","Dugtrio");
    if(c(2)){
      offer("friends","Wigglytuff");
      if(h("friends")&&s.jobs[2]>=checks["Team Meanies"]&&!c(3))offer("Team Meanies","Missing mail");
      if(h("Team Meanies")&&s.jobs[2]>=checks["Team Meanies"]+checks.Caterpie&&!c(3))offer("Caterpie","Caterpie");
    }
    if(c(7)&&!c(8)){
      offer("Whiscash","Whiscash Pond");
      if(h("Whiscash"))offer("Fugitives","Gengar's claim");
    }
    if(c(13)&&!c(42)&&s.jobs[13]>=checks["Punish bad Mankey"])offer("Punish bad Mankey","Wynaut's job");
    if(c(42)&&!c(15)){
      if(!h("base")&&(h("Chestnuts")||RescueBag.amount(s,D.construction.item)))offer("base","Give Chestnut");
      if(s.jobs[42]>=checks["Rescue party"])offer("Rescue party","Square meeting");
      if(h("Rescue party")&&s.jobs[42]>=checks["Rescue party"]+checks.Underground&&h("base"))offer("Underground","Rescue Team ACT");
    }
    if(h("Smeargle waiting"))offer("Smeargle joined","Smeargle");
    if(h("base")&&h("Sky Blue Plains"))offer("Smeargle","Smeargle's plea");
    if(c(17)){
      offer("Medicham","Medicham");
      if(h("Medicham"))offer("Lombre","Lombre");
      if(h("Lombre"))offer("Dive","Whiscash Pond");
      if(spindaReady(s))offer("Clear Wing","Spinda");
      if(c(19)){
        offer("Relic mail","Pokémon News");
        if(h("Relic mail"))offer("Relic rumor","Lombre's rumor");
        if(h("Relic rumor"))offer("Shiftry","Shiftry");
      }
      if(h("Robbery ready")||hmAvailable(s,226)&&h("Southern Island"))offer("Kecleon robbery","Kecleon's alarm");
      if(c(28)&&c(19)&&Object.values(birds).every(h)){
        offer("Alakazam","Alakazam");
        if(h("Alakazam"))offer("Legendary Island","Legendary Island");
      }
      if(h("Lugia"))offer("Meteor report","Blastoise & Xatu");
      if(h("Ho-Oh"))offer("Western expedition","Charizard returns");
      // SUB8 starts only after the Dive handoff, or a later Stormy Sea phase.
      if(!plains(s)&&(h("Dive")||c(19)||h("Pond"))){
        offer("Pond","Whiscash Pond");
        if(h("Pond day"))offer("Pond plan","Medicham & Ekans");
        if(h("Plan day"))offer("Ekans","Whiscash Pond");
        if(h("Ekans day"))offer("Save Medicham","Medicham's SOS");
      }
      if(c(19)&&h("Wish Stone"))offer("Gengar missing","Team Meanies");
      if(h("Gengar day"))offer("Freeze rumor","Medicham & Ekans");
      if(h("Freeze day"))offer("Escort","Gengar");
      if(h("9-Tail Crest")&&!c(40))offer("Murky escort","Gengar");
      if(c(40))offer("Gardevoir","Gardevoir");
      if(c(60))offer("Farewell","Spinda's farewell");
    }
    return list;
  }
  function wishHint(s){
    if(done(s,40)){
      if(has(s,"Gardevoir"))return "";
      const area=RescueFriends.home("Gardevoir");
      if(RescueFriends.members(s).filter(n=>RescueFriends.home(n)===area).length>=area.capacity)
        return "Make room in "+area.name+", then talk to Gardevoir in Pokémon Square.";
      return "Talk to Gardevoir beside Butterfree in Pokémon Square to invite her to the team.";
    }
    if(!has(s,"Gengar missing")&&!done(s,26)){
      const stone=s.storage?.[54]?"Withdraw the Wish Stone from storage.":"If you lost the stone, check B50F.";
      return "Bring a Wish Stone to Jirachi on Wish Cave B99F. "+stone;
    }
    if(!has(s,"Gengar missing")&&!has(s,"Jirachi")&&!s.departedLegends?.includes("Jirachi"))
      return area(s,"Mt. Moonview")||"Return to Wish Cave B99F to recruit Jirachi. Decline recruitment to make another wish with a Wish Stone.";
    if(!has(s,"Gengar missing"))return clear(s,19)||need(s,"Gengar missing");
    if(!has(s,"Gengar day"))return "Finish an outing, then talk to Medicham or Ekans in Pokémon Square.";
    if(has(s,"Freeze rumor")&&!has(s,"Freeze day"))return "Finish an outing, then meet Gengar outside the rescue team base.";
    return need(s,"Freeze rumor")||need(s,"Escort")||(!has(s,"9-Tail Crest")?"Escort Gengar up Mt. Freeze.":
      need(s,"Murky escort")||"Escort Gengar through Murky Cave.");
  }
  // This is a suggested route. The pond story is independent of Mewtwo.
  function afterWestern(s){
    if(!has(s,"Mewtwo")&&!s.departedLegends?.includes("Mewtwo"))
      return area(s,"Cryptic Cave")||"Return to Western Cave B99F to recruit Mewtwo. Leave one size star free.";
    if(has(s,"Wish Stone")||done(s,40))return wishHint(s);
    if(!has(s,"Sky Blue Plains")){
      // A full mailbox never rerolls. Only one Friend Area job can be
      // pending across the mailbox and accepted list at a time.
      const job=s.missions?.list?.find(j=>j.area);
      if(job?.area==="Sky Blue Plains")
        return job.active?"Complete the job at "+RescueMissions.place(job)+" for Sky Blue Plains.":
          "Activate the Sky Blue Plains job in your Job List ("+RescueMissions.place(job)+").";
      if(job)return "Finish the "+job.area+" job to allow a Sky Blue Plains reward in the mail.";
      const mail=s.missions?.mail||[];
      if(!mail.some(j=>j.area==="Sky Blue Plains")&&(mail.length+(s.records?.inbox.length||0)>=4||mail.some(j=>j.area)))
        return "Make room for Sky Blue Plains mail. Store newspapers, accept requests or discard old letters. Then finish an outing.";
      return plains(s);
    }
    for(const key of ["Pond","Pond plan","Ekans"]){
      if(!has(s,key))return need(s,key);
      if(!has(s,tomorrow[key]))return key==="Ekans"?"Check the bulletin board tomorrow.":"Return to Whiscash Pond tomorrow.";
    }
    return need(s,"Save Medicham")||lock(s,26)||"Rescue Medicham on Wish Cave B20F.";
  }
  function optionalRoutes(s){
    if(!done(s,62))return lock(s,62)||"Explore Purity Forest alone at Lv. 1. Store your items and money before leaving.";
    if(!has(s,"Celebi"))return "Return to Purity Forest 99F for another chance to invite Celebi.";
    if(!done(s,58))return lock(s,58)||"Climb Joyous Tower to 99F. You can bring items, but store your money before leaving.";
    if(!done(s,53))return lock(s,53)||"Find Smeargle in Howling Forest on 15F.";
    const ids=[31,32,33,38,41,56,57,59,43,44,45,46].filter(id=>!done(s,id));
    const open=ids.find(id=>!lock(s,id));
    if(open)return "Explore "+Rescue.zones[open].name+".";
    if(ids.length)return lock(s,ids[0]);
    return "Check the bulletin board for rescue jobs or visit the Makuhita Dojo.";
  }
  function objective(s){
    const id=route.find(i=>!done(s,i));
    if(id===undefined){
      // The escort quest can be played before the optional legendary rematches.
      if((has(s,"Gengar missing")||done(s,40))&&!has(s,"Gardevoir"))return wishHint(s);
      // A request accepted at the Post Office can precede legendary rematches.
      if(has(s,"Smeargle waiting"))return "Make room in Sky Blue Plains and speak to Smeargle in Pokémon Square.";
      if(done(s,23)&&has(s,"Smeargle")&&!done(s,53))return lock(s,53)||"Find Smeargle in Howling Forest on 15F.";
      if(!has(s,"Luminous Cave"))return "Visit Whiscash Pond north of Pokémon Square.";
      if(!has(s,"Team formation"))return "Return to the rescue team base to discuss choosing a leader.";
      if(!done(s,19))return lock(s,19)||"Explore Stormy Sea.";
      if(!done(s,27))return lock(s,27)||"Explore the Buried Relic southeast of Pokémon Square.";
      if(!done(s,29))return lock(s,29)||"Track the thief to Northern Range 25F.";
      if(!done(s,28))return lock(s,28)||"Rescue Latias on Pitfall Valley B25F.";
      if(!done(s,20))return lock(s,20)||"Find Lugia on Silver Trench B99F. Leave four size stars free to recruit it.";
      if(!has(s,"Lugia"))return lock(s,20)||"Return to Silver Trench B99F to recruit Lugia.";
      if(!has(s,"Meteor report"))return need(s,"Meteor report");
      if(!done(s,21))return "Enter Meteor Cave alone with at most three bag items. Defeat each mirage to reveal the stairs to B20F.";
      if(!has(s,"Deoxys"))return "Return to Meteor Cave B20F for another chance to recruit Deoxys.";
      if(!has(s,"Clear Wing"))return "Talk to Spinda in Pokémon Square about the Clear Wing.";
      if(!has(s,"Red Hill"))return "Take the Clear Wing to Xatu on Great Canyon 12F.";
      for(const [zone,wing] of [[34,"Clear Wing"],[37,wings[34]],[35,wings[37]],[60,wings[35]]])
        if(!done(s,zone))return lock(s,zone)||"Take the "+wing+" to "+Rescue.zones[zone].name+" "+Rescue.floorCount(zone)+"F.";
      if(!has(s,"Farewell")&&(!has(s,"Ho-Oh")||has(s,"Western expedition")))
        return "Tell Spinda in Pokémon Square about Ho-Oh.";
      if(!done(s,23))return lock(s,23)||"Find Mewtwo on Western Cave B99F.";
      return afterWestern(s)||optionalRoutes(s);
    }
    if(id===15&&!has(s,"base")){
      if(has(s,"Chestnuts")||RescueBag.amount(s,D.construction.item))return "Give Mankey a Chestnut at the base.";
      return "Find "+(has(s,"first Chestnut")?"one more Chestnut":"two Chestnuts")+" on Uproar Forest B9F for the Mankey.";
    }
    return lock(s,id)||"Next stop: "+Rescue.zones[id].name+".";
  }
  function jobs(s){
    if(!done(s,1))return [];
    const options=["Poké"];
    if(has(s,"friends"))options.push(...rewards.filter(k=>!has(s,k)&&(k===rewards[0]||done(s,17))));
    return options;
  }
  // CLEAR_COUNT restarts at phase changes. Retain cumulative save values
  // while preventing excess jobs from skipping the next waiting period.
  function advance(s,key){
    if(s.baseMorning===key)delete s.baseMorning;
    if(has(s,key))return;
    if(key==="friends")s.jobs[2]=0;
    if(key==="Team Meanies")s.jobs[2]=checks[key];
    if(key==="Rescue party")s.jobs[42]=checks[key];
    give(s,key);
  }
  function credit(s){
    const stage=[42,13,2,1].find(id=>done(s,id));
    if(stage!==undefined)s.jobs[stage]++;
  }
  // These transitions are checked by EVENT_DIVIDE_NEXT_DAY, independently
  // of the number of thank-you letters received during an outing.
  const tomorrow={Pond:"Pond day","Pond plan":"Plan day",Ekans:"Ekans day",
    "Gengar missing":"Gengar day","Freeze rumor":"Freeze day"};
  function nextDay(s){
    if(s.records)s.records.squareGuest=null;
    if(done(s,17)){
      if(hmAvailable(s,231))give(s,"Solar Cave open");
      if(hmAvailable(s,226)){
        give(s,"Spinda arrived");
        if(has(s,"Southern Island"))give(s,"Robbery ready");
      }
      const eligible=events(s);
      s.baseMorning=mornings.find(key=>eligible.some(e=>e.key===key));
      if(!s.baseMorning)delete s.baseMorning;
    }
    if(s.flagPending){
      const next=((s.flagKind||0)+1)%16;
      if(next)s.flagKind=next;
      else delete s.flagKind;
      delete s.flagPending;
    }
    for(const key of Object.keys(D.days))if(has(s,key))give(s,tomorrow[key]);
  }
  // Preserve a request already accepted on a pre-mission save.
  function finishJob(s,reward){
    credit(s);
    if(reward!=="Poké"&&reward!=="Marill")give(s,reward);
    RescueBag.credit(s,reward==="Poké"?500:100);
    s.rescues++;
    if(s.run)RescueFriends.settle(s);
    delete s.request;
    Rescue.endRun(s);
    return [reward==="Poké"?"Job complete! Earned 500 Poké.":reward==="Marill"?
      "Marill made it home safely!":"Received the Friend Area "+reward+"!",objective(s)];
  }
  function relicItems(s){
    return RescueItems.relics.filter(id=>RescueItems.carried(s,id)).map(RescueItems.label);
  }
  function assemble(s,staged=false){
    const ids=Object.values(RescueItems.parts);
    if(!s.run||!ids.every(id=>RescueBag.amount(s,id)))return;
    for(const id of ids)RescueItems.consume(s,id);
    RescueItems.receive(s,122);
    give(s,"Music Box");
    return scene(s,"musicBox",staged);
  }
  function floorEvent(s,{zone,depth},staged=false){
    const id=zone===27&&RescueItems.parts[depth];
    if(id){
      const item=RescueItems.label(id);
      if(RescueItems.carried(s,id)||RescueItems.carried(s,122))return;
      const guard=Object.keys(RescueRules.bosses).find(n=>RescueRules.bosses[n].zone===zone&&RescueRules.bosses[n].from===depth);
      if(s.run?.pending?.includes(guard))return;
      if(!RescueBag.fits(s,id))return null;
      RescueItems.receive(s,id);
      give(s,item);
      const lines=scene(s,"part"+depth,staged);
      lines.push(...(assemble(s,staged)||[]));
      return lines;
    }
    if(zone===26&&depth===20&&!done(s,26)&&!has(s,"Wish Stone")){
      give(s,"Wish Stone");return scene(s,"rescueMedicham",staged);
    }
  }
  const guidance={
    1:"Head east from the square to the Post Office and take rescue jobs from the board outside.",
    2:"Visit Wigglytuff for Friend Areas.",
    7:"Whiscash has a legend to tell at the pond.",
    11:"The truth awaits on Mt. Freeze.",
    13:"Rescue jobs are waiting at the Post Office.",
    42:"Mankey: No more work until we get two more Chestnuts! Look on B9F of Uproar Forest.",
    19:"The sea calms. Check the mailbox at your base for news of an ancient ruin.",
    40:"Meet Gardevoir in Pokémon Square."
  };
  function finish(s,id,first,run,staged=false){
    const loot=[];
    if(first&&RescueScenePayments[id]){
      const paid=RescueBag.credit(s,RescueScenePayments[id]);
      loot.push("Received "+paid+" Poké!");
    }
    if(first)for(const item of RescueSceneRewards[id]||[]){
      const result=RescueBag.reward(s,item,1);
      if(result==="full"){
        if(run)(run.overflow??=[]).push([item,1]);
        else loot.push("No room for "+RescueItems.label(item)+"!");
      }else loot.push("Received "+RescueItems.label(item)+(result==="storage"?" (sent to storage)":"")+"!");
    }
    const key=id===47&&fleeing(s)&&!done(s,8)?"rockLapis":
      id===48?(done(s,11)?"snowFreeze":"snowForest"):id;
    const lines=(first||id===47||id===48)&&id!==17?scene(s,key,staged):[];
    // Show the rescue payment with the client, before the farewell or dream.
    // Partner voices can expand into multiple pages, so use the script index.
    if(first&&loot.length&&[0,1,2].includes(id)){
      const after=[17,5,38][id];
      const at=lines.findIndex(page=>staged?page.index===after:page===RescueScenes[id][after]);
      if(at>=0){
        const client=lines[at];
        const receipts=loot.splice(0).map(text=>staged?
          {key:id,index:null,text,beat:[client.beat[0],client.beat[1],[]]}:text);
        lines.splice(at+1,0,...receipts);
      }
    }
    // Gengar hands over the Mobile Scarf before saying goodbye at the base.
    if(first&&id===40&&loot.length){
      const goodbye=lines[44],text=loot.shift();
      lines.splice(44,0,staged?{...goodbye,text,speech:undefined,index:null}:text);
      if(staged)lines[45]={...goodbye,beat:[goodbye.beat[0],0,[]]};
    }
    if(first&&id===29)lines.unshift(...scene(s,"fallenLatios",staged));
    if(first&&id===28)lines.unshift(...scene(s,"rescueLatias",staged));
    if(first&&guidance[id])lines.push(guidance[id]);
    if(id===23||id===26){
      const hint=id===26?wishHint(s):afterWestern(s);
      if(hint)lines.push(hint);
    }
    if(first&&id===60)lines.push("Tell Spinda in Pokémon Square about Ho-Oh.",need(s,"Ho-Oh"));
    if(first&&wings[id])give(s,wings[id]);
    if(first&&id===40)give(s,"Murky escort");
    if(first&&id===15){
      give(s,"Teleport Gem");
      lines.push(...scene(s,"homecoming",staged),...scene(s,"star",staged),...scene(s,"dream",staged),...scene(s,"gem",staged),"Take the Teleport Gem to Sky Tower!");
    }
    if(id===7&&has(s,"Clear Wing")&&!has(s,"Red Hill")){
      give(s,"Red Hill");lines.push(...scene(s,"Red Hill",staged));
    }
    if(id===13&&has(s,"Escort")&&!has(s,"9-Tail Crest")){
      give(s,"9-Tail Crest");lines.push(...scene(s,"9-Tail Crest",staged),...scene(s,"freezeReturn",staged),
        "Talk to Gengar outside the rescue team base before leaving for Murky Cave.");
    }
    if(id===53){
      if(first&&!has(s,"Smeargle waiting")&&!has(s,"Smeargle rescued")&&!has(s,"Smeargle joined"))recruitGift(s,"Smeargle");
      give(s,"Smeargle rescued");
      if(first&&has(s,"Smeargle waiting"))lines.splice(37,2,...scene(s,"smeargleFull",staged));
    }
    if(id===28)for(const name of ["Latias","Latios"]){
      if(!has(s,name))RescueRecords.join(s);
      give(s,name);
    }
    if(id===62&&run?.celebiAccepted&&!has(s,"Celebi")){
      give(s,"Celebi");
      RescueRecords.join(s);
    }
    return [...lines,...loot];
  }
  return {gifts,displayName,heroName,partnerName,teamName,teamNameLimit,advance,relicNews,heard,visitorSpecies,squareTalk,shopGreeting,officeTalk,ekansWaiting,pondLocals,dojoOpen,dojoSpeech,baseTalk,firstMail,pendingMorning,yardGuests,pondTalk,talkKind,nextDay,approach,encounter,escort,scene,load,has,give,at,site,fleeing,campRoute,ordinary,setback,shop,events,jobs,credit,finishJob,objective,lock,assemble,relicItems,floorEvent,finish};
})();
