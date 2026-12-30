"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(null,{map:"PalletTown",x:10,y:10},{onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);},out:process.env.RUN_OUT||"/tmp/double-run"});
  const next=async fn=>{
    for(let i=0;i<180;i++){
      if(await s.eval(fn))return;
      await s.press("x",65);
    }
    throw Error(await s.text());
  };
  try{
    await s.boot();
    await s.eval(()=>{
      Overworld.hide();
      document.querySelector("#world").classList.add("hidden");
      document.querySelector("#field").classList.remove("hidden");
      Screen.setCharDelay(0);
      const mon=(species,level=50)=>({species,level,moves:["Splash"]});
      const menu=GbaMenus.battleAction;
      window.prompts=[];
      GbaMenus.battleAction=(canvas,opts)=>{prompts.push(opts.name);return menu(canvas,opts);};
      BattleScreen.run({wild:true,format:"doubles",seed:4,trainer:"player_character",terrain:"grass",
        p1:{name:"Red",team:[mon("Slowpoke",5),mon("Raichu",99)]},
        p2:{name:"Wild",team:[mon("Pidgey"),mon("Rattata")]},
        opponent:()=>[0,1].map(()=>({type:"move",move:0}))
      }).then(result=>window.result=result);
    });
    const run=async label=>{
      await s.press("ArrowRight");await s.press("ArrowDown");await s.shot(label);await s.press("z");
    };
    await next(()=>GbaMenus.showing==="battle");
    await run("first");
    await s.page.waitForFunction(()=>BattleScreen._test.battle.runAttempts===1,null,{timeout:5000});
    assert.deepEqual(await s.eval(()=>prompts),["Slowpoke"]);
    await s.wait(600);await s.shot("failed");
    await next(()=>GbaMenus.showing==="battle");
    assert.deepEqual(await s.eval(()=>prompts),["Slowpoke","Slowpoke"]);
    await s.press("z");await s.press("z");
    await s.page.waitForFunction(()=>prompts.length===3);
    await run("second");
    await s.page.waitForFunction(()=>BattleScreen._test.battle.escaped);
    await s.wait(600);await s.shot("escaped");
    const events=await s.eval(()=>BattleScreen._test.battle.events);
    assert.deepEqual(events.filter(e=>e[0].startsWith("-run")).map(e=>e[0]),["-runfail","-run"]);
    assert(!events.some(e=>e[0]==="move"&&e[1].startsWith("p1")));
    await next(()=>!!window.result);
    assert.equal(await s.eval(()=>window.result.outcome),"ran");
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Double battle failed Run, skipped partner command and second-slot escape passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
