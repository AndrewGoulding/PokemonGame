"use strict";
// A reproducible recruitment offer on a natural B37F Mew spawn.
// Position the party one step away in the starting save. Play both choices with keys.
const T=require("./lib"),assert=require("node:assert/strict");
async function check(accept,nickname=false){
  const out=process.env.MEW_OUT||require("node:path").join(__dirname,"out","mew");
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Charmander",partner:"Squirtle",
      levels:{Charmander:100,Squirtle:70},cleared:[0,17,19],
      story:["friends","Shiftry","Relic mail","Music Box","Team formation","Final Island"],
      hasBow:true,bowHolder:"Charmander"});
    Rescue.begin(t,27,14);
    const r=t.run;
    r.depth=37;r.rng=2;r.aim=0;delete r.explored;
    p.location=Rescue.install(r,t);
    assert.equal(Rescue.floor.objects[789],"Mew");
    Object.assign(p.location,{x:5,y:13,facing:"down"});
  },null,{out,storage:{"pokemon-sound":"off"}});
  const label=nickname?"accept":accept?"keep-name":"decline";
  try{
    await s.boot();await s.wait(1400);
    await s.shot("encounter");
    assert(await s.eval(()=>Rescue.floor.objects[789]==="Mew"));
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:8000});
    await s.shot("offer");
    if(!accept)await s.press("ArrowDown");
    await s.press("z");
    if(accept){
      await s.page.waitForFunction(()=>GbaMenus.showing==="yesno"&&(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("nickname"));
      await s.wait(300);await s.shot("nickname-offer");
      if(!nickname)await s.press("ArrowDown");
      await s.press("z");
    }
    if(nickname){
      await s.page.waitForSelector(".naming-canvas");
      await s.wait(950);
      await s.press("m");await s.press("z");
      await s.page.waitForFunction(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("proper nickname"));
      await s.wait(300);await s.shot("blank-retry");
      for(let i=0;i<8&&!await s.eval(()=>!!document.querySelector(".naming-canvas"));i++)await s.press("z");
      await s.page.waitForSelector(".naming-canvas");
      await s.wait(950);
      await s.press("z");await s.press("ArrowRight");await s.press("z");
      await s.press("m");await s.shot("nickname");await s.press("z");
      await s.page.waitForSelector(".naming-canvas",{state:"detached"});
    }
    for(let i=0;i<120;i++){
      if(await s.eval(()=>Overworld.idle()&&!GbaMenus.showing))break;
      await s.press("z",75);
    }
    const end=await s.eval(()=>{
      const t=Game.player.realms.rescue;
      return [Overworld.position().map,RescueFriends.members(t).includes("Mew"),t.run?.depth];
    });
    await s.shot(label);
    assert.deepEqual(end,accept?["RescueBase",true,undefined]:["TinyWoods",false,37]);
    const restored=await s.eval(()=>{
      const t=Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue;
      return [RescueFriends.members(t).includes("Mew"),t.run?.depth,t.cleared.includes(27),RescueStory.displayName(t,"Mew")];
    });
    assert.deepEqual(restored,[accept,accept?undefined:37,false,nickname?"ab":"Mew"]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log(label,end);
  }finally{await s.shot(label+"-last");await s.close();}
}
(async()=>{await check(true,true);await check(true);await check(false);})().catch(e=>{console.error(e);process.exitCode=1;});
