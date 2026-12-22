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
    const arrive=async map=>{
      for(let i=0;i<100 && (await at()).map!==map;i++)await s.press("z");
      assert.equal((await at()).map,map);
      await s.wait(1300);
    };
    await arrive("RealmHub");
    const dismiss=async()=>{
      await s.page.waitForSelector("#textbox.more",{timeout:8000});
      await s.press("z");await s.wait(350);
    };
    await dismiss();
    await s.shot("hub");
    await press("m");await s.wait(400);
    assert.equal(await s.eval(()=>GbaMenus.showing),"start");
    await s.shot("hub-menu");await press("x");await s.wait(400);
    await go("right","x",16);await go("up","y",5);
    const waitMenu=async name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:8000});
    await s.press("z");await waitMenu("multichoice");await press("z");
    await waitMenu("exchange");
    await press("ArrowUp","ArrowUp","ArrowLeft","ArrowUp","ArrowUp","ArrowLeft","ArrowUp");
    await s.shot("exchange");
    await press("z");
    await waitMenu("yesno");await press("z");
    await dismiss();
    assert.equal((await s.player()).realms.dp,123);
    await s.press("z");await waitMenu("multichoice");await press("ArrowDown","z");
    await waitMenu("exchange");
    await press("1","2","4","z");
    assert.equal(await s.eval(()=>GbaMenus.showing),"exchange");
    await press("Backspace","Backspace","1","2","Enter");
    await waitMenu("yesno");await press("z");
    await dismiss();
    assert.equal((await s.player()).realms.dp,11);
    await go("left","x",11);await s.press("ArrowUp");
    await arrive("KameGame_Underground");
    await s.shot("underground");
    await arrive("RD_06");await s.shot("street");
    await go("right","x",14);await s.wait(500);await s.shot("domino");
    await press("ArrowLeft","z");await s.wait(1200);
    assert.equal((await at()).map,"DH_00");
    await s.shot("school");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal((await at()).map,"DH_00");
    assert.equal((await s.player()).realms.area,"duel");
    const school=await at();
    await s.press("m");await waitMenu("start");await press("ArrowDown","z");
    await s.page.waitForSelector(".domino-map");
    await press("ArrowRight");await s.shot("preview");
    await press("z");await s.wait(500);
    assert.deepEqual(await at(),school);
    await go("down","y",9);
    await s.page.waitForSelector(".domino-map");
    await press("ArrowRight","z");await s.wait(1300);
    assert.equal((await at()).map,"RD_06");
    await go("down","y",7);await go("left","x",10);
    await s.press("ArrowUp");await arrive("KameGame_Underground");
    assert.equal((await at()).map,"KameGame_Underground");
    await go("down","y",5);await go("right","x",10);await s.press("ArrowUp");
    await arrive("RealmHub");
    await go("left","x",5);await go("up","y",5);
    await arrive("PalletTown_TimeMachine");
    const after=await s.player();
    assert.equal(after.realms.area,"pokemon");
    assert.equal(after.money,489);
    assert.deepEqual(after.bag,before.bag);
    assert.deepEqual(after.location,{map:"PalletTown_TimeMachine",x:3,y:17,facing:"down"});
    console.log("Realm round trip passed");
  }catch(e){console.log(s.errors.slice(0,4),await s.eval(()=>Overworld.position()));await s.shot("failure");throw e;}finally{await s.close();assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);}
})();
