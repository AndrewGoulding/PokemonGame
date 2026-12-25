"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0],story:["awake"]});
    p.realms.rescue.records.news=[0];
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{out:"/tmp/rescue-records",onMissing:url=>missing.push(url)});
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:5000});
  const visible=()=>s.eval(()=>!document.getElementById("overlay-full").classList.contains("hidden"));
  const open=async first=>{
    await s.press("m");await menu("start");
    if(first)for(let i=0;i<5;i++)await s.press("ArrowDown");
    await s.press("z");await menu("multichoice");
  };
  try{
    await s.boot();await open(true);await s.press("z");
    assert(await visible());
    const pixels=()=>s.eval(()=>document.getElementById("overlay-full").toDataURL());
    await s.shot("log");
    const first=await pixels();
    await s.press("ArrowRight");assert.notEqual(await pixels(),first);
    await s.press("ArrowLeft");assert.equal(await pixels(),first);
    await s.press("x");await s.wait(300);
    await open(false);await s.press("ArrowDown");await s.press("z");await menu("multichoice");await s.wait(1200);await s.shot("before");
    await s.press("z");await s.wait(500);await s.shot("after");
    assert.deepEqual((await s.player()).realms.rescue.records.read,[0]);
    assert.deepEqual(missing.filter(url=>url!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")),[]);
    console.log("Adventure Log navigation and Pokémon News passed.");
  }finally{await s.close();}
})();
