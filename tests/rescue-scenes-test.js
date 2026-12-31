"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,S=RescueStory,F=RescueFriends,B=RescueBag;
const clone=s=>R.load(JSON.parse(JSON.stringify(s)));
const team=()=>R.load({hero:"Pikachu",partner:"Charmander"});
const s=team();
for(const key of Object.keys(RescueScenes)){
  const lines=S.scene(s,key);
  assert(lines.length,key);
  for(const line of lines){
    assert(line.trim(),key);
    assert(!/[@#$~]|undefined|(?:^| )-[:.,!?]/.test(line),key+" "+line);
  }
}
// Save on both sides of each CLEAR_COUNT threshold. Excess credit before
// meeting Team Meanies or the rescue party cannot bypass the next event.
for(const [id,key,prior] of [[1,"Dugtrio"],[2,"Team Meanies","friends"],[2,"Caterpie","Team Meanies"],
    [13,"Punish bad Mankey"],[42,"Rescue party"],[42,"Underground","Rescue party"]]){
  const t=R.load({cleared:[id],story:["base"]});
  if(prior){
    t.jobs[id]=99;
    S.advance(t,prior);
  }
  const offered=()=>S.events(clone(t)).some(e=>e.key===key);
  for(let i=0;i<RescueDirection.checks[key];i++){
    assert(!offered(),key);
    S.credit(t);
  }
  assert(offered(),key);
  S.advance(t,key);
  assert(!offered(),key);
}
// Departure history is separate from boss retries and survives a save.
for(const id of [1,2,3,4,5,7]){
  const t=team(),first=S.approach(t,id,true);
  assert.equal(first[0].key,"entry"+id);
  assert(first.every(line=>line.beat||line.text.startsWith(t.partner+": ")));
  if([1,2,4,7].includes(id))assert(first.some(line=>line.text.includes(R.floorCount(id)+"F")));
  const retry=clone(t);
  assert.deepEqual(S.approach(retry,id),id===4?[]:S.scene(t,"return"+id));
  assert(!S.has(retry,"faced "+id));
  retry.cleared.push(id);
  assert.deepEqual(S.approach(retry,id),[]);
}
assert.deepEqual(S.approach(s,0),[]);
{
  const t=team();
  const keys=result=>S.ordinary(t,result,true).filter(p=>!p.silent).map(p=>p.key);
  assert.deepEqual(keys("success"),["ordinaryEvening","ordinaryEvening","nextMorning","ordinaryMorning"]);
  assert.deepEqual(keys("failure"),["nextMorning","ordinaryLoss","ordinaryLoss"]);
  assert.deepEqual(keys("escape"),["nextMorning","ordinaryMorning"]);
  t.cleared.push(17);
  S.give(t,"Team formation");
  assert.deepEqual(keys("success"),["soloEvening","nextMorning"]);
  assert.deepEqual(keys("failure"),["nextMorning"]);
  S.give(t,"Lugia");S.nextDay(t);
  assert.deepEqual(keys("success"),["soloEvening"]);
  assert.deepEqual(keys("failure"),[]);
}
for(const partner of ["Squirtle","Charmander","Chikorita"]){
  for(const [zone,group] of [[1,21],[2,27],[3,33],[4,38],[5,42],[6,42],[7,44]]){
    const id=R.entrance(zone),state=R.load({hero:"Pikachu",partner});
    const pages=S.setback(state,zone,true);
    assert.equal(pages[0].beat[0],"101/"+group);
    assert(pages.every(p=>p.text.startsWith(partner+": ")));
    if(id===1){
      assert.match(pages[1].text,/Magnemite/);
      assert(!S.firstMail({...state,cleared:[0]}));
    }
    const retry=clone(state);
    assert.deepEqual(S.approach(retry,id),id===4?[]:S.scene(state,"return"+id));
    retry.cleared.push(id);
    assert.deepEqual(S.setback(retry,zone),[]);
  }
  for(const id of [15,17]){
    const state=R.load({hero:"Pikachu",partner});
    const first=S.approach(state,id,true);
    assert.deepEqual([...new Set(first.map(p=>p.key).filter(Boolean))],id===15?
      ["magmaMorning","entry15"]:["towerFarewell","cloudArrival","towerView","entry17"]);
    assert(first.at(-1).silent);
    assert.match(first.map(p=>p.text).join(" "),id===15?/Gardevoir.*Groudon.*lava/i:/clouds.*Rayquaza/i);
    for(const zone of [id,id+1]){
      const t=clone(state);
      assert.equal(S.setback(t,zone,true)[0].key,"failed"+zone);
      assert.deepEqual(S.approach(clone(t),id),S.scene(t,"return"+id));
      t.cleared.push(id);
      assert.deepEqual(S.setback(t,zone),[]);
      assert.deepEqual(S.approach(t,id),[]);
    }
  }
}
for(const [id,flag] of [[15,"cavernPit"],[17,"towerView"]]){
  const t=team();S.give(t,flag);
  assert.deepEqual(S.approach(t,id),S.scene(t,"return"+id));
}
assert.match(S.scene(s,"wynautVisit").join(" "),/Wynaut.*Wobbuffet.*Bulletin Board/);
assert.match(S.scene(s,"Punish bad Mankey").at(-1),/Uproar Forest.*open/);
assert.deepEqual(S.approach(s,42),[]);
assert.deepEqual(S.setback(s,42),[]);
assert.match(S.scene(s,"woodsDefeat").join(" "),/Butterfree:.*Caterpie/);
assert.match(S.scene(s,"return2").join(" "),/Dugtrio:.*9F/);
assert.deepEqual(S.scene(s,"entry4",true).find(line=>line.question).question[1],["playAlong","feelFine"]);
assert.match(S.scene(s,8).join(" "),/through that cave.*gone.*mountain/);
const fugitives=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5,7],story:["Whiscash","Fugitives"]});
for(const [main,side,loop,retry] of [[8,47,"Lapis Cave","193/5"],[9,47,"Mt. Blaze","195/5"],
    [11,48,"Frosty Forest","198/6"],[13,48,"Mt. Freeze","201/5"]]){
  assert.equal(S.campRoute(fugitives),main);
  assert.equal(S.lock(fugitives,side),"");
  assert(S.finish(fugitives,side,false,{}).some(text=>text.includes(loop)));
  assert.equal(S.setback(fugitives,side,true)[0].beat[0],retry);
  assert.equal(S.setback(fugitives,main,true)[0].key,"failed"+main);
  if(main!==8)assert.equal(S.setback(fugitives,main+1,true)[0].key,"failed"+(main+1));
  if(main===11){
    S.give(fugitives,"faced 12");
    for(const id of [11,12])assert(S.setback(clone(fugitives),id).some(line=>line.includes("Articuno")));
  }
  fugitives.cleared.push(main);
}
assert.deepEqual(S.setback(fugitives,13),[]);
assert.match(S.scene(s,13).join(" "),/finally.*crush you.*Cease this at once.*underground.*Groudon/i);
assert.match(S.scene(s,9)[0],/^Moltres:/);
assert(S.scene(s,9).some(line=>line.includes("sincerely")));
for(const partner of ["Charmander","Squirtle","Chikorita"]){
  const team=R.load({hero:"Pikachu",partner});
  const forest=S.scene(team,11);
  assert(forest[0].includes("Articuno"));
  assert(forest.indexOf("Absol joined the team!")>0);
  const peak=S.scene(team,13,true).map(entry=>entry.text);
  const cleared=peak.findIndex(line=>line.includes("It is not you."));
  assert(cleared>=0);
  assert(peak.slice(cleared+1).some(line=>line.startsWith("Alakazam: You are to be commended")));
}
assert(S.scene(s,47).some(line=>line.includes("Mt. Blaze")));
assert.deepEqual(S.finish(s,47,false,{}),S.scene(s,47));
assert(S.scene(s,"awake").some(line=>line.includes("turned into a Pikachu")));
assert(S.scene(s,"Whiscash").some(line=>line.startsWith("Whiscash:")&&line.includes("Ninetales")));
assert(S.scene(s,"farewell").some(line=>line.startsWith("Charmander: Pikachu!!!")));
assert.deepEqual(RescueSceneRewards,{0:[55,66,63],1:[58,63],2:[20,73],40:[9]});
for(const [key,items] of Object.entries(RescueSceneRewards)){
  const state=team();
  const initial=state.money;
  S.finish(state,+key,true,{});
  const loaded=clone(state);
  S.finish(loaded,+key,false,{});
  assert.equal(loaded.money-initial,[1,2].includes(+key)?500:0);
  for(const id of items)assert.equal(B.amount(loaded,id),1,RescueItems.label(id));
}
for(const id of [0,1,2])for(const staged of [true,false]){
  const pages=S.finish(team(),id,true,{},staged);
  const lines=pages.map(page=>staged?page.text:page);
  const at=lines.findIndex(text=>text.includes(["token of our thanks","YOU ARE OUR HERO","Dugtrio: Farewell!"][id]));
  assert(at>=0);
  const first=at+1+Number(id>0);
  if(id)assert.equal(lines[at+1],"Received 500 Poké!");
  for(const [i,item] of RescueSceneRewards[id].entries()){
    assert.equal(lines[first+i],"Received "+RescueItems.label(item)+"!");
    if(staged)assert.equal(pages[first+i].beat[0],pages[at].beat[0]);
  }
  assert(lines[first+RescueSceneRewards[id].length].includes(["Good-bye","......","ON OUR WAY"][id]));
}
const full=team();
full.berries=B.size;
S.finish(full,0,true,{});
for(const item of RescueSceneRewards[0])assert.equal(full.storage[item],1);
full.storage[9]=B.maxStorage;
const run={};
S.finish(full,40,true,run);
assert.deepEqual(run.overflow,[[9,1]]);
const legacy=R.load({cleared:[1,15,34,35,37,40],story:["Legendary Island","Gardevoir","Shiftry","Ekans"]});
assert(F.members(legacy).includes("Magnemite"));
for(const flag of ["Teleport Gem","Red Wing","Sunset Wing","Rainbow Wing","Murky escort","Vortex Stone","Relic rumor","Pond plan"])
  assert(S.has(legacy,flag),flag);
