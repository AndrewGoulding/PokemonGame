"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.gameClear=true;
    p.flags.celadonRestaurant={steps:0,pending:0,profits:0,best:0,seating:2,menu:2,staff:2,decor:2};
  },{map:"CeladonCity_Restaurant",x:7,y:4,facing:"left"});
  try{
    await s.boot();
    await s.page.waitForFunction(()=>{
      const staff=Overworld.people().filter(p=>p.def.sprite==="bw2_waitress");
      return staff.length===2 && staff.every(p=>p.def.drawScale<1 && (p.x!==p.def.x || p.y!==p.def.y));
    },null,{timeout:6000});
    await s.shot("restaurant-investments");
    assert.equal(await s.eval(()=>WORLD_MAPS.CeladonCity_Restaurant.people.filter(n=>n.sprite==="bw2_waitress").length),2);
    await s.eval(()=>{
      const root=document.createElement("div");
      root.style="position:fixed;inset:0;background:#182830;z-index:9999";
      document.body.append(root);
      RestaurantScreen.run(root,Game.player.flags.celadonRestaurant).then(state=>window.shiftTips=state.tips);
    });
    await s.wait(600);
    const board=s.page.locator('canvas[aria-label="Celadon restaurant shift"]');
    await board.screenshot({path:"/tmp/fully-upgraded.png"});
    for(const key of ["z","ArrowUp","ArrowUp","z","x","z"])await s.press(key);
    assert.equal(await s.eval(()=>window.shiftTips),1300);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Fully upgraded staff and six-table shift passed.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
