"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.gameClear=true;
    p.flags.celadonRestaurant={steps:0,pending:0,profits:0,best:0,seating:2,menu:2,staff:4,decor:2};
  },{map:"CeladonCity_Restaurant",x:7,y:4,facing:"left"});
  try{
    await s.boot();
    await s.page.waitForFunction(()=>{
      const staff=Overworld.people().filter(p=>p.def.sprite==="bw2_waitress");
      return staff.length===4 && staff.every(p=>p.def.drawScale<1 && (p.x!==p.def.x || p.y!==p.def.y));
    },null,{timeout:6000});
    await s.shot("restaurant-investments");
    assert.equal(await s.eval(()=>WORLD_MAPS.CeladonCity_Restaurant.people.filter(n=>n.sprite==="bw2_waitress").length),4);
    const board=s.page.locator('canvas[aria-label="Celadon restaurant shift"]');
    for(const seating of [0,1,2]){
      const cols=3+seating;
      await s.eval(seating=>{
        const root=document.createElement("div");
        root.style="position:fixed;inset:0;background:#182830;z-index:9999";
        document.body.append(root);
        window.shiftResult=null;
        // Seat the second row immediately to check the full layout, including #10.
        const open=CeladonRestaurant.open;
        CeladonRestaurant.open=shop=>{
          const shift=open(shop);
          for(const t of shift.tables)t.wait=t.limit;
          return shift;
        };
        RestaurantScreen.run(root,{...Game.player.flags.celadonRestaurant,seating}).then(state=>{
          window.shiftResult=state;
          root.remove();
        });
        CeladonRestaurant.open=open;
      },seating);
      await s.wait(500);
      await board.screenshot({path:"/tmp/restaurant-"+cols+".png"});
      // Serve table 2 with the keyboard, then the last top-row table by touch.
      for(const key of ["z","ArrowUp","ArrowUp","z"])await s.press(key);
      const rect=await board.boundingBox();
      for(const [fraction,y] of [[((cols-1)%4+0.5)/4,245],[(cols-0.5)/cols,74]])
        await s.page.mouse.click(rect.x+rect.width*fraction,rect.y+rect.height*(y+64)/384);
      // Use the last table in the second row, too.
      const dish=(2*cols-1)%4;
      await s.page.mouse.click(rect.x+rect.width*(dish+0.5)/4,rect.y+rect.height*309/384);
      await s.page.mouse.click(rect.x+rect.width*(cols-0.5)/cols,rect.y+rect.height*218/384);
      await s.press("x");await s.press("z");
      const shift=await s.eval(()=>window.shiftResult);
      assert.equal(shift.tables.length,2*cols);
      assert.equal(shift.served,3);
      assert.equal(shift.tips,3*(1400+100*seating)+300);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Four waitresses and keyboard and touch service at 6, 8 and 10 tables passed.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
