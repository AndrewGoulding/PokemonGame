"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
  },{map:"SC_22",x:7,y:8,facing:"up"},{out:"/tmp/kaiba"});
  const at=()=>s.eval(()=>Overworld.position());
  async function walk(dir,axis,target){
    for(let i=0;i<15;i++){
      if((await at())[axis]===target)return;
      await s.press("Arrow"+dir[0].toUpperCase()+dir.slice(1),80);
      await s.page.waitForFunction(()=>Overworld.idle(),null,{timeout:6000});
    }
    throw Error(JSON.stringify(await at()));
  }
  async function cross(dir,map){
    for(let i=0;i<12 && (await at()).map!==map;i++){
      await s.press(dir,80);
      await s.page.waitForFunction(()=>Overworld.idle(),null,{timeout:6000});
    }
    assert.equal((await at()).map,map);
  }
  try{
    await s.boot();await s.shot("gate");
    await walk("up","y",1);await s.shot("steps");
    await cross("ArrowUp","SC_23");await s.shot("apron");
    await walk("up","y",6);await walk("right","x",9);
    await walk("up","y",2);await s.shot("boarding");
    assert.equal(await s.eval(()=>Overworld.follower.shown()),false);
    await cross("ArrowUp","SC_41");await walk("up","y",6);await s.shot("cabin");
    await cross("ArrowRight","SC_40");await walk("right","x",9);
    await s.shot("computer");await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    await s.press("x");await s.page.waitForFunction(()=>Overworld.idle());
    await cross("ArrowLeft","SC_41");await walk("left","x",7);
    await cross("ArrowLeft","SC_KC");await walk("left","x",12);await walk("down","y",6);
    await walk("left","x",7);await s.shot("duel-hall");
    await cross("ArrowDown","SC_56");await walk("down","y",6);await s.shot("lab");
    await cross("ArrowLeft","SC_26");await s.shot("plaza");
    await cross("ArrowRight","SC_56");await walk("right","x",5);
    await cross("ArrowUp","SC_KC");await walk("up","y",6);
    await walk("right","x",12);await walk("up","y",5);
    await cross("ArrowRight","SC_41");await walk("right","x",7);
    await cross("ArrowDown","SC_23");await s.shot("landing");
    await walk("down","y",6);await walk("left","x",7);
    await cross("ArrowDown","SC_22");await walk("down","y",7);
    assert.equal((await at()).map,"SC_22");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Kaiba Corporation blimp round trip passed");
  }catch(e){console.log(await at(),s.errors.slice(-3));await s.shot("failure");throw e;}
  finally{await s.close();}
})();