assert.deepEqual(clone(legacy),legacy);
const waiting=R.load({cleared:[1,2],story:["Magnemite waiting"]});
const count=waiting.records.joined;
S.give(waiting,"friends");S.give(waiting,"friends");
assert.equal(waiting.records.joined,count+1);
assert.equal(F.level(clone(waiting),"Magnemite"),7);
const escorted=R.load({cleared:[13,17],story:["Escort"]});
R.begin(escorted,13);
assert.equal(escorted.run.escort,"Gengar #9999");
assert(!F.members(escorted).includes(escorted.run.escort));
assert(!S.escort(escorted,7));
assert(!S.escort(escorted,40));
assert.equal(clone(escorted).run.escort,escorted.run.escort);
R.endRun(escorted);
assert(!S.has(escorted,"9-Tail Crest"));
assert(S.escort(escorted,13));
S.finish(escorted,13,false);
assert(!S.escort(escorted,13));
assert(S.lock(escorted,40));
S.give(escorted,"Murky escort");
assert.equal(S.lock(escorted,40),"");
assert(S.escort(escorted,40));
assert(!S.escort(R.load({cleared:[40]}),40));
console.log("Scene bindings, first-clear grants, inventory overflow, escort retries and legacy saves passed.");

// Reach each scripted boss floor without fighting through the approach.
function arrive(state,zone){
  R.begin(state,R.entrance(zone));
  Object.assign(state.run,{zone,depth:R.zones[zone].floors.length});
  R.install(state.run,state);
  return S.encounter(state);
}
for(const zone of [2,3,6,10,12,16,18,23,29,34,35,37,42,60]){
  const state=team(),id=R.entrance(zone);
  assert.deepEqual(arrive(state,zone),S.scene(state,"encounter"+zone));
  R.endRun(state);
  let retry=clone(state);
  if(RescueScenes["retry"+zone])for(let loss=0;loss<2;loss++){
    assert.deepEqual(arrive(retry,zone),S.scene(retry,"retry"+zone));
    R.fail(retry);
    retry=clone(retry);
    assert(!retry.cleared.includes(id));
  }
  state.cleared.push(id);
  if(RescueScenes["rematch"+zone]){
    assert.deepEqual(arrive(state,zone),S.scene(state,"rematch"+zone));
    const boss=R.floor.guards[0][0];
    R.endRun(state);
    S.give(state,boss);
  }
  assert.deepEqual(arrive(state,zone),S.scene(state,"empty"+zone));
  assert.equal(R.floor.guards.length,0);
}
console.log("Boss retries, rematches and empty floors passed.");

