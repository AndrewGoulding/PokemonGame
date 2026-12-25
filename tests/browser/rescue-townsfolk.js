"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"]});
  },{map:"MysteryDungeon",x:28,y:22,facing:"left"},{out:"/tmp/rescue-townsfolk"});
  try{
    await s.boot();
    const flags=()=>s.eval(()=>Game.player.realms.rescue.story);
    const before=await flags();
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    await s.shot("town");
    await s.press("z");
    await s.page.waitForFunction(()=>document.getElementById("textbox").textContent.includes("Alakazam"));
    await s.shot("lombre");
    for(let i=0;i<25&&!await s.eval(()=>Overworld.idle());i++)await s.press("z");
    await s.page.waitForFunction(()=>Overworld.idle());
    assert.deepEqual(await flags(),before);
  }finally{
    await s.close();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
