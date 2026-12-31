"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",
      cleared:[0,1,2,17],story:["friends","Team formation","Luminous Cave",...RescueFriends.areas.map(a=>a.name)]});
    p.location=Rescue.begin(t,2,351);
    t.run.messages=Array.from({length:18},(_,i)=>"Earlier turn "+(i+1));
  },null,{out:"/tmp/s21/screens",storage:{"pokemon-sound":"off"}});
  const key=k=>s.press(k,115);
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  const state=()=>s.eval(()=>{
    const {turns,rng,belly,hp}=Game.player.realms.rescue.run;
    return {turns,rng,belly,hp};
  });
  const idle=()=>s.page.waitForFunction(()=>Overworld.idle()&&!GbaMenus.showing,null,{timeout:9000});
  async function others(i){
    await idle();await s.wait(500);await key("Escape");
    for(let j=0;j<13&&await label()!=="Others";j++)await key("ArrowDown");
    assert.equal(await label(),"Others");
    await key("z");await s.page.waitForSelector('.rescue-opening[data-mode="choice"]');
    for(let j=0;j<i;j++)await key("ArrowDown");
    await key("z");
  }
  async function shot(name,expected){
    await s.wait(240);console.log(name,await label());
    if(expected)assert.equal(await label(),expected);
    await s.shot(name);
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await idle();await s.wait(1200);
    const start=await state();
    await key(".");await idle();await s.wait(550);
    const after=await state();assert(after.turns>start.turns);
    await s.page.keyboard.down("l");await key("x");await s.page.keyboard.up("l");
    await shot("shortcut","Message log");await key("ArrowUp");await shot("older");await key("x");
    await others(2);await shot("history","Message log");await key("x");
    await key("ArrowDown");await key("z");await shot("objectives","Mission objectives");await key("x");
    await key("ArrowDown");await key("z");await shot("potential","Potential recruits");
    await key("ArrowRight");await shot("recruited","Recruited Pokémon");await key("x");
    await key("ArrowDown");await key("z");await shot("hints","Hints");await key("z");
    for(const [i,name] of ["Controls","Orientation","Seeds","Moves","Range","Linking moves","Pokémon types"].entries()){
      if(i)await key("ArrowRight");
      await shot("hint-"+i,name);
    }
    await key("x");await shot("topics","Hints");await key("x");await shot("back","Others");
    await key("ArrowDown");
    await key("z");await key("z");await shot("settings");
    for(let i=0;i<5;i++){await key("ArrowRight");if(i<4)await key("ArrowDown");}
    await shot("changed");await key("x");await shot("confirm","Change the settings?");
    await key("z");await key("ArrowDown");await key("z");
    await key("ArrowRight");await key("x");await key("x");
    assert.equal(await s.eval(()=>Game.player.realms.rescue.windows),0);
    await key("z");await key("ArrowRight");await key("z");await key("z");
    await key("x");await idle();
    assert.deepEqual(await s.eval(()=>{
      const t=Game.player.realms.rescue;
      return Rescue.dungeonOptions.map(([,k])=>t[k]);
    }),[true,false,false,false,2,1]);
    assert.deepEqual(await state(),after);
    assert.deepEqual(s.errors.filter(x=>!x.includes("404")),[]);
    console.log("Dungeon information, shortcut and option changes passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