(async()=>{
  for(const cleared of [[0],[0,1],[0,1,2]]){
    const s=R.load({hero:"Pikachu",partner:"Charmander",cleared,story:["awake"]});
    const p={realms:{rescue:s}}, tours=[];
    for(let visit=0;visit<2;visit++){
      p.location={map:R.base,x:26,y:22};
      await RescueScreen.event(p,"travel",{warp:loc=>{p.location=loc;},say:pages=>tours.push(pages)});
    }
    assert.equal(tours.length,cleared.includes(2)?0:1);
    if(tours.length)assert(tours[0].some(t=>t.includes("Kecleon Shop")));
  }

  const p=Player.create("RED"),state=p.realms.rescue,area=F.home("Gardevoir");
  Object.assign(state,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,17,40],
    story:["awake","Medicham","Lombre","Dive","Wish Stone","Gengar missing","Escort","9-Tail Crest"]});
  const resident=F.species.find(n=>F.home(n)===area&&n!=="Gardevoir");
  state.recruits=Array.from({length:area.capacity},(_,i)=>i?resident+" #"+(i+1):resident);
  async function offer(yes,expected){
    const lines=[];
    await RescueScreen.event(p,"visitor",{
      confirm:async q=>{lines.push(q);return yes;},say:async v=>lines.push(...v),
      enterTeamName:async()=>"Hope"
    });
    assert.equal(lines.includes("Give a nickname to Gardevoir?"),expected==="roomReady");
    assert(lines.includes(S.scene(state,expected)[0]),expected);
  }
  await offer(true,"areaFull");
  assert(S.has(clone(state),"Gardevoir waiting"));
  await offer(false,"stillFull");
  await offer(true,"noRoom");
  assert(!F.members(state).includes("Gardevoir"));
  state.recruits.pop();
  await offer(true,"roomReady");
  assert(F.members(state).includes("Gardevoir"));
  assert(!S.has(clone(state),"Gardevoir waiting"));
  assert.equal(F.level(clone(state),"Gardevoir"),5);
  assert.equal(S.displayName(clone(state),"Gardevoir"),"Hope");
  assert(!S.at(state,"visitor").some(e=>e.key==="Gardevoir"));
  console.log("Gardevoir's full-area, retry and eventual recruitment branches passed.");
})();

