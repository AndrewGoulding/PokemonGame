"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",teamName:"Sunrise",
      cleared:[0,1,2,17],story:["friends","Team formation","Luminous Cave","Waterfall Lake"]});
    p.location=Rescue.home(t);
  },null,{out:"/tmp/check/ui",storage:{"pokemon-sound":"off"}});
  const press=k=>s.press(k,85),shot=async name=>{await s.wait(260);await s.shot(name);};
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:6000});
  const idle=()=>s.page.waitForFunction(()=>Overworld.idle()&&!GbaMenus.showing,null,{timeout:7000});
  const select=async label=>{
    for(let i=0;i<12;i++){
      if(await s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"))===label)return;
      await press("ArrowDown");
    }
    throw Error("Missing "+label);
  };
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    await s.wait(450);await press("Escape");await menu("start");await select("Others");await press("z");await select("Records");await shot("base");
    await press("z");await menu("multichoice");await press("ArrowUp");await shot("records");
    await press("z");await menu("multichoice");await shot("visitors");
    await press("z");await menu("yesno");await shot("invite");
    await press("x");await idle();
    assert(!await s.eval(()=>Game.player.realms.rescue.recruits.includes("Magikarp")));
    await s.wait(450);await press("Escape");await menu("start");await select("Others");await press("z");await select("Records");
    await press("z");await press("ArrowUp");await press("z");await press("z");await menu("yesno");
    await press("z");await menu("dialogue");await shot("joined");await press("z");await menu("yesno");
    await press("z");await menu("name");await shot("naming");
    await press("z");await press("m");await press("z");await idle();
    assert(await s.eval(()=>Game.player.realms.rescue.nicknames.Magikarp));
    await s.wait(450);await press("Escape");await menu("start");await select("Others");await press("z");await select("Game Options");
    await press("z");await menu("option");await shot("options");
    for(let i=0;i<5;i++)await press("ArrowDown");
    await press("ArrowRight");
    await shot("red");await press("ArrowLeft");await press("x");
    await menu("start");await press("x");await idle();
    for(const zone of [0,2]){
      // Controlled save one step from the generated stairs. Walk onto the
      // original goal tile using the keyboard and check the next floor.
      const key=await s.eval(zone=>{
        const p=Game.player,t=p.realms.rescue;
        if(t.run)Rescue.endRun(t);
        p.location=Rescue.begin(t,zone,351);
        const f=Rescue.floor;
        for(const [d,key] of [[1,"ArrowRight"],[-1,"ArrowLeft"],[56,"ArrowDown"],[-56,"ArrowUp"]]){
          const k=f.goal-d;
          if(f.tiles[k]!==1||f.objects[k]||f.traps?.[k])continue;
          Object.assign(p.location,{x:k%56,y:Math.floor(k/56)});
          if(!Save.write(p).ok)throw Error("Unable to save fixture");
          return key;
        }
        throw Error("No approach");
      },zone);
      await s.page.reload({timeout:90000});await s.boot();await idle();await s.wait(1500);
      await shot(zone?"up":"down");
      await s.wait(450);await press("Escape");await menu("start");await shot("dungeon");
      await select("Others");await press("z");await menu("multichoice");await shot("others");
      for(let j=0;j<(zone?4:3);j++)await press("ArrowDown");
      await press("z");await s.page.waitForSelector('.rescue-opening[data-mode="pages"]',{timeout:5000});
      await shot(zone?"recruits":"objective");await press("x");await press("x");await idle();
      await s.wait(400);await press(key);await menu("multichoice");await shot("stairs");
      await press("ArrowDown");await press("z");await menu("dialogue");await shot("info");await press("z");
      await menu("multichoice");await press("x");await idle();
      assert.equal(await s.eval(()=>Game.player.realms.rescue.run.depth),1);
      await s.wait(450);await press("Escape");await menu("start");await select("Ground");await press("z");await menu("multichoice");await press("z");
      await s.page.waitForFunction(()=>Game.player.realms.rescue.run.depth===2);
      await idle();await shot(zone?"steel-2f":"woods-b2f");
      console.log("Traversed",zone);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Visitor, nickname, options and both stair directions passed.");
  }catch(e){console.error(e,s.errors.slice(0,3));await s.shot("failed");process.exitCode=1;}
  finally{await s.close();}
})();
