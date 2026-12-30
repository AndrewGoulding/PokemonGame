"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"]});
  },{map:"RescueBase",x:9,y:22,facing:"left"},{storage:{"pokemon-sound":"off"},out:"/tmp/rescue-friends",onMissing:path=>{if(path!=="/favicon.ico")missing.add(path);}});
  const menu=async name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:6000});
  const arrive=async map=>s.page.waitForFunction(m=>Overworld.position().map===m&&Overworld.idle(),map,{timeout:10000});
  try{
    await s.boot();await s.walk("left",1);await menu("multichoice");
    await s.press("z");await s.wait(600);await menu("multichoice");await s.shot("areas");
    await s.press("ArrowDown");await s.press("ArrowDown");await s.press("z");
    await arrive("FriendArea41");await s.wait(250);await s.shot("power-plant");
    // Hold the resident at its supplied station while testing the walking route.
    assert.deepEqual(await s.page.evaluate(()=>{
      const npc=WORLD_MAPS.FriendArea41.signs[0];
      npc.next=Infinity;
      return [npc.x,npc.y,Overworld.position().y];
    }),[30,28,41]);
    await s.page.keyboard.down("ArrowUp");
    await s.page.waitForFunction(()=>Overworld.position().y===29);
    await s.page.keyboard.up("ArrowUp");
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.press("z");
    for(let i=0;i<12&&!await s.eval(()=>GbaMenus.showing==="multichoice");i++)await s.press("z");
    await menu("multichoice");await s.shot("mood");await s.press("z");
    for(let i=0;i<12&&!await s.eval(()=>GbaMenus.showing==="yesno");i++)await s.press("z");
    await menu("yesno");await s.press("z");
    await s.page.waitForFunction(()=>Game.player.realms.rescue.team[0]==="Magnemite");
    await s.page.waitForFunction(()=>document.getElementById("textbox").textContent.includes("joined"));
    await s.eval(()=>Screen.printed());await s.shot("joined");
    for(let i=0;i<10&&!await s.eval(()=>Overworld.idle());i++)await s.press("z");
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.wait(2400);await s.shot("resident");
    await s.page.keyboard.down("ArrowDown");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    await s.page.keyboard.up("ArrowDown");
    await s.press("x");
    await arrive("RescueBase");
    assert.equal((await s.player()).realms.rescue.team[0],"Magnemite");
    console.log("West path, area selection, resident invitation and return passed.");
  }finally{await s.shot("last");await s.close();assert.deepEqual([...missing],[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);}
})();
