"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1],story:["awake"]});
  },{map:"MysteryDungeon",x:8,y:20,facing:"left"},{out:"/tmp/rescue-base",onMissing:path=>{if(path!=="/favicon.ico")missing.add(path);}});
  const place=async(x,y,facing="up")=>s.eval(async pos=>Overworld.teleport({...pos,map:Overworld.position().map}),{x,y,facing});
  const arrive=async map=>s.page.waitForFunction(m=>Overworld.position().map===m&&Overworld.idle(),map,{timeout:12000});
  const until=async fn=>{
    for(let i=0;i<60;i++){if(await s.eval(fn))return;await s.press("z");}
    throw Error(await s.text());
  };
  try{
    await s.boot();await s.walk("left",1);await arrive("RescueBase");
    await place(17,15);await s.wait(3200);await s.shot("base");
    for(const name of ["Bulbasaur","Charmander","Mudkip","Cubone","Pikachu"]){
      await s.eval(n=>{Game.player.realms.rescue.hero=n;},name);
      await s.wait(500);await s.shot(name);
    }
    await s.walk("up",1);await s.press("z");await arrive("RescueBaseRoom");
    await place(10,7);await s.wait(3200);await s.shot("room");
    for(const name of ["Bulbasaur","Charmander","Mudkip","Cubone","Pikachu"]){
      await s.eval(n=>{Game.player.realms.rescue.hero=n;},name);
      await s.wait(500);await s.shot(name+"-room");
    }
    await s.press("z");await until(()=>GbaMenus.showing==="yesno");
    await s.press("z");await until(()=>Overworld.idle());
    await s.page.reload();await s.boot();await arrive("RescueBaseRoom");
    await place(10,14,"down");await s.walk("down",1);await arrive("RescueBase");
    await s.eval(()=>Game.player.realms.rescue.cleared.push(42));
    await place(19,21);await s.wait(3200);await s.shot("build");
    await s.eval(()=>RescueStory.give(Game.player.realms.rescue,"Chestnuts"));
    await s.press("z");await until(()=>Overworld.idle()&&Game.player.realms.rescue.story.includes("base"));
    await place(17,14);await s.shot("renovated");
    await place(25,22,"right");await s.walk("right",1);await arrive("MysteryDungeon");
    console.log("West bridge, base, save at bed, room reload, remodel and return passed.");
  }finally{
    await s.shot("last");await s.close();assert.deepEqual([...missing],[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
