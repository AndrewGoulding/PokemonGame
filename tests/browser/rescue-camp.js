"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5,7],story:["Whiscash","Fugitives"]});
  },{map:"RescueCamp",x:28,y:16,facing:"up"},{out:"/tmp/rescue-camp"});
  try{
    await s.boot();
    assert.equal((await s.player()).location.map,"RescueCamp");
    await s.walk("up",1);
    await s.wait(1800);
    await s.shot("camp");
    assert(await s.eval(()=>Overworld.follower.shown()));
    await s.press("m");
    await s.page.waitForFunction(()=>GbaMenus.showing==="start");
    await s.press("ArrowDown");await s.press("z");
    for(let i=0;i<40&&!await s.eval(()=>Overworld.position().map==="TinyWoods");i++)await s.press("z");
    assert.equal((await s.player()).realms.rescue.run.zone,8);
    console.log("Camp, partner follower and Lapis Cave passed.");
  }finally{
    await s.shot("last");await s.close();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
