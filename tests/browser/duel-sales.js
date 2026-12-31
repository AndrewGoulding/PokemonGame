"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");
    Realms.enter(p,"duel");
    Object.assign(p.realms,{gotPackTokens:true,dp:100,exp:99999,trunk:{1:5},packs:{redeyes:3,blueeyes:1,slifer:2}});
  },{map:"RD_07",x:5,y:5,facing:"up"},{out:"/tmp/duel-sales"});
  const press=async(...keys)=>{for(const k of keys)await s.press(k);};
  try {
    await s.boot();
    await press("z","z","ArrowDown","z");
    await s.shot("sell");
    await press("ArrowUp","z");
    await s.shot("packs");
    await press("ArrowDown","z");
    await s.shot("quantity");
    await press("x","ArrowUp","z","ArrowRight","z");
    const r=(await s.player()).realms;
    assert.equal(r.dp,1100);
    assert.deepEqual(r.packs,{redeyes:3,blueeyes:1});
    await press("z","x","ArrowDown","z");
    assert.equal((await s.player()).realms.trunk[1],3);
    await press("z","z");
    await s.shot("manual");
    assert(!await s.page.isVisible("#card-shop"));
    await press("z","z","z");
    assert.equal((await s.player()).realms.trunk[1],2);
    await press("x","x","x","z");
    await s.wait(500);
    assert(await s.eval(()=>Overworld.idle()));
    console.log("Pack cancellation, sale, automatic extras and manual sell menu passed.");
  } catch(e){await s.shot("failure");throw e;}
  finally {await s.close();}
})();
