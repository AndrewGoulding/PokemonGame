"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    p.realms.rescue=Rescue.load({hero:"Mudkip",partner:"Charmander",recruits:["Pidgey #2"],team:["Pidgey #2"],cleared:[0,1],story:["awake","First request"]});
  },{map:"RescueBase",x:17,y:14,facing:"down"},{storage:{"pokemon-sound":"off"},out:"/tmp/rescue-town"});
  const arrive=map=>s.page.waitForFunction(m=>Overworld.position().map===m&&Overworld.idle(),map,{timeout:10000});
  try{
    await s.boot();await arrive("RescueBase");
    await s.eval(async()=>{
      const assets=await Promise.all(["Mudkip","Charmander","Pidgey #2"].map(n=>RescueSprites.load(n).ready));
      if(assets.some((a,i)=>!a?.img?.naturalWidth||a.id!==[283,4,16][i]))throw Error("Unexpected Rescue Team atlas");
      const stride=RescueSprites.stride;
      window.steps={};
      RescueSprites.stride=(...args)=>{
        const tick=stride(...args);
        (window.steps[args[0]]??=[]).push(tick);
        return tick;
      };
    });
    await s.walk("down",3);await s.shot("yard");
    await s.eval(()=>Overworld.teleport({map:"MysteryDungeon",x:32,y:20,facing:"left"}));
    await s.wait(500);await s.eval(()=>{window.steps={};});
    await s.walk("left",3);await s.shot("town");
    for(const actor of ["Mudkip","Charmander","Pidgey"])assert(await s.eval(n=>new Set(window.steps[n]).size>1,actor));
    await s.eval(()=>Overworld.teleport({map:"RescueBase",x:17,y:15,facing:"up"}));
    await s.wait(500);await s.walk("up",2);await arrive("RescueBaseRoom");
    await s.wait(500);await s.walk("down",1);await arrive("RescueBase");
    await s.wait(500);await s.press("ArrowUp",40);await s.press("z");await arrive("RescueBaseRoom");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Team walking, doorway, exit and reentry passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
