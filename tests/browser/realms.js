"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.money=500;},{map:"Route1",x:10,y:10},{out:"/tmp/realms",onMissing:path=>console.log("Missing",path)});
  try{
    await s.boot();
    const before=await s.player();
    const press=async(...keys)=>{for(const k of keys)await s.press(k,45);};
    await press("m");await s.wait(300);
    await press("ArrowUp","ArrowUp","ArrowUp","ArrowUp");
    await s.shot("menu");await press("z");await s.shot("hub");
    assert.equal((await s.player()).realms.area,"hub");
    await press("ArrowUp","z","z","ArrowUp","z","z","z");
    assert.equal((await s.player()).realms.dp,101);
    await press("ArrowRight","ArrowRight","ArrowRight","ArrowRight","z");
    assert.equal((await s.player()).realms.area,"duel");
    await press("m","ArrowDown","z","z","z","x");
    assert.equal((await s.player()).realms.dp,1);
    await press("m","z");await s.shot("trunk");
    await press("x","ArrowUp","z","z");await s.shot("duel");
    await press("x","m","ArrowDown","ArrowDown","z","z");
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).realms.area,"duel");
    await press("ArrowLeft","ArrowLeft","ArrowLeft","ArrowLeft","z");
    assert.equal((await s.player()).realms.area,"hub");
    await press("ArrowUp","z","ArrowDown","z","z","z","z");
    await press("ArrowLeft","ArrowLeft","ArrowLeft","ArrowLeft","z");
    const after=await s.player();
    assert.equal(after.realms.area,"pokemon");
    assert.equal(after.money,400);
    assert.deepEqual(after.bag,before.bag);
    assert.deepEqual(after.location,before.location);
    console.log("Realm round trip passed");
  }finally{await s.close();assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);}
})();
