"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  // Reload beneath the bridge, then take the north shore to Fisherman Scott.
  const s=await T.start(p=>{
    p.flags.gameClear=true;
    p.flags.avatar="surf";
    p.badges=Player.REGION_BADGES.kanto.slice();
  },{map:"Route26",x:22,y:85,facing:"left"},{out:"/tmp/route26"});
  const at=()=>s.eval(()=>[Overworld.position().x,Overworld.position().y,Overworld.avatar()]);
  async function move(key,x,y,mode){
    await s.press(key,72);
    await s.page.waitForFunction(()=>Overworld.idle(),null,{timeout:3000});
    assert.deepEqual(await at(),[x,y,mode]);
  }
  try{
    await s.boot();
    await s.eval(()=>{World.stepEncounter=()=>null;});
    assert.deepEqual(await at(),[22,85,"surf"]);
    for(let x=21;x>=15;x--)await move("ArrowLeft",x,85,"surf");
    await s.press("ArrowDown",50); // Turn in place.
    await s.wait(200);
    if((await at())[1]===85)await move("ArrowDown",15,86,"walk");
    await move("ArrowDown",15,87,"walk");
    await s.press("z");
    await s.page.waitForFunction(()=>document.getElementById("textbox").textContent.includes("I'm feeling"),null,{timeout:5000});
    console.log("Route 26 Surf reload, bridge crossing, island landing and Scott interaction passed.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
