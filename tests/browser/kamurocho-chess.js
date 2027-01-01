"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>Object.assign(p.realms,{area:"kamurocho",yen:100}),
    {map:"KamurochoVenue27",x:7,y:4,facing:"up"},{out:"/tmp/shrine-chess"});
  const phase=name=>s.page.waitForSelector('canvas[data-activity="chess"][data-phase="'+name+'"]',{timeout:5000});
  try{
    await s.boot();await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    await s.press("ArrowDown");await s.press("z");await phase("menu");
    await s.press("ArrowDown");await s.press("z");await phase("play");
    await s.press("z");await s.shot("board");
    await s.press("ArrowUp");await s.press("z");await phase("play");
    assert(await s.eval(()=>document.querySelector("[data-activity=chess]").dataset.last));
    await s.press("x");await phase("resign");await s.press("x");await phase("play");
    await s.press("x");await s.press("ArrowRight");await s.press("z");await phase("result");
    const elo=(await s.player()).realms.leisure.chessElo;
    assert(elo<1000);
    await s.press("x");await s.page.waitForSelector('[data-activity=chess]',{state:"detached"});
    assert.equal((await s.player()).realms.yen,100);
    await s.wait(900);assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).realms.leisure.chessElo,elo);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Shrine chess, move, reply, resignation and rating persistence passed.");
  }catch(e){await s.shot("failure");console.log(s.errors.slice(0,4));throw e;}
  finally{await s.close();}
})();
