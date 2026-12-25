"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.realms.area="hub";},{map:"PokemonHub",x:13,y:5,facing:"up"},{out:"/tmp/quiz"});
  const until=async fn=>{
    for(let i=0;i<300;i++){if(await s.eval(fn))return;await s.press("z");}
    throw Error(await s.text());
  };
  try{
    await s.boot();
    await until(()=>GbaMenus.showing==="multichoice"&&document.getElementById("textbox").textContent.includes("match is"));
    await s.shot("match");
    await s.press("ArrowDown");await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice"&&document.getElementById("textbox").textContent.includes("playable"));
    for(let i=0;i<9;i++)await s.press("ArrowDown");
    await s.shot("picker");await s.press("z");
    await until(()=>Overworld.position().map==="MysteryDungeon"&&Overworld.idle());
    await s.page.waitForFunction(()=>Overworld.position().map==="MysteryDungeon"&&Overworld.idle());
    assert.equal((await s.player()).realms.rescue.hero,"Chikorita");
    await s.shot("town");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).realms.rescue.hero,"Chikorita");
    for(let i=0;i<5;i++)await s.walk("up",1);
    await until(()=>Overworld.position().map==="TinyWoods");
    // B24E lvmp Chikorita gains 7 HP by the project's level-5 start.
    const entry=await s.eval(()=>{
      const team=Game.player.realms.rescue;
      return [RescueProgress.level(team,team.hero),team.run.hp,Rescue.leaderStats(team)[0]];
    });
    assert.deepEqual(entry,[5,30,30]);
    await s.wait(3500);await s.shot("woods");
    console.log("Quiz, scrolling picker, save reload and starter in Tiny Woods passed.");
  }finally{
    await s.shot("last");await s.close();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
