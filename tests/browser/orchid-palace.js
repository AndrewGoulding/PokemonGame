"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="kamurocho";p.realms.yen=5000;p.money=300;
    p.flags.gotCoinCase=false;
  },{map:"KamurochoVenue31",x:3,y:5,facing:"up"},{onMissing:url=>{if(url!=="/favicon.ico")missing.push(url);}});
  const press=key=>s.press(key,55);
  const ask=async()=>{
    await press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:7000});
  };
  const join=async()=>{
    await ask();await press("z");
    for(let i=0;i<10&&!await s.eval(()=>!!document.querySelector(".mj-table"));i++){
      await s.page.waitForSelector("#textbox.more,.mj-table",{timeout:5000});
      if(!await s.eval(()=>!!document.querySelector(".mj-table")))await press("z");
    }
    await s.page.waitForSelector(".mj-table",{timeout:5000});
    await s.wait(800);
  };
  try{
    await s.boot();
    await ask();await press("x");await s.wait(500);
    assert.equal((await s.player()).realms.yen,5000);
    await s.eval(()=>{
      const create=Mahjong.create;
      Mahjong.create=opts=>{
        let seed=1988;
        return window.testRound=create({...opts,rng:()=>((seed=seed*16807%2147483647)/2147483647)});
      };
    });
    await join();
    assert.equal((await s.player()).realms.yen,2500);
    assert.equal(await s.page.locator(".mj-player").count(),4);
    await s.shot("orchid-palace");
    await press("ArrowLeft");await press("z");
    assert(await s.eval(()=>testRound.players[0].river.length===1));
    // Play through a real hand, leaving at the settlement prompt.
    for(let i=0;i<350&&!await s.eval(()=>testRound.phase==="end");i++)await press("z");
    const points=await s.eval(()=>testRound.players[0].points);
    await s.page.waitForSelector(".mj-result",{timeout:5000});
    await press("x");await s.page.waitForSelector("#textbox.more",{timeout:6000});
    assert.equal((await s.player()).realms.yen,2500+Math.max(0,Math.floor(points/10)));
    await press("z");await s.wait(500);
    await s.eval(()=>Overworld.teleport({map:"KamurochoVenue31",x:5,y:5,facing:"up"}));
    await s.wait(600);await join();
    await press("Backspace");await press("ArrowUp");await press("z");
    await s.page.waitForSelector("#textbox.more",{timeout:6000});
    const p=await s.player();
    assert.equal(p.money,300);assert.equal(p.realms.yen,Math.max(0,Math.floor(points/10)));
    assert.equal(p.location.map,"KamurochoVenue31");
    assert.deepEqual(missing,[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Orchid Palace table, buy-in, discard, cash-out, host and forfeit passed.");
  }catch(e){await s.shot("orchid-error");console.log(await s.text(),s.errors.slice(0,3));throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
