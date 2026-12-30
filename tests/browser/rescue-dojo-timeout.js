"use strict";
// Start one action before the wind ejects the team. Use the normal wait key.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue;
    Object.assign(t,{hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:65,Squirtle:65},
      story:["awake","friends","Team Meanies","Team formation","Luminous Cave"],
      cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17],money:2468,berries:3,held:{Pikachu:38}});
    p.location=Rescue.begin(t,92,351);
    t.run.windActions=999;
  },null,{out:"/tmp/skills/screens",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();await s.wait(1200);
    const inventory=()=>s.eval(()=>{
      const t=Game.player.realms.rescue;
      return [t.money,t.berries,t.held.Pikachu,t.cleared.includes(92)];
    });
    assert.deepEqual(await inventory(),[2468,3,38,false]);
    assert.equal(await s.eval(()=>Game.player.realms.rescue.run.windActions),999);
    await s.shot("last-action");
    await s.press(".",80);
    await s.page.waitForFunction(()=>Game.player.location.map===Rescue.dojo&&!Game.player.realms.rescue.run);
    await s.page.waitForFunction(()=>document.querySelector(".rescue-opening"));
    for(let i=0;i<10;i++){
      if(await s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes("failed to reach")))break;
      await s.press("z",150);
    }
    const text=await s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
    assert.match(text||"",/failed to reach/);
    await s.shot("training-timeout");
    assert.deepEqual(await inventory(),[2468,3,38,false]);
    console.log("Dojo timeout returned to Makuhita with money, bag and equipment intact.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
