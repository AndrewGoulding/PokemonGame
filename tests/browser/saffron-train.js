"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const map="SaffronCity_MagnetTrainStation_1F";
  const s=await T.start(p=>{p.flags.gameClear=true;},{map,x:27,y:10,facing:"up"},
    {out:"/tmp/saffron-train",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    assert.equal(await s.eval(()=>MagnetTrain.open(Game.player)),false);
    await s.press("ArrowUp",280);
    assert.equal((await s.eval(()=>Overworld.position())).y,10);
    await s.press("z");await s.eval(()=>Screen.printed());await s.shot("repairs");
    assert.match(await s.eval(()=>document.getElementById("textbox").textContent),/under repairs/);
    await s.press("z");await s.page.waitForFunction(()=>Overworld.idle());
    // A legacy save on the platform must not bypass the repair gate.
    await s.eval(async()=>Overworld.teleport(Game.player.location={map:MagnetTrain.SAFFRON,x:30,y:6,facing:"up"}));
    await s.wait(500);await s.press("ArrowUp",250);
    await s.page.waitForFunction(()=>document.getElementById("textbox").textContent.includes("under repairs"));
    await s.eval(()=>Screen.printed());await s.press("z");await s.page.waitForFunction(()=>Overworld.idle());
    assert.equal((await s.eval(()=>Overworld.position())).map,map);
    await s.eval(async()=>{
      Game.player.flags.visitedSections=[JOHTO_TOWN_MAP.mapSections.GoldenrodCity];
      Game.player.flags.gameClear=false;
      await Overworld.teleport(Game.player.location={map:MagnetTrain.SAFFRON,x:27,y:10,facing:"up"});
    });
    await s.wait(500);await s.walk("up",3);await s.shot("open");
    assert((await s.eval(()=>Overworld.position())).y<9);
    await s.eval(async()=>Overworld.teleport(Game.player.location={map:MagnetTrain.SAFFRON,x:30,y:6,facing:"up"}));
    await s.wait(500);await s.press("ArrowUp",250);
    await s.page.waitForFunction(()=>Overworld.position().map==="GoldenrodCity_MagnetTrainStation_1F"&&Overworld.idle(),null,{timeout:40000});
    await s.shot("arrival");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
