"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");
    Realms.enter(p,"duel");
    p.money=1234;
    p.flags.celadonRestaurant={steps:999,pending:0,profits:0,best:0,seating:1};
    p.flags.celadonStore={steps:999,pending:0,profits:0,tier:1};
    p.flags.celadonGameCorner={steps:999,pending:0,profits:0,poker:true};
  },{map:"RD_07",x:5,y:5,facing:"up"});
  try{
    await s.boot();
    await s.wait(1200);
    assert.equal((await s.player()).flags.celadonRestaurant.pending,0);
    await s.press("ArrowRight",160);
    await s.wait(500);
    const p=await s.player();
    assert.equal(p.location.map,"RD_07");
    assert(p.location.x>5);
    assert.equal(p.money,1234);
    assert.equal(p.flags.celadonRestaurant.pending,3500);
    assert.equal(p.flags.celadonStore.pending,5750);
    assert.equal(p.flags.celadonGameCorner.pending,5750);
    assert.equal(p.flags.celadonRestaurant.steps,p.location.x-6);
    assert.equal(p.flags.celadonRestaurant.profits,0);
    assert.equal(await s.eval(()=>CeladonRestaurant.collect(Game.player)),3500);
    assert.equal(await s.eval(()=>CeladonRestaurant.collect(Game.player)),0);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Walking in Domino earns one payout held by the chef.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
