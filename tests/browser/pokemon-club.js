"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(()=>{}, {map:"VermilionCity_PokemonFanClub",x:14,y:6,facing:"up"});
  try {
    await s.boot();
    await s.shot("pokemon-club");
    const stage=()=>s.eval(()=>document.querySelector("#overlay-full").dataset.duel);
    for(let i=0;i<18&&!await stage();i++)await s.press("z",300);
    assert.equal(await stage(),"decks");
    await s.press("m");
    assert.equal(await stage(),"sets");
    await s.press("z");await s.press("z");
    assert.equal(await stage(),"setup");
    for(let i=0;i<8&&await stage()==="setup";i++)await s.press("z");
    assert.equal(await stage(),"main");
    await s.shot("pokemon-card-match");
    await s.press("x");await s.press("ArrowRight");await s.press("z");
    assert.equal(await stage(),undefined);
    assert.equal(await s.eval(()=>Overworld.position().map),"VermilionCity_PokemonFanClub");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Fan Club challenge, featured deck, setup and return passed.");
  }catch(e){await s.shot("pokemon-club-error");console.log(s.errors.slice(-3));throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
