"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],
      story:["awake","friends"],squareVersion:1,money:1234,bank:0});
  },{map:"MysteryDungeon",x:41,y:18,facing:"up"},{onMissing:path=>missing.push(path),
    storage:{"pokemon-sound":"off"},out:"/tmp/felicity"});
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  async function prompt(part){
    await s.page.waitForFunction(q=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes(q),part,{timeout:10000});
    await s.wait(200);
  }
  async function press(...keys){for(const key of keys)await s.press(key,130);}
  async function check(money,bank){
    const t=(await s.player()).realms.rescue;
    assert.deepEqual([t.money,t.bank],[money,bank]);
  }
  try{
    await s.boot();
    for(let i=0;i<48&&!await label();i++)await press("z");
    await prompt("Felicity Bank");await s.shot("welcome");
    await press("z");await prompt("serve");await s.shot("menu");
    await press("ArrowDown","z","z");await prompt("no money saved");await s.shot("empty");
    await press("z","ArrowDown","z");await prompt("bank operates");await s.shot("info");
    for(let i=0;i<10&&!(await label())?.includes("serve");i++)await press("z");
    await prompt("serve");await press("ArrowUp","ArrowUp","z","z");await prompt("Deposit? 1234");
    await press("ArrowDown","ArrowDown");await prompt("Deposit? 1 Poké");
    await press("x");await prompt("Very well");await check(1234,0);
    await press("z","z","z","ArrowRight","ArrowDown","ArrowDown");
    await prompt("Deposit? 1034");await s.shot("deposit");
    await press("z","z");await prompt("guard it");await check(200,1034);await s.shot("receipt");
    await press("z");await prompt("1034 Poké");await s.shot("balance");
    await press("ArrowDown","z","z");await prompt("Withdraw? 1034");
    await press("ArrowLeft","ArrowDown");await prompt("Withdraw? 1033");await s.shot("withdraw");
    await press("z");await prompt("Here you are");await check(1233,1);
    await press("z","x");await prompt("next visit");await press("z");
    await s.page.waitForFunction(()=>Overworld.idle());
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Felicity Bank balance, info, cancellation, deposit and withdrawal passed.");
  }finally{console.log(await label());await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
