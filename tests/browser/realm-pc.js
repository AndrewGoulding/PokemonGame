"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    Object.assign(p.realms,{area:"hub",debtCollected:true,metNishiki:true});
    p.boxes[3][4]=Party.create("Pikachu",12);
  },{map:"RealmHub",x:13,y:4,facing:"up"},{onMissing:url=>{if(url!=="/favicon.ico")missing.push(url);}});
  const names=()=>s.eval(()=>UltimaxParty.roster(Game.player).map(f=>f.name));
  const pc=async()=>{
    await s.press("z",60);
    await s.page.waitForSelector(".um-pc",{timeout:5000});
  };
  try{
    await s.boot();
    const before=await s.player();
    assert.deepEqual(await names(),["RED","Kiryu","Nishiki"]);
    await s.shot("realm-pc-terminal");
    await pc();
    await s.press("z",60);await s.press("ArrowRight",60);await s.press("z",60);
    await s.shot("realm-pc");
    await s.press("ArrowRight",60);await s.press("ArrowDown",60);await s.press("z",60);
    await s.shot("realm-pc-allies");
    await s.press("x",400);
    assert.deepEqual(await names(),["RED","Kiryu","Charizard","Pikachu"]);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.deepEqual(await names(),["RED","Kiryu","Charizard","Pikachu"]);
    await pc();await s.press("z",60);await s.press("ArrowLeft",60);
    await s.press("ArrowDown",60);await s.press("z",60);await s.press("x",400);
    assert.deepEqual(await names(),["RED","Kiryu","Nishiki","Pikachu"]);
    const after=await s.player();
    assert.deepEqual(after.party,before.party);assert.deepEqual(after.boxes,before.boxes);
    assert.deepEqual(missing,[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Realm PC party and box selection, save reload and removal passed.");
  }catch(e){await s.shot("realm-pc-error");console.error(s.errors,missing);throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
