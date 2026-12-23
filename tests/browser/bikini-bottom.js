"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.starter="Bulbasaur";
    p.realms.visited=true;
    p.realms.bikiniStory="search";
    p.party=["Bulbasaur","Eevee","Squirtle"].map(name=>Party.create(name,5));
    p.realms.ultimaxPokemon=p.party.map(m=>m.personality);
  },{map:"BikiniBottom",x:11,y:13,facing:"up"},{out:"/tmp/bikini"});
  try{
    await s.boot();
    await s.eval(()=>{
      const draw=DivingHelmet.draw;
      window.helmets=0;
      DivingHelmet.draw=(...args)=>{window.helmets++;draw(...args);};
    });
    await s.walk("up",5);
    assert(await s.eval(()=>window.helmets>=4));
    await s.wait(500);
    await s.shot("trail");
    const visit=async map=>{
      await s.press("z");
      await s.page.waitForFunction(m=>Overworld.position().map===m,map,{timeout:6000});
      await s.wait(900);
    };
    const street=async x=>{
      for(let i=0;i<36;i++){
        const at=await s.eval(()=>Overworld.position());
        if(at.x===x)break;
        await s.walk(at.x<x?"right":"left",1);
      }
      await s.press("ArrowUp",45);  // Turn toward the front door without walking in.
    };
    for(const [x,map] of [[11,"BBMoai"],[5,"BBRock"],[17,"BBPineapple"],[24,"BBKrustyKrab"],[31,"BBTreedome"]]){
      await street(x);
      await s.shot(map+"-outside");
      await visit(map);
      await s.shot(map);
      await s.press("ArrowDown");
      await visit("BikiniBottom");
    }
    await street(11);
    await s.press("m");await s.wait(500);await s.press("z");
    await s.page.waitForSelector(".um-team",{timeout:8000});
    await s.shot("team");
    await s.press("m");
    await s.page.waitForSelector(".um-stage.bikini",{timeout:8000});
    await s.wait(800);
    await s.shot("match");
    assert.deepEqual(await s.page.locator(".um-foe > div").allTextContents().then(a=>a.map(x=>x.trim())),
      ["SpongeBob","Patrick","Mr. Krabs","Sandy"]);
    for(const k of ["ArrowDown","ArrowRight","z"])await s.press(k);
    await s.page.waitForFunction(()=>document.querySelector(".um-actions")?.textContent.includes("Continue"));
    await s.press("z");await s.page.waitForSelector(".um-team");
    await s.press("x");await s.wait(600);
    for(let i=0;i<10;i++){
      const pos=await s.eval(()=>Overworld.position());
      if(pos.y===13&&pos.facing==="down")break;
      await s.walk("down",1);
    }
    for(let i=0;i<40&&(await s.eval(()=>Overworld.position().map))!=="RealmHub";i++)await s.press("z");
    assert.equal(await s.eval(()=>Overworld.position().map),"RealmHub");
    await s.wait(800);
    await s.eval(()=>{window.helmets=0;});
    await s.walk("up",2);
    assert.equal(await s.eval(()=>window.helmets),0);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.close();}
})();
