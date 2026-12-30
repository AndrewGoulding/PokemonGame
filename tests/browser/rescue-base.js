"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1],story:["awake"]});
  },{map:"MysteryDungeon",x:8,y:20,facing:"left"},{storage:{"pokemon-sound":"off"},out:"/tmp/rescue-base",init:()=>performance.setResourceTimingBufferSize(10000),onMissing:path=>{if(path!=="/favicon.ico")missing.add(path);}});
  const place=async(x,y,facing="up")=>s.eval(async pos=>Overworld.teleport({...pos,map:Overworld.position().map}),{x,y,facing});
  const arrive=async map=>s.page.waitForFunction(m=>Overworld.position().map===m&&Overworld.idle(),map,{timeout:12000});
  const until=async fn=>{
    for(let i=0;i<190;i++){if(await s.eval(fn))return;await s.press("z");}
    throw Error(await s.text());
  };
  const loaded=key=>s.page.waitForFunction(k=>performance.getEntriesByType("resource").some(e=>
    e.name.endsWith("/rescue/base/"+k+".png")),key,{timeout:5000});
  async function checkStyles(interior,stage=""){
    for(const [name,id] of [["Bulbasaur",1],["Charmander",2],["Mudkip",3],["Cubone",5],["Pikachu",4]]){
      await s.eval(n=>{Game.player.realms.rescue.hero=n;},name);
      const key=stage+(interior?"room-":"yard-")+id;
      if(stage||interior||id!==4)await loaded(key);
      await s.wait(300);
      await s.shot(stage+name+(interior?"-room":""));
    }
  }
  try{
    await s.boot();await s.walk("left",1);await arrive("RescueBase");
    await place(17,15);await s.wait(3200);await s.shot("base");
    await checkStyles(false);
    await s.walk("up",1);await s.press("z");await arrive("RescueBaseRoom");
    await place(10,7);await s.wait(3200);await checkStyles(true);
    await s.press("z");await until(()=>GbaMenus.showing==="yesno");
    await s.press("z");await until(()=>Overworld.idle());
    await s.page.reload({timeout:90000});await s.boot();await arrive("RescueBaseRoom");
    await place(10,14,"down");await s.walk("down",1);await arrive("RescueBase");
    await s.eval(()=>Game.player.realms.rescue.cleared.push(42));
    await place(17,14);await s.wait(3200);await checkStyles(false,"build-");
    await s.press("z");await arrive("RescueBaseRoom");
    await place(10,7);await s.wait(3200);await checkStyles(true,"build-");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:90000});await s.boot();await arrive("RescueBaseRoom");
    assert((await s.player()).realms.rescue.cleared.includes(42));
    await place(10,14,"down");await s.walk("down",1);await arrive("RescueBase");
    await place(19,21);await s.wait(3200);await s.shot("build");
    await s.eval(()=>RescueStory.give(Game.player.realms.rescue,"Chestnuts"));
    await s.press("z");await until(()=>Overworld.idle()&&Game.player.realms.rescue.story.includes("base"));
    await place(17,14);
    const names=await s.eval(()=>RescueQuiz.names);
    assert.equal(new Set(names).size,16);
    for(const name of names){
      await s.eval(n=>{Game.player.realms.rescue.hero=n;},name);
      await loaded("finished-"+name);
      await s.wait(300);await s.shot("finished-"+name);
    }
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:90000});await s.boot();await arrive("RescueBase");
    assert((await s.player()).realms.rescue.story.includes("base"));
    await loaded("finished-"+names.at(-1));
    await place(15,17);await s.press("z");
    // The mailbox offers Check Mail, Job List and PKMN News.
    await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="choice");
    await s.press("x");await until(()=>Overworld.idle());
    await place(17,14);
    await s.press("z");await arrive("RescueBaseRoom");
    await place(10,7);await s.wait(3200);await checkStyles(true,"finished-");
    await s.press("z");await until(()=>GbaMenus.showing==="yesno");
    await s.press("x");await until(()=>Overworld.idle());
    await place(10,14,"down");await s.walk("down",1);await arrive("RescueBase");
    await place(25,22,"right");await s.walk("right",1);await arrive("MysteryDungeon");
    console.log("West bridge, base, save at bed, room reload, all 16 remodeled bases, mailbox and return passed.");
  }finally{
    await s.shot("last");await s.close();assert.deepEqual([...missing],[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
