"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.repelSteps=999;p.flags.farmingXp=0;},
    {map:"Route33",x:31,y:27,facing:"up"},{out:"/tmp/johto-apricorns",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.shot("trees");
    const trees=await s.eval(()=>Object.values(WORLD_MAPS).flatMap(m=>m.people?.filter(p=>p.script?.startsWith("hgss_apricorn:")).map(p=>[p.script,p.drawnOnMap])||[]));
    assert.equal(trees.length,24);
    assert(trees.every(([,drawn])=>drawn));
    async function pick(){
      await s.wait(400);
      await s.press("z");
      await s.page.waitForFunction(()=>!Overworld.idle(),null,{timeout:4000});
      for(let i=0;i<50;i++){
        if(await s.eval(()=>Overworld.idle()))return s.eval(()=>[Game.player.flags.farmingXp,Player.itemCount(Game.player,"black-apricorn")]);
        await s.press("z",75);
      }
      throw Error("Harvest did not finish");
    }
    await s.eval(()=>Game.player.bag["black-apricorn"]=999);
    assert.deepEqual(await pick(),[0,999]);
    await s.eval(()=>delete Game.player.bag["black-apricorn"]);
    assert.deepEqual(await pick(),[2,1]);
    assert.deepEqual(await pick(),[2,1]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("All 24 Apricorn trees use GBA tiles. Full bag, harvest and daily limit passed.");
  }finally{await s.close();}
})();
