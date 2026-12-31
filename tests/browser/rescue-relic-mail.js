"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",
      cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17,19],
      story:["awake","base","friends","Medicham","Lombre","Dive","Team formation"]});
  },{map:"RescueBase",x:15,y:17,facing:"up"},{out:"/tmp/rescue-relic-mail",
    storage:{"pokemon-sound":"off","pokemon-options":JSON.stringify({sound:2,textSpeed:2})}});
  try{
    await s.boot();await s.wait(1200);
    await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="Extra!"]',{timeout:8000});
    await s.press("z");
    await s.page.waitForSelector('.rescue-opening[data-mode="newspaper"]',{timeout:8000});
    await s.shot("special-edition");
    await s.press("z");
    await s.page.waitForFunction(()=>Game.player.realms.rescue.records.read.includes(53));
    const lock=await s.eval(()=>RescueStory.lock(Game.player.realms.rescue,27));
    assert.match(lock,/Lombre/);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Special edition read and Lombre unlocked.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
