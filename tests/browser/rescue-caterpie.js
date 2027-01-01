"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue;
    Object.assign(t,{hero:"Mudkip",partner:"Charmander",story:["awake"]});
    Rescue.begin(t,0,351);
    Rescue.advance(t);
    p.location=Rescue.advance(t);
    const f=Rescue.floor;
    assert.equal(t.run.depth,3);
    assert(!f.target);
    for(const [delta,facing] of [[1,"right"],[-1,"left"],[56,"down"],[-56,"up"]]){
      const k=f.goal-delta;
      if(f.tiles[k]!==1||f.objects[k]||f.traps?.[k])continue;
      Object.assign(p.location,{x:k%56,y:Math.floor(k/56),facing});
      Rescue.explore(t.run,k);
      return;
    }
    throw Error("No approach to Tiny Woods stairs");
  },null,{out:"/tmp/rescue-caterpie",storage:{"pokemon-sound":"off"}});
  const view=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  const mode=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:7500});
  try{
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.wait(2300);
    await s.shot("floor");
    await s.press("Escape");await mode("start");
    await s.shot("start");
    for(const title of ["Moves","Items","Team","Others","Ground"]){
      assert.equal(await view(),title);
      await s.press("ArrowDown");
    }
    await s.press("x");await s.wait(500);
    const facing=await s.eval(()=>Overworld.position().facing);
    await s.press("Arrow"+facing[0].toUpperCase()+facing.slice(1),90);
    await mode("multichoice");
    assert.match(await view(),/Stairs/);
    await s.shot("stairs");
    await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="Caterpie:"]',{timeout:15000});
    await s.page.waitForSelector('.rescue-opening[data-portrait="50"]',{timeout:3000});
    await s.shot("rescue");
    await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="Mommy"]');
    await s.press("z");
    await s.page.waitForSelector('.rescue-opening[data-portrait="13"][aria-label*="Charmander"]');
    await s.shot("partner");
    // Keep B24E's mid-speech wait. Butterfree's second line belongs to
    // the same window and must remain hidden until the next A press.
    for(const label of ["Huh?", "Charmander:", "My baby's safe..."]){
      await s.press("z");
      await s.page.waitForFunction(label=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes(label),label);
    }
    assert.doesNotMatch(await view(),/thank you properly|#W/);
    await s.shot("butterfree");
    await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="thank you properly"]');
    assert.match(await view(),/My baby's safe/);
    await s.shot("thanks");
    assert(await s.eval(()=>Game.player.realms.rescue.cleared.includes(0)));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Tiny Woods B3F stairs led to Caterpie's rescue.");
  }finally{await s.shot("last");await s.close();}
})();
