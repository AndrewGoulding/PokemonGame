"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue;
    Object.assign(t,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3],story:["awake","friends","Team Meanies"]});
    RescueMissions.init(t).seed=123;
  },{map:"PelipperPostOffice",x:18,y:19,facing:"up"},
  {storage:{"pokemon-sound":"off"},out:"/tmp/jobs",onMissing:path=>missing.push(path)});
  const press=async(...keys)=>{for(const key of keys)await s.press(key);};
  const mode=async kind=>s.page.waitForSelector('.rescue-opening[data-mode="'+kind+'"]',{timeout:6000});
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  const jobs=()=>s.eval(()=>Game.player.realms.rescue.missions.list);
  const idle=()=>s.page.waitForFunction(()=>Overworld.idle());
  try{
    await s.boot();
    await press("z");await mode("choice");await s.shot("menu");
    await press("z");await mode("missions");await s.shot("board");
    const first=await label();
    await press("ArrowRight");assert.notEqual(await label(),first);
    await press("ArrowLeft","m");await mode("mission-info");await s.shot("description");
    assert.match(await label(),/Client:.*\nObjective:.*\nPlace:.*\nDifficulty:.*\nReward:/);
    await press("x","z","z");await mode("missions");
    assert.match(await label(),/Accepted/);
    await s.shot("accepted");
    assert.equal((await jobs()).length,1);
    assert(!(await jobs())[0].active);
    await press("z","z");await mode("mission-info"); // Accept disabled, default to Info.
    assert.equal((await jobs()).length,1);
    await press("x","x","ArrowDown","z","z");await mode("choice");await s.shot("take");
    await press("z");await mode("missions");assert((await jobs())[0].active);
    await s.shot("active");
    await press("x","x");await idle();
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    await press("z","z");await mode("missions");assert.match(await label(),/Accepted/);
    await press("x","ArrowDown","z","z","z");await mode("missions");
    assert(!(await jobs())[0].active);
    await press("z","ArrowDown","z","x");assert.equal((await jobs()).length,1);
    await press("z","ArrowDown","z","ArrowUp","z");assert.equal((await jobs()).length,0);
    // Deleting the final job returns focus to the only enabled option.
    await mode("choice");await press("z");await mode("missions");assert.equal(await label(),first);
    await press("z","z","x","ArrowDown","z","z","z","z","ArrowUp","z");
    for(let i=0;i<24&&!await s.eval(()=>!!Game.player.realms.rescue.run);i++)await press("z");
    assert(await s.eval(()=>Game.player.realms.rescue.run?.zone===0));
    assert((await jobs())[0].active);
    await s.wait(900);await s.shot("departure");
    assert.deepEqual(missing.filter(p=>p!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Board paging, Info, acceptance, duplicate protection, activation, reload, suspension, deletion and departure passed.");
  }catch(e){console.error(await label(),s.errors);throw e;}
  finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
