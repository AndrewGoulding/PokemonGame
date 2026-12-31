"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");
    Realms.enter(p,"duel");
    p.money=1234;
    p.flags.celadonRestaurant={paidThrough:p.playTimeMs,profits:0,best:0,seating:1};
  },{map:"RD_07",x:5,y:5,facing:"up"});
  try{
    await s.boot();
    // Hold the player in Domino with no inputs or saves for two pay periods.
    await s.eval(()=>{
      const now=performance.now.bind(performance);
      performance.now=()=>now()+2*CeladonRestaurant.interval;
    });
    await s.page.waitForFunction(()=>Game.player.flags.celadonRestaurant.pending===7000,null,{timeout:5000});
    const p=await s.player();
    assert.equal(p.location.map,"RD_07");
    assert.equal(p.money,1234);
    assert.equal(p.flags.celadonRestaurant.profits,0);
    assert.equal(await s.eval(()=>CeladonRestaurant.collect(Game.player)),7000);
    await s.wait(1200);
    assert.equal(await s.eval(()=>CeladonRestaurant.collect(Game.player)),0);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Uninterrupted play in Domino credits both periods once, ready for chef collection.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
