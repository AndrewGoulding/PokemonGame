"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const loc=id=>({map:"KamurochoVenue"+id,x:4,y:5,facing:"up"});
  const missing=[];
  const s=await T.start(p=>{Object.assign(p.realms,{area:"kamurocho",yen:15000000,ultimaxVitals:{player:{damage:25,spent:0}}});},loc(25),
    {onMissing:url=>{if(url!=="/favicon.ico")missing.push(url);}});
  const press=async(...keys)=>{for(const key of keys)await s.press(key,50);};
  const open=async id=>{
    if(id!==25){await s.eval(pos=>Overworld.teleport(pos),loc(id));await s.wait(700);}
    await press("z");
    if(id===30||id===12){
      await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:6000});
      await press("z");
    }
    await s.page.waitForSelector('[data-shop="'+id+'"]',{timeout:6000});
  };
  try{
    await s.boot();await open(25);await s.shot("kotobuki");
    await press("z","ArrowRight","x");
    assert.equal((await s.player()).realms.yen,15000000);
    await press("z","ArrowRight","z","x");
    assert.equal((await s.player()).realms.streetItems["Staminan X"],2);
    await open(6);await press("z");await s.shot("kanrai");await press("z","x");
    assert(!(await s.player()).realms.streetItems["Salted Tongue"]);
    assert((await s.player()).realms.ultimaxVitals.player.damage<25);
    await open(30);await press("ArrowRight","z","z");
    assert.equal((await s.player()).realms.yen,14996200);
    await press("x");
    await open(12);await press("m");await s.shot("dragon-tiger");await press("x");
    const damage=(await s.player()).realms.ultimaxVitals.player.damage;
    await open(21);await press("ArrowRight","z","z","x");
    assert.equal((await s.player()).realms.streetItems["Sackles Biscuits"],1);
    assert.equal((await s.player()).realms.ultimaxVitals.player.damage,damage);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    const {realms:r}=await s.player();
    assert.equal(r.yen,14996120);assert.equal(r.streetItems["Sackles Biscuits"],1);assert(!r.streetItems["Salted Tongue"]);assert(r.ultimaxVitals.player.damage<25);
    assert.deepEqual(missing,[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Venue interactions, quantities, cancel, insufficient funds, paging and reload passed.");
  }catch(e){await s.shot("shop-error");console.log(s.errors.slice(0,4));throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
