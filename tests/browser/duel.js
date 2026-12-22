"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");p.realms.dp=300;
  },{map:"Route1",x:10,y:10},{out:"/tmp/duel",onMissing:u=>missing.add(u)});
  try {
    await s.boot();
    const press=async(...keys)=>{for(const k of keys)await s.press(k,75);};
    await press("m","ArrowDown","ArrowDown","ArrowDown","z","z");
    await s.wait(500);await s.shot("pack");
    assert.equal((await s.player()).realms.dp,0);
    await press("x","m","ArrowDown","z");
    await s.wait(500);await s.shot("catalog");
    await press("x","m","ArrowUp","ArrowUp","z","z");
    await s.wait(4000);await s.shot("field");
    await press("m","ArrowUp","z","ArrowDown","z","z");
    await s.wait(400);await s.shot("after");
    assert(await s.eval(()=>document.querySelector("#overlay-full").classList.contains("hidden")));
    assert.deepEqual([...missing].filter(u=>u!=="/favicon.ico"),[]);
    assert.equal(s.errors.filter(e=>!e.includes("404")).length,0);
  } finally {
    console.log([...missing],s.errors.slice(0,5));await s.close();
  }
})();
