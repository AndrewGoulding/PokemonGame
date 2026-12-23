"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.ultimaxExp={player:15000}; // Match the level 25 sparring partners.
    p.race="saiyan";p.body="male";
    p.party=["Bulbasaur","Charizard","Politoed","Squirtle","Eevee","Abra"].map(name=>Party.create(name,25));
    p.realms.ultimaxPokemon=p.party.map(m=>m.personality);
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
    const partyText=await s.page.locator(".um-team").innerText();
    assert.match(partyText,/Saiyan/);assert.doesNotMatch(partyText,/Partner|Yakuza/);
    await press("ArrowDown");await s.shot("ultimax-trait");
    await press("ArrowRight");
    assert.match(await s.page.locator(".um-pages").innerText(),/2 \/ /);
    await press("z","ArrowDown","ArrowDown","z","m");
    await wait(".um-fight");
    await s.wait(500);await s.shot("ultimax-fight");
    assert.match(await s.page.locator(".um-fight header").innerText(),/Rain Dance/);
    await press("ArrowRight","z");await s.shot("ultimax-ki");
    assert.match(await s.page.locator(".um-actions").innerText(),/Ki Blast/);
    await press("m");
    assert.match(await s.page.locator(".um-actions").innerText(),/Guard Break/);
    await press("m","z","z");
    await press("ArrowRight","z","z","z","z","z","z");
    const panel=s.page.locator(".um-actions");
    const first=await panel.innerText();
    assert.match(first,/Continue/);
    await s.wait(2000);
    assert.equal(await panel.innerText(),first);
    for(let i=0;i<60&&(await panel.innerText()).includes("Continue");i++)await press("z");
    assert.match(await panel.innerText(),/RED ·/);
    await s.shot("ultimax-round");
    assert.match(await s.page.locator(".um-fight header").innerText(),/Sunny Day/);
    assert.match(await s.page.locator(".um-card").first().innerText(),/Ki [0-9]+/);
    await press("ArrowDown","ArrowRight","z");
    await s.page.waitForFunction(()=>document.querySelector(".um-actions")?.textContent.includes("Continue"));
    await press("z","x");await s.wait(500);
    assert.deepEqual((await s.player()).party,before);
    assert.equal((await s.player()).realms.ultimaxVitals.player.spent,2);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Ultimax practice, reserves, Ki and safe return passed");
  }catch(e){console.error(await s.text(),s.errors,missing);await s.shot("ultimax-error");throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
