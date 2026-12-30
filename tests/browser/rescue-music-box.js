"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Charmander",partner:"Squirtle",cleared:[17,19],
      levels:{Charmander:100,Squirtle:100},story:["friends","Music Box","Rock Part","Ice Part","Steel Part"]});
    p.location=Rescue.begin(t,27,14);
  },null,{out:"/tmp/rescue-music-box",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    await s.press("Backspace");
    await s.page.waitForSelector('.rescue-opening[data-mode="items"]');
    await s.press("z");
    await s.page.waitForSelector('.rescue-opening[data-mode="item-actions"]');
    await s.shot("box-in-toolbox");
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="yesno");
    await s.shot("use-confirmation");
    await s.press("z");
    await s.page.waitForFunction(()=>Game.player.realms.rescue.item122===0,null,{timeout:5000});
    await s.wait(1300);
    await s.shot("box-crumbled");
    assert(await s.eval(()=>!RescueItems.carried(Rescue.load(JSON.parse(JSON.stringify(Game.player.realms.rescue))),122)));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Music Box used through Toolbox and still gone on reload.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
