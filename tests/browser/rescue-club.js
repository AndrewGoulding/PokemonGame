"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"],squareVersion:1,money:150});
    RescueMissions.seen(team,"Geodude");
  },{map:"MysteryDungeon",x:48,y:18,facing:"up"},{onMissing:path=>missing.push(path),
    storage:{"pokemon-sound":"off"},out:"/tmp/club"});
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  async function prompt(part){
    await s.page.waitForFunction(q=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes(q),part,{timeout:10000});
    await s.wait(150);
  }
  async function press(...keys){for(const key of keys)await s.press(key,105);}
  async function open(){
    for(let i=0;i<60&&!await label();i++)await press("z");
    await prompt("treasures");
  }
  const team=async()=> (await s.player()).realms.rescue;
  try{
    await s.boot();await open();await s.shot("welcome");
    await press("ArrowDown","z","z");await prompt("Pokémon");await s.shot("check");
    await press("z");await prompt("Friend Area");await s.shot("home");
    await press("z","z","z");await prompt("Pokémon");
    await press("x","ArrowUp","z","z");await prompt("Friend Areas");await s.shot("areas");
    await press("m");await prompt("Geodude");await s.shot("info");
    await press("x","ArrowDown","z","z","z");await prompt("enough");await s.shot("short");
    await press("z","ArrowUp","z","z");await prompt("130 Poké");await s.shot("quote");
    await press("x");assert.equal((await team()).money,150);
    await press("z","z","z","z","z");await prompt("Yoom");await s.shot("chant");
    await press("z");await prompt("Congratulations");await press("z");await prompt("go to");await s.shot("unlocked");
    await press("z","z","z");await prompt("Friend Areas");
    await press("x","x","z");await s.page.waitForFunction(()=>Overworld.idle());
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:120000});await s.boot();
    assert.equal((await team()).money,20);
    assert.equal((await team()).story.filter(n=>n==="Mt. Deepgreen").length,1);
    await open();await press("z","z");await prompt("Friend Areas");await s.shot("reloaded");
    await press("z");await prompt("Beau Plains");
    await press("x","x","x","z");await s.page.waitForFunction(()=>Overworld.idle());
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Friend Club Check, Info, prices, cancellation, purchase and reload passed.");
  }catch(e){console.error(await label(),await s.eval(()=>Overworld.position()));throw e;}
  finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