// The island is a home as soon as a bird joins. Its story visit and the
// Vortex Stone wait for all three recruits and Alakazam's briefing.
{
  const t=R.load({hero:"Squirtle",partner:"Pikachu",cleared:[5,9,11,17,19,28],
    story:["friends","Team formation","Dive"]});
  const island=F.home("Zapdos");
  for(const [zone,name] of [[6,"Zapdos"],[10,"Moltres"],[12,"Articuno"]]){
    assert.match(S.lock(t,20),new RegExp(name));
    R.begin(t,zone);
    t.run.depth=R.zones[zone].floors.length;
    R.install(t.run,t);
    assert.deepEqual(S.encounter(t),S.scene(t,"rematch"+zone));
    const hit={attacker:F.leader(t),boss:true,dx:1,dy:0};
    assert(F.offer(t,name,hit,F.rate(t,name)-1));
    assert(!F.offer(t,name,hit,F.rate(t,name)));
    assert(F.accept(t,name,1));
    R.advance(t);
    assert(F.owned(t,island)&&!S.has(t,"Vortex Stone"));
    assert(!S.events(t).some(e=>e.key==="Legendary Island"));
  }
  assert.match(S.lock(t,20),/Alakazam/);
  S.advance(t,"Alakazam");
  assert.match(S.lock(t,20),/Legendary Island/);
  S.advance(t,"Legendary Island");
  const restored=clone(t);
  assert(S.has(restored,"Vortex Stone"));
  assert.deepEqual(F.residents(restored,island).sort(),["Articuno","Moltres","Zapdos"]);
  assert.equal(S.lock(restored,20),"");
  restored.leader="Pikachu";
  assert.match(S.lock(restored,20),/Water-type/);
  restored.team=["Magnemite","Absol","Squirtle"];
  assert.match(S.lock(restored,20),/Water-type/);
  restored.team=["Squirtle"];
  assert.equal(S.lock(restored,20),"");
}

