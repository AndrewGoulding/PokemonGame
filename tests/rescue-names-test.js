"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,F=RescueFriends,S=RescueStory;
async function run(id,names){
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
    confirm:async q=>{log.push(q);return true;},
    enterTeamName:async()=>"Pal"+(++prompts)
  });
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
  await run("friends",["Magnemite"]);
  await run(12,["Absol"]);
  await run(28,["Latios","Latias"]);
  await run(26,[]);
  console.log("Story recruit nickname timing, order and save restoration passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
