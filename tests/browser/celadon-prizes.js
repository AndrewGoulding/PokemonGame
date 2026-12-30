"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    Object.assign(p.flags,{gotCoinCase:true,coins:8000,pokedex:false});
  },{map:"CeladonCity_GameCorner_PrizeRoom",x:4,y:4,facing:"up"},
  {onMissing:path=>missing.push(path),out:"/tmp/celadon-prizes",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    for(const [index,name,level,balance] of [[3,"Scyther",25,2500],[4,"Pinsir",18,0]]){
      for(let i=0;i<14&&!await s.eval(()=>GbaMenus.showing==="multichoice");i++)await s.press("z");
      assert.equal(await s.eval(()=>GbaMenus.showing),"multichoice");
      await s.wait(350);
      await s.presses("ArrowDown",index);
      await s.shot(name);
      await s.press("z");
      for(let i=0;i<45&&!await s.eval(()=>Overworld.idle());i++){
        const line=await s.eval(()=>document.getElementById("textbox").textContent);
        await s.press(/nickname/i.test(line)?"x":"z");
      }
      const p=await s.player();
      assert.equal(p.flags.coins,balance);
      assert.equal(p.party.at(-1).species,name);
      assert.equal(p.party.at(-1).level,level);
      assert(await s.eval(()=>Overworld.idle()));
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