// First victories transform the same wing. Rematches require the Friend Area.
{
  let t=R.load({hero:"Charmander",partner:"Squirtle",leader:"Squirtle",levels:{Squirtle:100},
    cleared:[7,17],story:["friends","Team formation","Clear Wing","Red Hill"]});
  assert.match(S.lock(t,34),/Surf/);
  S.give(t,"Surf");RescueItems.receive(t,226);
  const hit={attacker:F.leader(t),boss:true,dx:1,dy:0};
  for(const [zone,boss,wing,next] of [[34,"Entei","Red Wing",37],[37,"Raikou","Sunset Wing",35],
      [35,"Suicune","Rainbow Wing",60],[60,"Ho-Oh",null,23]]){
    assert.equal(S.lock(t,zone),"");
    assert(S.lock(t,next));
    function summit(){
      R.begin(t,zone,1);
      t.run.depth=R.floorCount(zone);
      R.install(t.run,t);
      assert.equal(R.floor.target,boss);
      return S.encounter(t);
    }
    assert.deepEqual(summit(),S.scene(t,"encounter"+zone));
    assert(!F.offer(t,boss,hit,0));
    R.endRun(t);
    assert.deepEqual(summit(),S.scene(t,(zone===60?"encounter":"retry")+zone));
    R.advance(t);
    const lines=S.finish(t,zone,true);
    if(wing){
      assert(lines.includes("Squirtle received the "+wing+"."));
      assert(S.has(t,wing));
      assert.deepEqual(S.finish(t,zone,false),[]);
    }
    t=clone(t);
    assert.deepEqual(summit(),S.scene(t,"rematch"+zone));
    const home=F.home(boss);
    assert(!F.offer(t,boss,hit,0));
    S.give(t,home.name);
    assert(F.offer(t,boss,hit,0));
    R.endRun(t);
    t.story=t.story.filter(k=>k!==home.name);
  }
  const farewell=()=>S.events(t).find(e=>e.key==="Farewell").lines;
  assert.match(S.lock(t,23),/Rainbow Peak/);
  S.give(t,"Rainbow Peak");
  assert.match(S.lock(t,23),/Mt. Faraway 40F/);
  S.give(t,"Ho-Oh");
  assert.match(S.lock(t,23),/Charizard/);
  assert.deepEqual(farewell(),S.scene(t,"Farewell"));
  t.leader="Ho-Oh";
  assert.deepEqual(farewell(),S.scene(t,"FarewellHoOh"));
  assert(farewell().some(line=>line.includes("one-and-only Ho-Oh")));
  S.advance(t,"Farewell");
  assert(!S.events(clone(t)).some(e=>e.key==="Farewell"));
}

