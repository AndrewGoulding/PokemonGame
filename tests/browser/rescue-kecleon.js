"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],
      story:["awake","friends"],squareVersion:1,money:500,market:{seed:1,tier:1,sold:0}});
  },{map:"MysteryDungeon",x:18,y:17,facing:"up"},{onMissing:path=>missing.push(path),
    storage:{"pokemon-sound":"off"},out:"/tmp/kecleon"});
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  async function prompt(part){
    await s.page.waitForFunction(q=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes(q),part,{timeout:10000});
    await s.wait(200);
  }
  async function press(...keys){for(const key of keys)await s.press(key,125);}
  async function open(title){
    for(let i=0;i<60&&!await label();i++)await press("z");
    await prompt(title);
  }
  const team=async()=> (await s.player()).realms.rescue;
  const idle=()=>s.page.waitForFunction(()=>Overworld.idle());
  try{
    await s.boot();await open("Kecleon Shop");await s.shot("shop");
    await press("z","z");await prompt("Kecleon Shop");await s.shot("stock");
    await press("z","ArrowDown","z");await prompt("boosts");await s.shot("info");
    await press("z","z","ArrowUp","z");await prompt("500 Poké");await s.shot("quote");
    await press("x","z");assert.equal((await team()).market.sold,0);
    await press("z","z","z");await prompt("yours to take");await s.shot("purchase");
    assert.equal((await team()).money,0);assert.equal((await team()).item19,1);
    await press("z","z","z","z","z");await prompt("have the money");await s.shot("broke");
    await press("z","z","x","ArrowDown","z","z");await prompt("Toolbox");
    await press("z","z");await prompt("250 Poké");await s.shot("sell");
    await press("x","z");assert.equal((await team()).item19,1);assert.equal((await team()).money,0);
    await press("z","z","z","z");await prompt("May I help");
    assert.equal((await team()).money,250);assert.equal((await team()).item19,0);
    await press("x","z");await idle();
    await s.eval(()=>{Game.player.realms.rescue.money=2000;Game.player.realms.rescue.berries=1;});
    for(let i=0;i<4;i++){
      const x=await s.eval(()=>Overworld.position().x);
      if(x===20)break;
      await s.walk(x<20?"right":"left",1);await idle();
    }
    assert.equal(await s.eval(()=>Overworld.position().x),20);
    await press("ArrowUp");await open("Kecleon Wares");await s.shot("wares");
    await press("z","z");await prompt("Kecleon Wares");await s.shot("machines");
    await press("z","z");await prompt("1500 Poké");await press("z");await prompt("good choice");
    assert.deepEqual((await team()).tms,[67]);
    await press("z","z","x","ArrowDown","ArrowDown","z");await prompt("325 Poké");await s.shot("sell-all");
    await press("x");assert.equal((await team()).money,500);assert.deepEqual((await team()).tms,[67]);
    await press("z","z");await prompt("deal");await s.shot("sold");
    await press("z","x","z");await idle();
    const t=await team();
    assert.deepEqual([t.money,t.berries,t.tms],[825,0,[]]);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:120000});await s.boot();
    const saved=await team();
    assert.deepEqual([saved.money,saved.berries,saved.tms,saved.market],[825,0,[],t.market]);
    await open("Kecleon Wares");await press("z","z");await prompt("Kecleon Wares");
    await s.page.waitForFunction(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")==="Kecleon Wares");
    assert.equal(await s.eval(()=>RescueItems.market(Game.player.realms.rescue,1).length),3);
    await s.shot("reloaded");
    await press("x","x","z");await idle();
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Both Kecleon counters, Info, cancellations, no money, TM, Sell and Sell All passed.");
  }catch(e){console.error(await label(),await s.eval(()=>Overworld.position()));throw e;}
  finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
