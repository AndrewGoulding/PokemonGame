"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.gameClear=true;
    p.money=50000;
    p.flags.celadonRestaurant={steps:0,pending:0,profits:0,best:0};
  },{map:"CeladonCity_Restaurant",x:11,y:7,facing:"right"});
  try{
    await s.boot();
    await s.eval(()=>{
      const menu=GbaMenus.multichoice;
      window.visits=0;
      GbaMenus.multichoice=(canvas,opts)=>{
        if(opts.items.includes("Investments"))window.visits++;
        return menu(canvas,opts);
      };
    });
    const chef=()=>s.eval(()=>{
      const {x,y,facing}=Overworld.people().find(p=>p.def.sprite==="chef");
      return [x,y,facing];
    });
    await s.press("z");
    await s.page.waitForFunction(()=>window.visits===1,null,{timeout:6000});
    assert.deepEqual(await chef(),[12,7,"left"]);
    await s.press("ArrowDown");await s.press("ArrowDown");
    for(let i=0;i<45&&await s.eval(()=>window.visits===1);i++)await s.press("z",80);
    assert.equal(await s.eval(()=>window.visits),2);
    assert.equal((await s.player()).flags.celadonRestaurant.seating,1);
    await s.wait(3100);
    assert.deepEqual(await chef(),[17,7,"left"]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Chef stays beside the player and faces them through a dining room expansion.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
