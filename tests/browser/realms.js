"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.money=500;p.flags.starter="Charmander";},{map:"PalletTown",x:3,y:12,facing:"left"},{out:"/tmp/realms",onMissing:path=>console.log("Missing",path)});
  try{
    await s.boot();
    const before=await s.player();
    const press=async(...keys)=>{for(const k of keys)await s.press(k,45);};
    await press("m");await s.wait(300);
    await s.shot("menu");await press("x");await s.wait(400);
    const at=()=>s.eval(()=>Overworld.position());
    async function go(dir,axis,target){
      for(let i=0;i<20;i++){
        const pos=await at();
        if(pos[axis]===target)return;
        await s.walk(dir,1);
      }
      throw Error(JSON.stringify(await at()));
    }
    await s.shot("gap");
    await go("left","x",6);
    assert.equal((await at()).map,"PalletTown_TimeMachine");
    await go("down","y",17);
    await go("left","x",3);
    await s.press("ArrowUp");await s.shot("machine");
    for(let i=0;i<65&&(await s.player()).realms.area==="pokemon";i++){
      await s.press("z");await s.wait(200);
    }
    assert.equal((await s.player()).realms.area,"hub");
    await press("z");await s.shot("hub");
    const walk=(key,n)=>press(...Array(n).fill("Arrow"+key));
    async function counter(){await walk("Right",5);await walk("Up",8);}
    await counter();await press("z","z","ArrowUp","z","z","z");
    assert.equal((await s.player()).realms.dp,101);
    await walk("Left",5);await press("z");
    assert.equal((await s.player()).realms.area,"duel");
    await press("m","ArrowDown","z","z","z","x");
    assert.equal((await s.player()).realms.dp,1);
    await press("m","z");await s.shot("trunk");
    await press("m");await s.wait(400);await s.shot("detail");await press("x","z","ArrowLeft","z","ArrowUp","z","ArrowUp","ArrowUp","z","z");await s.shot("duel");
    await press("x","m","ArrowDown","ArrowDown","z","z");
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).realms.area,"duel");
    await press("ArrowLeft","ArrowLeft","ArrowLeft","ArrowLeft","z");
    assert.equal((await s.player()).realms.area,"hub");
    await counter();await press("z","ArrowDown","z","z","z","z");
    await walk("Left",11);await press("z","x");
    assert.equal((await s.player()).realms.area,"hub");
    await press("z","z");
    for(let i=0;i<60&&await s.eval(()=>GbaMenus.showing==="blackscreen");i++)await s.press("z");
    await s.wait(800);await s.shot("return");
    const after=await s.player();
    assert.equal(after.realms.area,"pokemon");
    assert.equal(after.money,400);
    assert.deepEqual(after.bag,before.bag);
    assert.deepEqual(after.location,{map:"PalletTown_TimeMachine",x:3,y:17,facing:"down"});
    console.log("Realm round trip passed");
  }catch(e){console.log(s.errors.slice(0,4),await s.eval(()=>Overworld.position()));await s.shot("failure");throw e;}finally{await s.close();assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);}
})();