// Western Cave needs the report, not merely a Mt. Faraway clear. The pond
// events may have begun independently, even before recruiting Mewtwo.
{
  const t=R.load({hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:100},
    cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17,19,20,21,27,28,29,34,35,36,37,60],
    story:["Team formation","Luminous Cave","Lugia","Meteor report","Deoxys","Clear Wing","Red Hill","Farewell","Ho-Oh"]});
  assert.match(S.lock(t,23),/Surf/);
  S.give(t,"Surf");RescueItems.receive(t,226);
  assert.match(S.objective(t),/Charizard/);
  S.advance(t,"Western expedition");
  assert.equal(S.lock(t,23),"");
  assert.match(S.objective(t),/B99F/);
  const hit={attacker:F.leader(t),boss:true,dx:1,dy:0};
  assert.deepEqual(arrive(t,23),S.scene(t,"encounter23"));
  S.give(t,"Cryptic Cave");
  assert(!F.offer(t,"Mewtwo",hit,0));
  t.story=t.story.filter(k=>k!=="Cryptic Cave");
  R.advance(t);
  assert.match(S.finish(t,23,true).at(-1),/Cryptic Cave/);
  assert.deepEqual(arrive(t,23),S.scene(t,"rematch23"));
  assert(!F.offer(t,"Mewtwo",hit,0));
  S.give(t,"Cryptic Cave");
  assert.match(S.objective(t),/recruit Mewtwo/);
  assert(F.offer(t,"Mewtwo",hit,999));
  assert(F.accept(t,"Mewtwo",R.floor.guards[0][1]));
  R.advance(t);
  const saved=clone(t);
  assert.equal(F.level(saved,"Mewtwo"),40);
  assert(F.residents(saved,F.home("Mewtwo")).includes("Mewtwo"));
  assert.match(S.objective(saved),/Sky Blue Plains/);
  const jobs=RescueMissions.init(saved);
  jobs.mail=[{},{},{},{}];
  assert.match(S.objective(saved),/discard/);
  jobs.list=[{area:"Sky Blue Plains",zone:3,depth:7,type:0}];
  assert.match(S.objective(saved),/Activate.*Sinister Woods/);
  jobs.list[0].active=true;
  assert.match(S.objective(saved),/Complete.*Sinister Woods/);
  jobs.mail=[];jobs.list=[];
  assert.deepEqual(arrive(saved,23),S.scene(saved,"empty23"));
  assert(!R.floor.autoClear&&!R.floor.guards.length);
  R.endRun(saved);
  S.give(saved,"Sky Blue Plains");
  for(const key of ["Pond","Pond plan","Ekans"]){
    assert.match(S.objective(saved),/west bank/);
    S.advance(saved,key);
    assert.match(S.objective(saved),/tomorrow/);
    S.nextDay(saved);
  }
  assert.match(S.objective(saved),/bulletin board/);
  S.advance(saved,"Save Medicham");
  assert.match(S.objective(saved),/Wish Cave B20F/);
}

// Reload at the checkpoint, complete both escort legs and verify the order
// of the verdict, homecoming, reward and invitation.
(async()=>{
  let state=R.load({hero:"Squirtle",partner:"Pikachu",cleared:[0,13,17],story:["Escort","Wish Stone","Gengar missing"]});
  const p={realms:{}},events=[];
  const actions={
    say:async pages=>events.push(...[pages].flat()),
    choose:async()=>{
      assert(state.run?.escort&&!state.cleared.includes(40));
      assert(!state.item9);
      return 0;
    },
    warp:async loc=>{p.location=loc;events.push(loc.map);}
  };
  R.begin(state,13,1);
  state.run.depth=15;
  R.advance(state);
  state=clone(state);
  assert.equal(state.run.zone,14);
  assert.equal(state.run.escort,"Gengar #9999");
  state.run.depth=5;
  p.realms.rescue=state;
  p.location=R.install(state.run,state);
  assert.equal(R.floor.theme,69);
  await RescueScreen.event(p,"goal",actions);
  assert(S.has(state,"9-Tail Crest"));
  const summit=events.indexOf(S.scene(state,"9-Tail Crest")[0]);
  assert(summit>=0&&summit<events.indexOf("RescueBase"));
  const returned=events.indexOf("RescueBase")+1;
  assert.deepEqual(events.slice(returned,returned+3),S.scene(state,"freezeReturn"));
  assert(events.some(text=>text.includes("Gengar outside the rescue team base")));
  assert(S.yardGuests(state).some(e=>e.key==="Murky escort"));
  S.give(state,"Murky escort");
  R.begin(state,40,1);
  state.run.depth=19;
  p.location=R.install(state.run,state);
  events.length=0;
  await RescueScreen.event(p,"goal",actions);
  const lines=S.scene(state,40),home=events.indexOf("RescueBase");
  assert(home>0&&events[home-1]===lines[36]&&events[home+1]===lines[37]);
  const thanks=events.indexOf(lines[43]);
  assert.match(events[thanks+1],/Received Mobile Scarf/);
  assert.equal(events[thanks+2],lines[44]);
  assert.equal(state.item9,1);
  assert.equal(events.filter(line=>line===lines[0]).length,1);
  assert(!F.members(state).includes("Gardevoir"));
  assert(S.at(state,"visitor").some(e=>e.key==="Gardevoir"));
  assert(!S.escort(state,40));
  S.finish(state,40,false);
  assert.equal(state.item9,1);
})();

