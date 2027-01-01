"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>Object.assign(p.realms,{area:"kamurocho",yen:100}),
    {map:"KamurochoVenue27",x:7,y:4,facing:"up"},{out:"/tmp/shrine-chess"});
  const phase=name=>s.page.waitForSelector('canvas[data-activity="chess"][data-phase="'+name+'"]',{timeout:5000});
  try{
    await s.boot();
    // Force a real search even if the first regular reply is in the opening book.
    const worker=s.page.waitForEvent("worker",{timeout:5000});
    const legal=await s.eval(()=>new Promise(resolve=>{
      const c=KamurochoChess,m=c.create({},c.RANDOM,()=>.8),ai=c.opponent();
      const before=m.game.fen();
      m.bot=c.bots.at(-1);
      ai.think(m,reply=>{
        ai.cancel();
        resolve(m.game.fen()===before&&m.game.moves().includes(reply.san));
      });
    }));
    await worker;
    assert(legal);
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    await s.press("ArrowDown");await s.press("z");await phase("menu");
    await s.press("ArrowDown");await s.press("z");await phase("play");
    await s.press("z");await s.shot("board");
    await s.press("ArrowUp");await s.press("z");await phase("play");
    assert(await s.eval(()=>document.querySelector("[data-activity=chess]").dataset.last));
    await s.press("x");await phase("resign");await s.press("x");await phase("play");
    await s.press("x");await s.press("ArrowRight");await s.press("z");await phase("result");
    const elo=(await s.player()).realms.leisure.chessRatings.rapid.elo;
    assert(elo<400);
    await s.press("z");await phase("menu");await s.shot("modes");
    await s.press("ArrowUp");await s.press("ArrowUp");await s.press("z");await phase("topics");
    await s.press("z");await phase("grid");await s.shot("library");
    await s.press("z");await phase("play");await s.press("m");await s.shot("hint");
    // The first mate in one is ...Re1# with Black at the bottom.
    await s.press("ArrowDown");await s.press("z");
    for(let i=0;i<7;i++)await s.press("ArrowUp",55);
    await s.press("z");await phase("result");
    await s.press("x");await phase("grid");await s.press("x");await s.press("x");
    for(const mode of ["rush","survival","960","blitz","blitz3"]){
      await s.press("ArrowUp");await s.press("z");await phase("play");await s.shot(mode);
      await s.press("x");await phase("resign");await s.press("ArrowRight");await s.press("z");
      if(mode!=="rush"){await phase("result");await s.press("z");}
      await phase("menu");
    }
    const ratings=(await s.player()).realms.leisure.chessRatings;
    assert.equal(ratings.rapid.elo,elo);
    assert.equal(ratings.untimed.elo,400);
    assert.equal(ratings.bullet.elo,400);
    assert(ratings.chess960.elo<400&&ratings.blitz.elo<400);
    assert(ratings.blitz.rd<ratings.chess960.rd&&ratings.blitz.ratedAt>0);
    await s.press("x");await s.page.waitForSelector('[data-activity=chess]',{state:"detached"});
    assert.equal((await s.player()).realms.yen,100);
    await s.wait(900);assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    const restored=(await s.player()).realms.leisure;
    assert.deepEqual(restored.chessRatings,ratings);
    assert((await s.player()).realms.leisure.chessSolved["0SgVk"]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Shrine chess, move, reply, resignation and rating persistence passed.");
  }catch(e){await s.shot("failure");console.log(s.errors.slice(0,4));throw e;}
  finally{await s.close();}
})();
