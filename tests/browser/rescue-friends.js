"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"]});
  },{map:"RescueBase",x:9,y:22,facing:"left"},{out:"/tmp/rescue-friends",onMissing:path=>{if(path!=="/favicon.ico")missing.add(path);}});
  const menu=async name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:6000});
  const arrive=async map=>s.page.waitForFunction(m=>Overworld.position().map===m&&Overworld.idle(),map,{timeout:10000});
  try{
    await s.boot();await s.walk("left",1);await menu("multichoice");
    await s.press("z");await s.wait(600);await menu("multichoice");await s.shot("areas");
    await s.press("ArrowDown");await s.press("ArrowDown");await s.press("z");
    await arrive("FriendArea41");await s.wait(250);await s.shot("power-plant");
    await s.press("z");await menu("multichoice");await s.press("z");
    await s.page.waitForFunction(()=>Game.player.realms.rescue.team[0]==="Magnemite");
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.wait(2400);await s.shot("resident");
    await s.walk("down",13);await menu("multichoice");await s.press("x");
    await arrive("RescueBase");
    assert.equal((await s.player()).realms.rescue.team[0],"Magnemite");
    console.log("West path, area selection, resident invitation and return passed.");
  }finally{await s.shot("last");await s.close();assert.deepEqual([...missing],[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);}
})();