const ocean=team();
const challenge=arrive(ocean,19);
assert.match(challenge[0],/^Gwo+/);
assert.equal(challenge.length,10);
assert(challenge.slice(0,7).every(page=>!page.includes("Kyogre")));
assert.match(challenge[7],/^Kyogre: I am Kyogre/);
R.endRun(ocean);
ocean.cleared.push(19);
S.give(ocean,"Kyogre");
assert.deepEqual(arrive(ocean,19),S.scene(ocean,"empty19"));
assert.equal(R.floor.guards.length,0);
assert.match(S.scene(ocean,"Dive").at(-1),/Beware.*Dive/);

// A clear alone leaves Deoxys available. Recruitment changes the chamber.
{
  const cave=R.load({hero:"Squirtle",partner:"Charmander",berries:0});
  assert.deepEqual(arrive(cave,21),S.scene(cave,"encounter21"));
  R.endRun(cave);
  cave.cleared.push(21);
  assert.deepEqual(arrive(cave,21),S.scene(cave,"encounter21"));
  R.endRun(cave);
  S.give(cave,"Deoxys");
  assert.deepEqual(arrive(clone(cave),21),S.scene(cave,"empty21"));
  assert.equal(R.floor.guards.length,0);
}

// Howling Forest reserves a place only when Sky Blue Plains has room.
// The clear, waiting visitor and actual recruitment survive separate saves.
(async()=>{
  const area=F.home("Smeargle"),state=team();
  state.story.push("base","Smeargle",area.name);
  const resident=F.species.find(n=>F.home(n)===area&&n!=="Smeargle"&&!F.members(state).includes(n));
  state.recruits=Array.from({length:area.capacity},(_,i)=>i?resident+" #"+(i+1):resident);
  const joined=state.records.joined;
  R.begin(state,53,1);state.run.depth=15;
  assert.equal(S.encounter(state).length,4);
  const run=state.run;
  R.advance(state);
  const lines=S.finish(state,53,true,run);
  assert(lines.some(v=>v.includes("design of that flag")));
  assert(lines.includes(S.scene(state,"smeargleFull")[0]));
  assert(!lines.some(v=>v.includes("Smeargle joined")));
  const saved=clone(state),p={realms:{rescue:saved}};
  assert(S.has(saved,"Smeargle waiting"));
  assert(!F.members(saved).includes("Smeargle"));
  assert.equal(saved.records.joined,joined);
  let names=0;
  async function retry(yes,key){
    const pages=[];
    await RescueScreen.event(p,"visitor",{
      confirm:async q=>{pages.push(q);return yes;},
      enterTeamName:async(value,limit)=>{assert.equal(limit,10);names++;return " Ink ";},
      say:async v=>pages.push(...[v].flat())
    });
    assert.equal(pages.includes("Give a nickname to Smeargle?"),key==="smeargleRoomReady");
    assert(pages.includes(S.scene(saved,key)[0]),key);
  }
  await retry(false,"smeargleStillFull");
  await retry(true,"smeargleNoRoom");
  saved.recruits.pop();
  await retry(true,"smeargleRoomReady");
  const accepted=clone(saved);
  assert(!S.has(accepted,"Smeargle waiting"));
  assert.equal(names,1);
  assert.equal(S.displayName(accepted,"Smeargle"),"Ink");
  assert.equal(S.displayName(accepted,"Smeargle #2"),"Smeargle #2");
  assert.equal(F.members(accepted).filter(n=>n==="Smeargle").length,1);
  assert.equal(accepted.records.joined,joined+1);
  R.begin(accepted,53,1);accepted.run.depth=15;
  assert.deepEqual(S.encounter(accepted),S.scene(accepted,"empty53"));
})();

