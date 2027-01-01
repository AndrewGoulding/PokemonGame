"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
require("../ui/rescue-direction");
global.requestAnimationFrame=fn=>fn(performance.now()+1e6);
const sendoff=[1,0,-1,0]; // Not yet, first resident, back, All set!
// Always win eligible recruitment rolls during the story walkthrough.
const offer=RescueFriends.offer;
RescueFriends.offer=(s,n,hit)=>offer(s,n,hit,0);
RescueRng.stream=()=>()=>0.5;
const story=RescueStory,p=Player.create("RED"),s=p.realms.rescue;
Object.assign(s,{hero:"Chikorita",partner:"Charmander",training:2,berries:5,money:300000});
p.realms.area="hub";
p.location=Rescue.spawn;
const open=id=>assert.equal(story.lock(s,id),"",Rescue.zones[id].name+" "+story.lock(s,id));
const locked=id=>assert(story.lock(s,id),Rescue.zones[id].name);
const seen=new Set();
let creditsSave;
async function act(name,...choices){
  await RescueScreen.event(p,name,{
    saveGame:async()=>{
      assert(!creditsSave&&seen.has(story.scene(s,"epilogue").at(-1)));
      assert(!seen.has(story.scene(s,"postgame")[0]));
      creditsSave=Player.serialize(p);
    },
    staged:name==="goal"&&s.run?.zone===16,
    say:async v=>{for(const line of [v].flat())seen.add(line.replaceAll("#W","").replace(/\s+/g," ").trim());},confirm:async()=>true,warp:async to=>{p.location=to;},
    choose:async(q,x,y,items)=>{
      if(items[0]==="All set!"||q==="Pokémon Square • Talk to whom?"){
        assert(sendoff.length);
        return sendoff.shift();
      }
      if(q==="Allow Celebi to join the team?")return 0;
      if(q==="Jirachi: What is your wish?")return 4;
      if(q==="Talk to whom?")return 0;
      if(items[0]==="To help Gardevoir."||items[0]==="Yes.")return 0;
      if(items[0]==="For taking the curse.")return 1;
      if(items[0]==="Caring for Gengar.")return 0;
      if(q?.includes("wants to learn"))return -1;
      if(q===null&&items.length===27)return -1; // Dismiss the credits viewer.
      if(items.includes("Regular attack"))return s.run.hp<10&&items.includes("Oran Berry")?items.indexOf("Oran Berry"):0;
      if(name==="Wigglytuff"&&!choices.length)return -1;
      const label=choices.shift();
      if(label===null)return -1;
      const i=items.findIndex(item=>item===label||item.endsWith(" · "+label));
      assert(i>=0,label+" missing from "+items);
      return i;
    }
  });
  assert.equal(choices.length,0);
}
async function talk(key){
  const entry=story.events(s).find(e=>e.key===key);
  assert(entry,key+" missing");
  const site=story.site(key);
  if(site==="bulletin")await act(site,"Bulletin Board",entry.label);
  else if(site==="builder")await act(site,"Give.");
  else await act(site);
  assert(story.has(s,key));
}
async function jobs(count,area){
  while(count--){
    const J=RescueMissions,m=J.init(s);
    const j={zone:area?3:0,depth:area?7:2,type:0,client:16,target:16,item:55,prize:58,seed:123,reward:area?9:0};
    m.day=s.marketDay;m.board=[];m.mail=[];
    if(area)for(const id of [...s.records.inbox])RescueRecords.storePaper(s,id);
    if(area){j.area=area;m.mail.push(j);}else m.board.push(j);
    const title=J.letter(j).title;
    await act(area?"mailbox":"bulletin",area?"Check Mail":"Bulletin Board",title,"Accept",
      ...(area?[]:[null]),"Job List",title,"Take Job",title,"Depart");
    while(s.run.depth<j.depth)await act("goal");
    assert.deepEqual(Rescue.load(s).run,s.run);
    const k=Rescue.floor.client;
    Object.assign(p.location,{x:k%56,y:Math.floor(k/56)});
    await act("mission");
    assert(!s.run);
  }
}
async function clear(id){
  open(id);
  // The gate walkthrough skips all random encounters and their EXP.
  if(id===3||id===42)s.levels.Charmander=50;
  s.levels.Chikorita=id===3?50:id<=4?20:id<=17&&!s.cleared.includes(17)?50:90;
  s.moves.Chikorita=["Tackle","Razor Leaf"];
  p.location=Rescue.begin(s,id);
  if(story.fleeing(s)){
    const loaded=Rescue.load(JSON.parse(JSON.stringify(s)));
    const expected=[s.hero,s.partner];
    if(s.cleared.includes(11))expected.push("Absol");
    assert.deepEqual(RescueFriends.party(loaded),expected);
    assert(loaded.team.includes("Magnemite"));
  }
  if(story.escort(s,id)){
    assert.equal(s.run.escort,"Gengar #9999");
    assert(RescueFriends.party(Rescue.load(JSON.parse(JSON.stringify(s)))).includes(s.run.escort));
  }
  while(s.run){
    const f=Rescue.floor;
    if(id===42&&s.run.depth===9){
      const tile=Object.keys(f.loot).find(k=>f.loot[k]===104&&f.tiles[k]);
      assert(tile,"Chestnut on B9F");
      assert(RescueFloor.collect(s,f,+tile));
    }
    if(s.run.temporary)s.run.temporary.levels.Chikorita=90;
    if(f.guardSpawns)await require("./rescue-party-helper")(p,{
      say:async()=>{},confirm:async()=>true,warp:async to=>{p.location=to;},choose:async q=>q.includes("wants to learn")?-1:0
    });
    if(["Fly","Waterfall","Surf"].includes(f.treasure?.item)){
      if(f.treasure.locked){
        RescueItems.receive(s,123);
        assert(RescueEvolution.unlock(s,f));
      }
      assert.match(RescueEvolution.collect(s,f),s.run.zone===36?/^Picked up/:/^Found/);
    }
    await act("goal");
  }
  assert(s.cleared.includes(id),Rescue.zones[id].name);
  assert.equal(p.location.map,id>=75?Rescue.dojo:Rescue.home(s).map);
}
(async()=>{
  // A posted job may be accepted now and started after saving in the office.
  const team=Player.create("BLUE");
  team.realms.area="hub";
  team.location={map:Rescue.office,x:18,y:19,facing:"up"};
  const state=team.realms.rescue;
  state.cleared=[0,1];
  const accept=[0,0,0,-1,-1];
  await RescueScreen.event(team,"bulletin",{say:async()=>{},choose:async()=>accept.shift()??-1});
  assert(!state.run);
  assert.equal(state.missions.list.length,1);
  const restored=Player.load(JSON.parse(Player.serialize(team))).player;
  assert.deepEqual(restored.location,team.location);
  const saved=restored.realms.rescue;
  assert.deepEqual(saved.missions,state.missions);
  async function manage(action){
    const choices=action===1?[0,action,0]:[0,action,-1];
    await RescueScreen.event(restored,"jobs",{
      choose:async()=>choices.shift(),say:async()=>{},confirm:async q=>q.startsWith("Delete")
    });
    assert.equal(choices.length,0);
  }
  await manage(0);assert(saved.missions.list[0].active);
  await manage(0);assert(!saved.missions.list[0].active);
  await manage(1);assert.equal(saved.missions.list.length,0);
  saved.request={zone:0,reward:"Poké"};
  Rescue.begin(saved,0);
  assert.equal(saved.run.job,"Poké");
  story.finishJob(saved,saved.run.job);
  assert(!saved.request);
  await act("intro");
  for(const id of Rescue.groups.flatMap(g=>g[1]))if(id)locked(id);
  assert.equal(s.run.zone,0);
  assert.equal(p.location.map,Rescue.woods);
  await clear(0);await clear(1);
  assert(!RescueFriends.members(Rescue.load(s)).includes("Magnemite"));
  await jobs(1);locked(2);await jobs(1);
  assert.match(story.objective(s),/Dugtrio outside the rescue team base/);
  await talk("Dugtrio");await clear(2);
  locked(78);await act("Wigglytuff");open(78);locked(77);
  assert(RescueFriends.members(s).includes("Magnemite"));
  assert.match(story.objective(s),/Complete 3 more jobs/);
  await jobs(2);assert(!story.has(s,"Team Meanies")&&!story.events(s).some(e=>e.key==="Team Meanies"));
  await jobs(1);
  assert.match(story.objective(s),/Gengar outside the rescue team base/);
  await talk("Team Meanies");open(77);
  assert.match(story.objective(s),/Complete 2 more jobs/);
  await jobs(2);
  assert.match(story.objective(s),/Caterpie outside the rescue team base/);
  await talk("Caterpie");
  for(const i of [3,4,5,7])await clear(i);
  locked(8);await talk("Whiscash");locked(8);
  assert(RescueFriends.join(s,"Magnemite"));
  await talk("Fugitives");
  assert.deepEqual(RescueFriends.party(s),[s.hero,s.partner]);
  assert.equal(p.location.map,Rescue.camp);
  assert.equal(Player.load(JSON.parse(Player.serialize(p))).player.location.map,Rescue.camp);
  locked(0);await clear(8);await clear(47);await clear(9);locked(47);
  await clear(48);await clear(11);await clear(13);locked(48);open(75);
  assert.equal(p.location.map,Rescue.base);
  assert(RescueFriends.party(s).includes("Magnemite"));
  RescueFriends.standBy(s,"Magnemite");
  await jobs(1,"Sky Blue Plains");await jobs(2);await talk("Punish bad Mankey");await clear(42);locked(15);
  assert(!story.has(s,"Chestnuts"));
  assert.equal(RescueBag.amount(s,104),1);
  await act("builder","Don't give.");
  assert.equal(RescueBag.amount(s,104),1);
  assert(!story.has(s,"first Chestnut"));
  await act("builder","Give.");
  assert.equal(RescueBag.amount(s,104),0);
  assert(story.has(Rescue.load(JSON.parse(JSON.stringify(s))),"first Chestnut"));
  await act("builder");assert(!story.has(s,"base"));
  await clear(42);await talk("base");assert.equal(RescueBag.amount(s,104),0);await talk("Smeargle");open(53);
  await jobs(4);await talk("Rescue party");locked(15);await jobs(2);await talk("Underground");
  await clear(15);
  assert.deepEqual(sendoff,[]);
  const sequence=[15,"homecoming","star","skyWait","skyGo","dream","gem"].map(key=>[...seen].indexOf(story.scene(s,key)[0]));
  assert(sequence.every((n,i)=>n>=0&&(!i||sequence[i-1]<n)),sequence.join());
  assert(story.has(s,"Teleport Gem"));open(17);
  for(const key of ["skyWait",RescueDirection.square[34][0][1],"skyGo","dream"])
    assert(seen.has(story.scene(s,key)[0]),key);
  locked(88);await clear(17);open(88);open(95);locked(17);
  assert(!s.postgamePending);
  const continued=Player.load(JSON.parse(creditsSave)).player;
  const restoredTeam=continued.realms.rescue;
  assert(restoredTeam.postgamePending&&restoredTeam.cleared.includes(17));
  assert.equal(continued.location.map,Rescue.base);
  await assert.rejects(RescueScreen.event(continued,"postgame",{say:async()=>{throw Error("interrupted");}}),/interrupted/);
  assert(restoredTeam.postgamePending);
  const morning=[];
  for(let i=0;i<2;i++)await RescueScreen.event(continued,"postgame",{say:async lines=>morning.push(...lines)});
  assert.deepEqual(morning,story.scene(restoredTeam,"postgame"));
  assert.match(morning.join(" "),/Caterpie:.*Snubbull.*Metapod: He looks completely different/);
  assert(!Rescue.load(restoredTeam).postgamePending);
  assert.match(story.objective(restoredTeam),/Whiscash Pond/);
  story.give(restoredTeam,"Luminous Cave");
  assert.match(story.objective(restoredTeam),/leader/);
  assert(RescueFriends.unlockTeam(restoredTeam));
  assert.match(story.objective(restoredTeam),/Medicham/);
  for(const [key,hint] of [["Medicham",/Lombre/],["Lombre",/Whiscash/],["Dive",/Stormy Sea/]]){
    assert(story.at(restoredTeam,story.site(key)).some(e=>e.key===key));
    assert(story.lock(restoredTeam,19));
    story.advance(restoredTeam,key);
    assert.match(story.objective(restoredTeam),hint);
  }
  assert.equal(story.lock(restoredTeam,19),"");
  assert(story.scene(restoredTeam,"Dive").some(line=>line.includes("Solar Cave")));
  restoredTeam.cleared.push(19);
  assert.match(story.objective(restoredTeam),/mailbox/);
  for(const [key,hint] of [["Relic mail",/Lombre/],["Relic rumor",/Shiftry/],["Shiftry",/Explore the Buried Relic/]]){
    assert(story.lock(restoredTeam,27));
    story.advance(restoredTeam,key);
    assert.match(story.objective(restoredTeam),hint);
  }
  assert.equal(story.lock(Rescue.load(restoredTeam),27),"");
  restoredTeam.cleared.push(27);
  assert.match(story.objective(restoredTeam),/Solar Cave B20F/);
  for(const [key,hint] of [["Surf",/Southern Island/],["Southern Island",/theft/],["Kecleon robbery",/Northern Range 25F/]]){
    assert(story.lock(restoredTeam,29));
    if(key==="Surf")RescueItems.receive(restoredTeam,226);
    story.advance(restoredTeam,key);
    assert.match(story.objective(restoredTeam),hint);
  }
  assert(!story.lock(restoredTeam,29)&&story.lock(restoredTeam,28));
  restoredTeam.cleared.push(29);
  assert.match(story.objective(Rescue.load(restoredTeam)),/Latias on Pitfall Valley B25F/);
  assert(!Rescue.load({postgamePending:true}).postgamePending);
  locked(19);await talk("Medicham");
  const refusal=[];
  await RescueScreen.event(p,"visitor",{say:async lines=>refusal.push(...lines),choose:async()=>1});
  assert.equal(refusal.at(-1),story.scene(s,"declineLombre")[0]);
  assert(!story.has(s,"Lombre")&&!story.events(s).some(e=>e.key==="Dive"));
  locked(19);await talk("Lombre");await talk("Dive");
  await clear(19);await talk("Relic mail");locked(27);await talk("Relic rumor");await talk("Shiftry");open(27);
  for(const a of RescueFriends.areas)if(story.shop[a.name]&&!RescueFriends.owned(s,a))await act("Wigglytuff","Buy",a.name,"Buy","Yes");
  locked(29);await clear(36);open(56);await talk("Clear Wing");
  for(const k of ["Boulder Cave","Dragon Cave"])await jobs(1,k);
  await clear(33);open(17);
  await talk("Kecleon robbery");await clear(29);await clear(28);
  await talk("Pond");await jobs(1);await talk("Pond plan");await jobs(1);await talk("Ekans");await jobs(1);await talk("Save Medicham");
  p.location=Rescue.begin(s,26);
  while(s.run)await act("goal");
  assert(story.has(s,"Wish Stone")&&!s.cleared.includes(26));
  await talk("Gengar missing");await jobs(1);await talk("Freeze rumor");await jobs(1);await talk("Escort");await clear(13);locked(40);
  await talk("Murky escort");await clear(40);
  assert(!RescueFriends.members(s).includes("Gardevoir"));
  await talk("Gardevoir");assert(RescueFriends.members(s).includes("Gardevoir"));
  locked(20);
  for(const id of [5,9,11])await clear(id);
  await talk("Alakazam");await talk("Legendary Island");
  locked(20);
  story.give(s,"Luminous Cave");
  RescueFriends.unlockTeam(s);
  assert(RescueFriends.standBy(s,s.partner));
  s.recruits.push("Marill");
  locked(20);
  assert(RescueFriends.join(s,"Marill"));
  assert(RescueFriends.fits(s,"Lugia"));
  await clear(20);
  locked(21);
  assert.match(story.lock(s,21),/Blastoise/);
  await talk("Meteor report");
  open(21);
  const meteor={...s,story:s.story.slice(),cleared:s.cleared.slice()};
  meteor.cleared.push(27);
  assert.match(story.objective(meteor),/mirage/);
  meteor.cleared.push(21);
  assert.match(story.objective(meteor),/recruit Deoxys/);
  story.give(meteor,"Deoxys");
  assert.match(story.objective(meteor),/Great Canyon/);
  story.give(meteor,"Red Hill");
  assert(story.objective(meteor).includes(Rescue.zones[34].name));
  RescueFriends.standBy(s,"Marill");
  locked(20);
  assert(RescueFriends.join(s,"Marill"));
  for(const [id,qty] of [...RescueBag.slots(s)])assert(RescueBag.store(s,id,qty),RescueItems.label(id));
  assert(Rescue.itemCount(s)<=3,JSON.stringify(RescueBag.slots(s)));
  await clear(21);await clear(7);
  locked(34);assert(RescueBag.withdraw(s,226,1));
  for(const id of [34,37,35,60])await clear(id);
  locked(23);await clear(60);await talk("Western expedition");await talk("Farewell");await clear(23);await clear(53);await clear(27);
  await clear(26);assert(RescueBag.store(s,226,1));await clear(62);await clear(92);
  for(const id of [225,226,230,231])assert(RescueBag.withdraw(s,id,1));
  const encounters=Object.keys(RescueScenes).filter(k=>k.startsWith("encounter"));
  for(const key of encounters){
    const opening=story.scene(s,key)[0];
    assert(seen.has(opening),key+" missing its opening message");
  }
  for(const key of ["friends","Fugitives","departure","dream","limbo","peace","spirit","loss","voices","wishBack","epilogue","postgame","handover","progress","noChestnut","dais","caring","Gardevoir"])
    assert(seen.has(story.scene(s,key)[0]),key);
  for(const id of [43,44,45,46])await act("Pelipper",Rescue.zones[id].name);
  for(const id of Rescue.groups.flatMap(g=>g[1]))if(![47,48].includes(id))open(id);
  assert.deepEqual(Rescue.load(s),s);
  console.log("Story, jobs, fugitive camp, postgame quest chains and every dungeon gate passed.");
})();
