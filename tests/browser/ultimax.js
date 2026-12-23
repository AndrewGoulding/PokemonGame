"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.party=["Bulbasaur","Charizard","Politoed","Squirtle","Eevee","Abra"].map(name=>Party.create(name,25));
    p.party[2].ability="Drizzle";
    p.party[2].moves=[{name:"Sunny Day",pp:5}];
  },{map:"Kamurocho",x:28,y:100,facing:"up"},{onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}});
  try{
    const press=async(...keys)=>{for(const k of keys)await s.press(k,55);};
    const wait=selector=>s.page.waitForSelector(selector,{timeout:9000});
    await s.boot();
    const before=(await s.player()).party;
    await press("m");await s.wait(600);await press("ArrowDown","z");
    await wait(".um-team");await s.wait(400);await s.shot("ultimax-party");
    await press("ArrowDown","ArrowDown");await s.shot("ultimax-trait");
    await press("z","ArrowDown","ArrowDown","z","m");
    await wait(".um-fight");
    await s.wait(500);await s.shot("ultimax-fight");
    assert.match(await s.page.locator(".um-fight header").innerText(),/Rain Dance/);
    await press("ArrowRight","z");await s.shot("ultimax-heat");
    await press("z");
    assert.equal(await s.page.locator(".um-actions .disabled").count(),2);
    await press("x","z","z","z","z");
    await press("ArrowRight","z","z","z","z");
    await s.page.waitForFunction(()=>document.querySelector(".um-actions")?.textContent.includes("RED ·"),null,{timeout:25000});
    await s.shot("ultimax-round");
    assert.match(await s.page.locator(".um-fight header").innerText(),/Sunny Day/);
    assert.match(await s.page.locator(".um-card").first().innerText(),/Heat 25/);
    await press("ArrowRight","z","z","z");
    await press("ArrowDown","ArrowRight","z");
    await s.page.waitForFunction(()=>document.querySelector(".um-actions")?.textContent.includes("Continue"));
    await press("z","x");await s.wait(500);
    assert.deepEqual((await s.player()).party,before);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Ultimax practice, reserves, Heat and safe return passed");
  }catch(e){console.error(await s.text(),s.errors,missing);await s.shot("ultimax-error");throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
