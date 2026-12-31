"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Bulbasaur",partner:"Charmander",levels:{Bulbasaur:5,Charmander:5}});
    p.location=Rescue.begin(t,0,351);
  },null,{out:"/tmp/rescue-submenus",storage:{"pokemon-sound":"off"}});
  const press=async(...keys)=>{for(const k of keys)await s.press(k,150);};
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  const open=async title=>{
    await s.page.waitForFunction(()=>Overworld.idle()&&!GbaMenus.showing);
    await s.wait(450);await press("Escape");
    for(let i=0;i<5&&await label()!==title;i++)await press("ArrowDown");
    assert.equal(await label(),title);
    await press("z");
  };
  try{
    await s.boot();await s.wait(1800);
    await open("Moves");
    assert.match(await label(),/Bulbasaur/);
    await s.shot("moves");await press("ArrowRight");
    assert.match(await label(),/Charmander/);
    await press("ArrowLeft","z");await s.shot("use");
    await press("ArrowDown","z");
    assert(await s.eval(()=>Game.player.realms.rescue.run.setMoves.Bulbasaur));
    await press("z","ArrowUp","z");await s.shot("info");
    await press("x","x");
    await open("Team");await press("z");await s.shot("team");
    await press("z");assert.equal(await label(),"Stats");await s.shot("summary");
    for(const title of ["Status","Features","Info"]){
      await press("ArrowRight");assert.equal(await label(),title);
    }
    await press("x","ArrowDown","z","ArrowUp","z");
    assert.equal(await label(),"Tactics");await s.shot("tactics");
    await press("x","x");await open("Ground");await s.shot("ground");
    assert.match(await label(),/feet/);
    await press("x");
    assert.deepEqual(s.errors.filter(x=>!x.includes("404")),[]);
    console.log("Dungeon moves, team and ground passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
