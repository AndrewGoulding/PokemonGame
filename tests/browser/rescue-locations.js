"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5,7],story:["awake"]});
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{storage:{"pokemon-sound":"off"},out:"/tmp/rescue-locations",onMissing:path=>{if(path!=="/favicon.ico")missing.add(path);}});
  const place=async(x,y,facing="up")=>s.eval(async pos=>Overworld.teleport({...pos,map:Overworld.position().map}),{x,y,facing});
  const cross=async(x,y,dir,map)=>{
    await place(x,y,dir);
    await s.walk(dir,1);
    await s.page.waitForFunction(m=>Overworld.position().map===m&&Overworld.idle(),map,{timeout:10000});
  };
  const until=async fn=>{
    // A scripted pan can outlast several text advances.
    const deadline=Date.now()+120000;
    while(Date.now()<deadline){if(await s.eval(fn))return;await s.press("z");}
    throw Error(await s.text());
  };
  try{
    await s.boot();
    await cross(32,9,"up","WhiscashPond");
    await place(14,19);await s.press("ArrowUp",2200);await s.wait(1200);
    assert.equal((await s.player()).location.y,12);await s.shot("pond");
    await s.press("z");await until(()=>Game.player.realms.rescue.story.includes("Whiscash")&&Overworld.idle());
    await cross(14,32,"down","MysteryDungeon");
    await cross(32,35,"down","MakuhitaDojo");
    await place(17,15);await s.wait(3300);await s.shot("dojo");
    await s.press("z");await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="choice");await s.press("x");await until(()=>Overworld.idle());
    await cross(22,6,"up","MysteryDungeon");
    await cross(51,20,"right","PelipperPostOffice");
    await cross(8,20,"left","MysteryDungeon");
    await cross(51,20,"right","PelipperPostOffice");
    await place(21,19);await s.wait(3300);await s.shot("office");
    await place(18,19);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).location.map,"PelipperPostOffice");
    await s.press("z");await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="missions");
    await s.shot("board");
    for(const key of ["z","z","x","ArrowDown","z","z","z","z","ArrowUp","z"])await s.press(key);
    await until(()=>!!Game.player.realms.rescue.run);
    const state=(await s.player()).realms.rescue;
    assert(state.missions.list.some(j=>j.active&&j.zone===state.run.zone));
    assert.deepEqual([...missing],[]);
    console.log("All three round trips, Whiscash, dojo, office reload and bulletin board passed.");
  }finally{
    await s.shot("last");await s.close();assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
