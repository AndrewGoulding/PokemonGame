"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{p.realms.area="hub";p.realms.rescue.hero="Pikachu";p.realms.rescue.cleared=[0];},
    {map:"MysteryDungeon",x:32,y:20,facing:"up"},{out:"/tmp/new-dungeons",onMissing:path=>{if(path!=="/favicon.ico")missing.add(path);}});
  const waitMenu=async name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:10000});
  const run=()=>s.eval(()=>Game.player.realms.rescue.run);
  const press=async(...keys)=>{for(const k of keys)await s.press(k);};
  try{
    await s.boot();await press("m");await waitMenu("start");
    await press("ArrowDown","z");await waitMenu("multichoice");
    await s.shot("groups");await press("z");await waitMenu("multichoice");
    await press("ArrowDown");await s.shot("list");await press("z");
    await waitMenu("yesno");await press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="TinyWoods"&&Overworld.idle());
    assert.equal((await run()).zone,1);
    await s.wait(3400);await s.shot("thunderwave");
    const before=await run();
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();assert.deepEqual(await run(),before);
    for(let depth=1;depth<=5;depth++){
      const dir=await s.eval(async()=>{
        const k=Rescue.floor.goal;
        const [delta,dir]=[[1,"left"],[-1,"right"],[56,"up"],[-56,"down"]].find(([d])=>!WORLD_MAPS.TinyWoods.collision[k+d]);
        await Overworld.teleport({map:"TinyWoods",x:(k+delta)%56,y:Math.floor((k+delta)/56),facing:dir});
        return dir;
      });
      await s.walk(dir,1);
      for(let n=0;n<40&&!await s.eval(()=>Overworld.idle());n++)await press("z");
      if(depth<5)assert.equal((await run()).depth,depth+1);
    }
    assert.equal(await s.eval(()=>Overworld.position().map),"MysteryDungeon");
    assert.deepEqual((await s.player()).realms.rescue.cleared,[0,1]);
    assert.deepEqual([...missing],[]);
    console.log("Thunderwave Cave selection, save, all five exits and return passed.");
  }finally{await s.shot("last");await s.close();assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);}
})();
