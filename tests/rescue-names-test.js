"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,F=RescueFriends,S=RescueStory;
async function run(id,names,decline=false){
  const p=Player.create("RED"),s=p.realms.rescue,log=[];
  s.cleared=[0,1,2];
  if(id==="friends")s.story.push("Magnemite waiting");
  else {
    s.story.push("friends");
    R.begin(s,R.entrance(id),1);
    Object.assign(s.run,{zone:id,depth:R.zones[id].floors.length});
    if(id===26)s.run.wish=4;
    p.location=R.install(s.run,s);
    s.run.taken.push(...(R.floor.guardSpawns||[]));
  }
  let prompts=0;
  await RescueScreen.event(p,id==="friends"?"Wigglytuff":"goal",{
    warp:async()=>{},say:async lines=>log.push(...[lines].flat()),
    confirm:async q=>{log.push(q);return !decline;},
    enterTeamName:async()=>"Pal"+(++prompts)
  });
  if(decline){
    const offers=log.filter(line=>line.includes("Should we let"));
    assert.equal(offers.length,2);
    assert.equal(offers[0],offers[1]);
    assert.equal(prompts,0);
    assert.deepEqual(s.recruits,[]);
    return;
  }
  if(id===26)names=[s.recruits.at(-1)];
  assert.equal(prompts,names.length,id);
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  for(const [index,name] of names.entries()){
    assert(F.members(saved).includes(name),name);
    assert.equal(S.displayName(saved,name),"Pal"+(index+1));
    const at=log.indexOf("Give a nickname to "+name+"?");
    assert(at>0,name);
    if(!index)assert.match(log[at-1],/joined|became/);
  }
}
(async()=>{
  const s=R.load(),pages=[],answers=["","WWWWWWW","WWWWWW","Buddy"],confirmations=[];
  assert(await RescueScreen.quiz(s,async()=>0,async text=>pages.push(...[text].flat()),{
    enterTeamName:async(value,max)=>{
      assert.equal(max,10);
      if(answers.length===4)assert(RescueQuiz.names.includes(value));
      if(answers.length===1)assert.equal(value,"WWWWWW");
      assert(answers.length);
      return answers.shift();
    },
    confirm:async q=>{confirmations.push(q);return confirmations.length===2;}
  }));
  assert(pages.includes("Please enter a name.")&&pages.includes("This name is too long."));
  assert.deepEqual(confirmations,["Is the name WWWWWW OK?","Is the name Buddy OK?"]);
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  assert.equal(S.partnerName(saved),"Buddy");
  assert.equal(F.party(saved)[1],s.partner);
  assert(S.scene(saved,"awake").some(text=>text.startsWith("Buddy:")));
  assert.equal(S.partnerName(R.load({partner:s.partner,hero:s.hero})),s.partner);
  const trainer={name:"RED",realms:{rescue:saved}},intro=[];
  await RescueScreen.event(trainer,"intro",{
    say:async lines=>intro.push(...[lines].flat()),warp:async()=>{},
    enterTeamName:async initial=>{
      assert.equal(initial,"RED");
      assert.match(intro.at(-1),/my name is/);
      return "Robin";
    },
    confirm:async question=>{intro.push(question);return true;}
  });
  assert(intro.includes("Is the name Robin OK?"));
  assert(intro.some(line=>line.startsWith("Buddy:")&&line.includes("Robin")));
  assert.equal(trainer.name,"RED");
  assert.equal(S.heroName(R.load(JSON.parse(JSON.stringify(saved)))),"Robin");
  await run("friends",["Magnemite"]);
  await run(12,["Absol"]);
  await run(28,["Latios","Latias"]);
  await run(26,[]);
  await run(26,[],true);
  console.log("Story recruit nickname timing, order and save restoration passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
