"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.flags.registered="explorer-kit";},{map:"MtMoon_1F",x:2,y:5},{out:"/tmp/mining"});
  const until=fn=>s.page.waitForFunction(fn,null,{timeout:7000});
  const question=async text=>{
    await until(()=>GbaMenus.showing==="yesno");
    assert((await s.text()).replace(/\s+/g," ").includes(text),await s.text());
    await s.shot(text.includes("keep")?"again":"start");
  };
  const no=async()=>{
    await s.press("ArrowDown");await s.press("z");
    await until(()=>Overworld.idle());
  };
  try{
    await s.boot();await s.wait(1200);
    // Observe the generated boards without changing their contents or the RNG.
    await s.eval(()=>{
      const create=Mining.create;
      window.walls=[];
      Mining.create=(...args)=>{const wall=create(...args);walls.push(wall);return wall;};
    });
    for(const decline of [true,false]){
      await s.press("Backspace");
      await question("Would you like to mine?");
      if(decline){await no();assert.equal(await s.eval(()=>walls.length),0);}
      else await s.press("z");
    }
    for(const round of [0,1]){
      await s.page.waitForFunction(i=>walls.length===i+1,round,{timeout:5000});
      for(let n=0;n<100;n++){
        const i=await s.eval(()=>{
          const w=walls.at(-1);
          if(w.over)return -1;
          if(walls.length===2)return 0;
          return w.treasures.flatMap(t=>t.cells).map(([x,y])=>y*w.width+x).find(i=>w.rock[i]);
        });
        if(i===-1)break;
        await s.page.locator('.dig-rock[data-i="'+i+'"]').click({force:true,timeout:2000});
      }
      assert.deepEqual(await s.eval(()=>[walls.at(-1).over,walls.at(-1).tired]),[true,round===1]);
      await s.wait(1000);
      for(let n=0;n<50&&!await s.eval(()=>GbaMenus.showing==="yesno");n++)await s.press("z",60);
      await question("Would you like to keep mining?");
      assert(await s.eval(()=>Game.player.flags.miningXp===walls.reduce((a,w)=>a+w.xp,0)));
      if(round===0)await s.press("z");
      else await no();
    }
    assert.equal(await s.eval(()=>walls.length),2);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Explorer Kit decline, clear, replay, exhaustion, XP and exit passed.");
  }finally{await s.shot("end");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
