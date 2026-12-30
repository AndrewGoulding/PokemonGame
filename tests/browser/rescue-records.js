"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0],story:["awake"]});
    p.realms.rescue.records.news=[0];
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{"storage":{"pokemon-sound":"off"},out:"/tmp/rescue-records",onMissing:url=>missing.push(url)});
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
    // A team founded before naming was added can choose its name here.
    await open(false);
    for(let i=0;i<3;i++)await s.press("ArrowDown");
    await s.press("z");
    const keyboard=async()=>{
      for(let i=0;i<15&&!await s.eval(()=>!!document.querySelector(".naming-canvas"));i++)await s.press("z");
      await s.page.waitForSelector(".naming-canvas",{timeout:5000});
      await s.wait(950);
    };
    const submit=async()=>{
      await s.press("m");await s.press("z");await menu("yesno");
    };
    await keyboard();await s.press("z");await submit();
    await s.shot("confirm-name");await s.press("ArrowDown");await s.press("z");
    await keyboard();
    assert.equal((await s.player()).realms.rescue.teamName,undefined);
    await s.press("ArrowRight");await s.press("z");await s.shot("edit-name");
    await submit();await s.press("z");await s.wait(400);
    assert.equal((await s.player()).realms.rescue.teamName,"AB");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:90000});await s.boot();
    assert.equal((await s.player()).realms.rescue.teamName,"AB");
    await open(true);await s.press("ArrowDown");await s.press("z");await s.page.waitForSelector('.rescue-opening[data-mode="news-list"]');await s.shot("before");
    await s.press("z");await s.page.waitForSelector('.rescue-opening[data-mode="newspaper"]');await s.shot("after");
    assert.deepEqual((await s.player()).realms.rescue.records.read,[0]);
    assert.deepEqual(missing.filter(url=>url!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")),[]);
    console.log("Adventure Log navigation and Pokémon News passed.");
  }finally{await s.close();}
})();
