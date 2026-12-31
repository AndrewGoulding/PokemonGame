"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,F=RescueFriends,S=RescueStory,G=RescueProgress,D=RescueScripted,V=RescueDialogue;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
assert.equal(Object.keys(D.levels).length,20);
assert.equal(D.markers.length,64);
assert.equal(D.areas.length,57);
assert.equal(new Set(F.areas.map(a=>a.pin.join())).size,27);
for(const a of F.areas){
  const region=RescueSquare.regions.find(r=>r.ids.includes(a.id));
  assert.equal(a.region,region.name);
  assert.deepEqual(a.pin,region.pin);
  assert.equal(a.width,a.rows[0].length*8);
  assert.equal(a.height,a.rows.length*8);
  assert.equal(a.capacity,a.spawns.length);
  assert.equal(a.method==="W"?"S":a.method,["S","P","R","A"][a.unlock]);
}
assert.equal(F.areas.find(a=>a.name==="Turtleshell Pond").method,"P");
{
  const s=R.load();
  assert.deepEqual(F.party(s).map(n=>G.level(s,n)),[5,5]);
  const resident=n=>F.residents(s,F.home(n)).includes(n);
  S.give(s,"friends");s.cleared.push(11);
  assert(resident("Magnemite")&&resident("Absol"));
  S.give(s,"Smeargle");
  assert(!resident("Smeargle"));
  assert(!F.join(s,"Smeargle"));
  S.finish(s,53,true);assert(resident("Smeargle"));
  S.finish(s,29,true);assert(!resident("Latios"));
  S.finish(s,28,true);S.finish(s,62,true,{celebiAccepted:true});
  for(const [name,level] of Object.entries({Magnemite:7,Absol:20,Smeargle:5,Latias:28,Latios:30,Celebi:45})){
    assert(resident(name),name);
    const saved=reload(s);
    assert.equal(G.level(saved,name),level);
    assert.equal(G.total(saved,name),RescueGrowth[name][1][level-1]);
    assert.deepEqual(RescueMoves.known(saved,name),S.gifts[name]?.slice(1).map(i=>RescueLearnsets.moves[i][0])??RescueMoves.wild(name,level));
    assert(!F.farewell(saved,name));
  }
  s.levels.Latios=32;s.levels.Magnemite=12;
  S.finish(s,28,false);
  assert.equal(G.level(reload(s),"Latios"),32);
  assert.equal(G.level(reload(s),"Magnemite"),12);
}
// Both trips end at stairs. The separate rescue plays once after leaving B25F.
for(const revisit of [false,true]){
  const s=R.load({cleared:revisit?[28]:[]});
  R.begin(s,28);s.run.depth=25;R.install(s.run,s);
  assert.equal(R.floor.target,undefined);
  assert.equal(S.finish(s,28,!revisit,s.run,true).some(p=>p.key==="rescueLatias"),!revisit);
  assert(R.floor.tiles[R.floor.goal]);
}
for(const [name,level] of Object.entries(D.levels)){
  const boss=RescueRules.bosses[name];
  if(!boss||["Latios","Latias","Celebi"].includes(name))continue;
  const s=R.load();
  R.begin(s,boss.zone);s.run.depth=boss.from;
  assert.equal(F.accept(s,name,2,["Tackle"]),name);
  assert.equal(G.level(s,name),level);
  assert.equal(s.run.recruitHP[name],G.stats(name,level).hp);
  assert.deepEqual(RescueMoves.known(s,name),RescueMoves.wild(name,level));
  G.gain(s,name,RescueGrowth[name][1][level]-G.total(s,name));
  const saved=reload(s);
  assert.equal(G.level(saved,name),level+1);
  F.settle(saved);R.endRun(saved);
  assert.equal(G.level(reload(saved),name),level+1);
}
{
  const s=R.load();
  const voices=new Set();
  for(const n of F.species){
    voices.add(V.voice(s,n));
    for(const trigger of D.triggers)assert(V.line(s,n,trigger,86)?.length,n+" "+trigger);
  }
  assert.deepEqual(voices,new Set(D.voices));
  const team=R.load({hero:"Mudkip",partner:"Charmander",nicknames:{Mudkip:"Rio"}});
  assert.equal(V.line(team,"Charmander","dungeon_hp_high"),"The fire on my tail's blazing! Let's go for it, Rio!");
  assert.notEqual(V.line(team,"Charmander #2","dungeon_hp_high"),V.line(team,"Charmander","dungeon_hp_high"));
  assert.equal(V.line(team,"Magnemite","dungeon_hp_half"),"BZBZBZZ... MAGNEMITE 50 PERCENT...");
  assert.equal(V.line(team,"Magnemite","dungeon_level_up"),"BZBZBZT! MAGNEMITE LEVELED UP!");
  assert.equal(V.reaction("Bulbasaur",89),"favorite");
  assert.equal(Object.keys(RescueTalk.normal).length,419);
  assert.equal(Object.keys(RescueTalk.partner).length,10);
  assert(!/conversion_|[\x80-\x9f]/.test(JSON.stringify(RescueTalk)));
  assert.deepEqual([86,92,87,99].map(i=>V.reaction("Rattata",i)),["liked","neutral","neutral","disliked"]);
}
(async()=>{
  const s=R.load({story:["friends"],recruits:["Rattata"],cleared:[17]});
  S.give(s,"Luminous Cave");F.unlockTeam(s);
  const n="Rattata",p={location:R.visit(s,F.home(n)),realms:{rescue:s}};
  const trigger=async(label,allow=true,item)=>{
    const messages=[];
    await RescueScreen.event(p,"resident:"+n,{
      choose:async(q,x,y,list)=>{
        if(q==="Give to Rattata?"){
          const i=list.findIndex(label=>label.startsWith(RescueItems.label(item)));
          assert(i>=0);return i;
        }
        const resident=WORLD_MAPS[p.location.map].signs.find(npc=>npc.name===n);
        assert(q.includes(RescueScenes.areaMoods[resident.mood]));
        assert(list.includes(label));return list.indexOf(label);
      },
      confirm:async q=>{messages.push(q);return allow;},
      say:async lines=>messages.push(...[lines].flat())
    });
    return messages.join(" ");
  };
  await trigger("Join Team",false);assert(!s.team.includes(n));
  const invite=await trigger("Join Team");
  assert(invite.includes(V.line(s,n,"add_to_team_confirm")));
  assert(invite.includes("Rattata joined the rescue team"));
  assert((await trigger("Make Leader")).includes(V.line(s,n,"make_leader")));
  assert.equal(F.leader(s),n);
  assert(!F.standBy(s,n));
  assert(F.makeLeader(s,RescueQuiz.hero(s)));
  p.location=R.visit(s,F.home(n));
  assert((await trigger("Stand By")).includes("left the team to remain"));
  assert(!s.team.includes(n));
  assert((await trigger("Check")).includes(V.line(s,n,"summary_screen_quip")));
  RescueBag.reward(s,58,1);RescueBag.reward(s,82,1);
  const handed=await trigger("Give Item",true,58);assert(handed.includes(RescueItems.label(58)),handed+" held="+RescueBag.held(s,n));
  const swap=await trigger("Swap Item",true,82);
  assert(swap.includes(RescueItems.label(82))&&swap.includes(RescueItems.label(58)));
  assert.equal(RescueBag.held(s,n),82);
  assert((await trigger("Take Item")).includes(RescueItems.label(82)));
  assert(!RescueBag.held(s,n));
  assert((await trigger("Say Farewell",false)).includes("will leave its Friend Area"));
  assert(s.recruits.includes(n));
  console.log("Scripted joins, level retention, area metadata, voice coverage and dialogue triggers passed.");
})();
