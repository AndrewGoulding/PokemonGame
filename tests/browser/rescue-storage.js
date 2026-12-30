"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"],
      squareVersion:1,berries:1,reviverSeeds:1});
  },{map:"MysteryDungeon",x:20,y:32,facing:"up"},{onMissing:path=>missing.push(path),storage:{"pokemon-sound":"off"},out:"/tmp/kanga"});
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  async function prompt(part){
    await s.page.waitForFunction(q=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes(q),part,{timeout:10000});
    await s.wait(250);
  }
  async function press(...keys){for(const k of keys)await s.press(k,110);}
  async function enter(){
    await press("z");
    for(let i=0;i<48&&!await label();i++)await press("z");
    await prompt("Storage");
  }
  try{
    await s.boot();await enter();await s.shot("welcome");
    await press("ArrowDown","ArrowDown","z");await prompt("I can store");await s.shot("info");
    for(let n=0;n<8&&!(await label())?.includes("Anything else");n++)await press("z");
    await prompt("Anything else");await press("z");await prompt("store?");
    await press("a","ArrowDown","s");await s.shot("mark");await press("z");
    await prompt("items you chose");await s.shot("confirm");await press("x");await prompt("Anything else");
    assert.equal((await s.player()).realms.rescue.berries,1);
    await press("z","a","ArrowDown","s","z");await prompt("items you chose");await press("z");await prompt("stored away");
    await s.shot("stored");await press("z","x");await prompt("Anything else");
    const t=(await s.player()).realms.rescue;
    assert.equal(t.storage[55],1);assert.equal(t.storage[58],1);
    await press("ArrowDown","z");await prompt("take out");await s.shot("take");await press("z","z");await prompt("There you go");
    await press("z","x","x");await prompt("Come again");await press("z");
    await s.page.waitForFunction(()=>Overworld.idle());
    assert.equal((await s.player()).realms.rescue.berries,1);
    await s.eval(()=>{Game.player.realms.rescue.berries=12;});
    await enter();await press("z","z");await prompt("How many?");
    await press("ArrowDown","ArrowDown","z");await prompt("Up to 12");
    await press("z");await s.shot("digits");
    await press("ArrowDown","ArrowDown","ArrowDown","ArrowDown","z");await prompt("×4");
    await press("z","z","x","x","z");await s.page.waitForFunction(()=>Overworld.idle());
    assert.equal((await s.player()).realms.rescue.berries,8);
    assert.equal((await s.player()).realms.rescue.storage[55],4);
    await s.eval(async()=>{
      Game.player.realms.rescue.story.push("Fugitives");
      await Overworld.teleport({map:Rescue.camp,x:23,y:15,facing:"up"});
    });
    await s.wait(600);await enter();assert.match(await label(),/Zzz/);await s.shot("camp");
    await press("x");await prompt("Come again");await press("z");
    await s.page.waitForFunction(()=>Overworld.idle());
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{
    console.log(await label(),await s.eval(()=>Overworld.position()),s.errors.slice(0,2));
    await s.shot("last");await s.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
