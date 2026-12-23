"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.party.push(...["Pikachu","Bulbasaur","Squirtle"].map(name=>Party.create(name,5)));
    p.realms.ultimaxPokemon=p.party.map(m=>m.personality);
    Object.assign(p.realms,{area:"kamurocho",streetGrace:4,ultimaxExp:{player:61250,kiryu:61250},streetItems:{"Iron Pipe":1,Tauriner:2},debtCollected:true,metNishiki:true,nishikiLeft:true});
  },{map:"Kamurocho",x:23,y:102,facing:"right"});
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:7000});
  const press=async(...keys)=>{for(const key of keys)await s.press(key,60);};
  try{
    await s.boot();
    await press("m");await menu("start");
    await press("ArrowDown","ArrowDown","z");await menu("multichoice");
    await s.shot("street-items");
    // Inventory is restored in catalog order.
    await press("ArrowDown","z");await menu("yesno");await press("z");await menu("multichoice");await press("x");
    assert.equal((await s.player()).realms.weapon,"Iron Pipe");
    await s.eval(()=>{
      const create=Ultimax.create;
      Ultimax.create=(...args)=>{
        const b=create(...args);
        b.allies[3].hp=0;
        return b;
      };
      const K=KamurochoStreets,{step,opponents,reward}=K;
      K.step=p=>step(p,()=>0);
      K.opponents=t=>opponents(t,()=>0);
      K.reward=(r,o,foes)=>reward(r,o,foes,()=>0);
    });
    await s.wait(400);
    await s.page.keyboard.down("ArrowRight");
    await s.page.waitForFunction(()=>Game.player.location.x>=28,null,{timeout:6000});
    await s.page.keyboard.up("ArrowRight");
    await s.wait(400);await s.shot("street-approach");
    await s.page.waitForSelector(".um-grid",{timeout:7000});
    assert.match(await s.page.locator(".um-actions").innerText(),/Replace/i);
    await s.shot("street-replace");
    await press("ArrowRight","z");
    for(let i=0;i<10&&(await s.page.locator(".um-actions").innerText()).includes("Continue");i++)await press("z");
    await s.page.waitForSelector(".um-grid",{timeout:7000});
    assert.match(await s.page.locator(".um-party").innerText(),/Squirtle/i);
    await s.shot("street-encounter");
    await press("z","m");await s.shot("street-recovery");
    await press("z","z","z");
    await s.page.waitForFunction(()=>Game.player.realms.streetItems.Tauriner===1,null,{timeout:5000});
    for(let i=0;i<100&&(await s.eval(()=>!!document.querySelector(".um-fight")));i++)await s.press("z",100);
    await s.page.waitForFunction(()=>Game.player.realms.yen===19250,null,{timeout:6000});
    const saved=await s.player();
    assert.equal(saved.realms.ultimaxExp.player,61480);
    assert(saved.realms.ultimaxVitals["mon-"+saved.party[1].personality].down);
    assert.equal((await s.player()).realms.streetItems["Salmon Onigiri"],1);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Equipped weapon, encountered a street fighter, used Tauriner and earned loot.");
  }catch(e){await s.shot("street-error");console.log(s.errors.slice(0,2));throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