// One redesign per outing, including the wrap from flag114 back to the hero.
{
  require("../data/rescue-flags");
  const t=team();
  assert.equal(Object.keys(RescueFlags.patches).length,16);
  const designs=Object.values(RescueFlags.patches).map(p=>p[3]);
  assert.equal(new Set([...designs,...RescueFlags.variants]).size,31);
  for(let i=1;i<=16;i++){
    t.flagPending=true;
    assert.equal(clone(t).flagPending,true);
    S.nextDay(t);
    S.nextDay(t);
    assert.equal(clone(t).flagKind||0,i%16);
    assert(!t.flagPending);
  }
  assert(!clone({...t,flagKind:16,flagPending:"false"}).flagKind);
  assert(!clone({...t,flagKind:16,flagPending:"false"}).flagPending);
}

// A full Toolbox must not lose the incoming reward or grant it twice.
(async()=>{
  for(const mode of ["storage","replace","trash","discard"]){
    const state=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["friends"]});
    const m=RescueMissions.init(state),logs=[];
    m.list=[{zone:1,depth:2,type:0,client:16,target:16,item:55,prize:58,seed:123,reward:2,active:true}];
    state.berries=B.size;
    state.reviverSeeds=0;
    if(mode!=="storage")state.storage[58]=B.maxStorage;
    if(mode==="trash")state.storage[55]=B.maxStorage;
    R.begin(state,1,351);
    R.advance(state);
    const k=R.floor.client;
    const p={realms:{rescue:state},location:{map:R.woods,x:k%56,y:Math.floor(k/56)}};
    await RescueScreen.event(p,"mission",{
      warp:async()=>{},say:async lines=>logs.push(...[lines].flat()),confirm:async()=>true,
      choose:async (prompt,x,y,list,opts)=>{
        if(prompt.includes("Toolbox is full")){
          assert.deepEqual(list,["Trash Toolbox Item","Trash Received Item"]);
          return mode==="discard"?1:0;
        }
        if(prompt.includes("Make room")){
          assert.equal(list.length,B.size);
          return list.indexOf(RescueItems.label(55));
        }
        if(prompt.includes("throw away")){
          assert.equal(opts.cursor,1);
          assert(prompt.includes(mode==="discard"?"Reviver Seed":"Oran Berry"));
          return 0;
        }
        assert.deepEqual(list,["Storage","Trash","Info"]);
        assert.equal(opts.disabled.includes(0),mode==="trash");
        return mode==="trash"?1:0;
      }
    });
    const text=logs.join(" ").replace(/\s+/g," ");
    assert.match(text,/Here's your reward! The promised Reviver Seed!/);
    assert.match(text,{storage:/sent to storage/,replace:/put in storage to get/,trash:/discarded to get/,discard:/was thrown away/}[mode]);
    assert.equal(B.amount(state,58),Number(mode==="replace"||mode==="trash"));
    assert.equal(state.storage[58],mode==="storage"?1:B.maxStorage);
    assert.equal(state.berries,B.size-B.amount(state,58));
    assert.equal(m.list.length,0);
  }
  console.log("Mission reward storage, swaps and discard passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});

// The player receives the HM at Whiscash's handoff, once, even if the
// Toolbox is full or the event resumes after the reward.
for(const full of [false,true]){
  const t=R.load({hero:"Pikachu",partner:"Charmander",cleared:[17],story:["Medicham","Lombre"]});
  if(full)t.berries=B.size;
  const event=S.events(t,true).find(e=>e.key==="Dive");
  const pages=event.lines;
  assert(!RescueItems.owned(t,231));
  assert.match(pages[11].text,/may have this/);
  assert(pages[12].claim());
  assert.equal(B.amount(t,231),full?0:1);
  assert.equal(t.storage[231]||0,full?1:0);
  assert.match(pages[12].text,full?/storage/:/HM Dive/);
  assert(!event.lines[12].claim());
  S.advance(t,"Dive");
  assert.equal(B.amount(t,231)+(t.storage[231]||0),1);
}
