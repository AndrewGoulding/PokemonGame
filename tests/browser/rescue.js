"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{p.realms.area="hub";},{map:"MysteryDungeon",x:32,y:20,facing:"up"},{"storage":{"pokemon-sound":"off"},out:"/tmp/square",onMissing:path=>{if(path!=="/favicon.ico")missing.add(path); }});
  const at=()=>s.eval(()=>Overworld.position());
  const until=async fn=>{
    for(let i=0;i<480;i++){if(await s.eval(fn))return;
      if(await s.eval(()=>!!document.querySelector(".naming-canvas"))){
        await s.wait(850);await s.press("z");await s.press("m");await s.press("z");
        await s.page.waitForSelector(".naming-canvas",{state:"detached",timeout:5000});
      }else await s.press("z");}
    throw Error(JSON.stringify(await at()));
  };
  async function stepOnto(target){
    const dir=await s.eval(async target=>{
      const k=target==="enemy"?Number(Object.keys(Rescue.floor.objects).find(k=>Rescue.stats[Rescue.floor.objects[k]])):Rescue.floor.goal;
      const [delta,dir]=[[1,"left"],[-1,"right"],[56,"up"],[-56,"down"]].find(([d])=>!WORLD_MAPS.TinyWoods.collision[k+d]);
      await Overworld.teleport({map:"TinyWoods",x:(k+delta)%56,y:Math.floor((k+delta)/56),facing:dir});
      return dir;
    },target);
    if(target==="enemy"){
      const pos=await at();
      await s.page.keyboard.down("c");
      await s.walk(dir,1);
      await s.page.keyboard.up("c");
      assert.deepEqual(await at(),pos);
      assert.equal(await s.eval(()=>Game.player.realms.rescue.run.turns),0);
      await s.press("z");
    }else await s.walk(dir,1);
  }
  async function enter(){
    for(let i=0;i<6&&(await at()).y>15;i++)await s.walk("up",1);
    await until(()=>Overworld.position().map==="TinyWoods");
    await s.wait(3600);
  }
  try{
    await s.boot();await s.wait(2200);await s.shot("square");await enter();await s.shot("woods");
    const seed=await s.eval(()=>Game.player.realms.rescue.run.seed);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    const pos=await at();
    await s.page.reload();await s.boot();
    assert.deepEqual(await at(),pos);
    assert.equal(await s.eval(()=>Game.player.realms.rescue.run.seed),seed);
    await s.press("m");await s.wait(450);await s.shot("menu");
    await s.press("ArrowDown");
    await until(()=>Overworld.position().map==="MysteryDungeon"&&Overworld.idle());
    await s.wait(1600);await enter();
    assert.notEqual(await s.eval(()=>Game.player.realms.rescue.run.seed),seed);
    await stepOnto("enemy");
    await until(()=>Overworld.idle());
    assert.equal(await s.eval(()=>Game.player.realms.rescue.run.windActions),1);
    await s.wait(250); // Let the battle input debounce expire before waiting a turn.
    await s.press(".");
    await until(()=>Overworld.idle());
    assert.equal(await s.eval(()=>Game.player.realms.rescue.run.windActions),2);
    // Position just before each generated exit and take the last step normally.
    for(let depth=1;depth<=3;depth++){
      assert.equal(await s.eval(()=>Game.player.realms.rescue.run.depth),depth);
      await stepOnto("goal");
      await until(()=>Overworld.idle());
      await s.wait(1300);
    }
    assert.equal((await at()).map,"RescueBase");
    assert.equal(await s.eval(()=>Game.player.realms.rescue.rescues),1);
    assert.equal(await s.eval(()=>Game.player.realms.rescue.teamName),"A");
    assert.deepEqual([...missing],[]);
    console.log("Town, Tiny Woods, reload, retreat, fresh seed and rescue passed");
  }finally{
    console.log([...missing],await at());await s.shot("last");await s.close();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
