"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.realms.yen=1234;p.realms.dp=5;p.money=35;},
    {map:"RealmHub",x:17,y:5,facing:"up"});
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:7000});
  try{
    await s.boot();
    await s.press("z");await menu("multichoice");await s.shot("rate");
    for(let i=0;i<3;i++)await s.press("ArrowDown");
    await s.press("z");await menu("exchange");await s.press("m");await s.wait(600);await s.shot("yen-amount");
    await s.press("z");await menu("yesno");await s.shot("yen-quote");await s.press("z");
    await s.page.waitForSelector("#textbox.more",{timeout:8000});
    const p=await s.player();
    assert.deepEqual([p.realms.yen,p.realms.dp,p.money],[34,5,59]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Exchange converts 1,200 yen to 24 Pokédollars and retains 34 yen.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
