"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    p.realms.rescue=Rescue.load({hero:"Bulbasaur",partner:"Charmander",teamName:"Sunrise",
      cleared:[0,1],story:["awake"],money:38,berries:1,starterLevel:5,squareVersion:1});
  },{map:"MysteryDungeon",x:48,y:18,facing:"up"},{out:"/tmp/town-menu",storage:{"pokemon-sound":"off"}});
  const press=async(...keys)=>{for(const key of keys)await s.press(key,155);};
  const label=part=>s.page.waitForFunction(q=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes(q),part,{timeout:5000});
  const idle=async()=>{await s.page.waitForFunction(()=>Overworld.idle()&&!GbaMenus.showing);await s.wait(450);};
  try{
    await s.boot();await idle();
    await s.eval(()=>{
      window.wiggly=0;
      const draw=RescueSprites.draw;
      RescueSprites.draw=(g,n,...args)=>{
        if(n==="Wigglytuff")window.wiggly++;
        return draw(g,n,...args);
      };
    });
    await press("z");await idle();await s.shot("closed");
    assert.equal(await s.eval(()=>window.wiggly),0);
    await press("Escape");await label("Items");await s.shot("start");
    await press("z");await label("Team Toolbox");await s.shot("bag");
    await press("x");await idle();
    await press("Escape","ArrowDown","z");await label("Sunrise");await s.shot("team");
    await press("z");await label("Bulbasaur");await s.shot("actions");
    await press("x","x");await idle();
    await press("Escape","ArrowDown");await label("Job List");
    await press("ArrowDown","z");await label("Game Options");await s.shot("others");
    await press("x","x");await idle();
    await s.eval(()=>Game.player.realms.rescue.cleared.push(2));
    await s.page.waitForFunction(()=>window.wiggly>0);
    await s.shot("open");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Town commands, toolbox, party and Mt. Steel shop visibility passed.");
  }finally{await s.shot("last");await s.close();}
})();
