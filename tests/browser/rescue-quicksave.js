"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:75,Squirtle:75},
      cleared:[0,1,17,19,27],story:["awake","friends","Team formation","Luminous Cave","Dive"],
      money:768,bank:402});
    p.location=Rescue.home(t);
  },null,{out:"/tmp/quick/browser",storage:{"pokemon-sound":"off","pokemon-options":JSON.stringify({textSpeed:2})}});
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:9000});
  const idle=()=>s.page.waitForFunction(()=>Overworld.idle()&&!GbaMenus.showing);
  const until=async fn=>{
    for(let i=0;i<40;i++){
      if(await s.eval(fn))return;
      await s.press("z",75);
    }
    throw Error(await s.text());
  };
  const saved=()=>s.eval(()=>JSON.parse(localStorage.getItem(Save.KEY)).rescueSave);
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,r=t.run;
    return {...Overworld.position(),zone:r.zone,depth:r.depth,seed:r.seed,hp:r.hp,belly:r.belly,
      rng:r.rng,turns:r.turns,wind:r.windActions,board:r.board.foes.map(v=>[v.id,v.k,v.hp])};
  });
  async function start(first){
    await s.press("Escape");await menu("start");await s.wait(350);
    if(first)await s.press("ArrowDown");
    await s.press("z");
  }
  const suspend=async ()=>{
    await s.press("Escape");await menu("start");await s.wait(350);
    for(let i=0;i<5;i++){
      if(await s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")==="Others"))break;
      await s.press("ArrowDown");
    }
    await s.press("z");await menu("multichoice");
    await s.press("ArrowDown");await s.press("z");
    await s.page.waitForSelector('.rescue-opening[data-mode="choice"]',{timeout:5000});
  };
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    const index=await s.eval(()=>{
      const t=Game.player.realms.rescue;
      return Rescue.groups.slice(0,-1).flatMap(g=>g[1]).filter(id=>!RescueStory.lock(t,id)).indexOf(27);
    });
    assert(index>=0);
    await start(true);await menu("multichoice");await s.wait(300);
    for(let i=0;i<index;i++)await s.press("ArrowDown",65);
    await s.shot("destination");await s.press("z");await menu("yesno");await s.press("z");
    await until(()=>GbaMenus.showing==="yesno");await s.shot("departure-warning");await s.press("z");
    await until(()=>Game.player.realms.rescue.run?.zone===27&&Overworld.idle());
    assert.deepEqual(await saved(),{kind:"departure",zone:27});
    await s.wait(650);await s.press(".");
    await s.page.waitForFunction(()=>Game.player.realms.rescue.run.windActions>0);
    await idle();await s.wait(300);
    const before=await state();assert(before.wind>0);
    await suspend();await s.shot("suspend-menu");await s.press("x");await idle();
    assert.deepEqual(await state(),before);
    await suspend();await s.press("z");
    await until(()=>GbaMenus.showing==="yesno");
    await s.shot("quicksave");await s.press("z");
    assert.equal((await saved()).kind,"quick");
    const next=s.page.waitForEvent("load",{timeout:90000});
    for(let i=0;i<18;i++){
      if(!await s.eval(()=>!!window.Game?.player).catch(()=>false))break;
      await s.press("z",80);
    }
    await next;
    await s.wait(1500);await s.presses("Enter",2,700);
    await until(()=>GbaMenus.showing==="yesno");
    await s.shot("resume-confirm");await s.press("x");
    await menu("main");assert.equal((await saved()).kind,"quick");
    await s.wait(450);await until(()=>GbaMenus.showing==="yesno");
    await s.press("z");
    await until(()=>!!window.Game?.player&&Overworld.idle());
    assert.equal((await saved()).kind,"interrupted");
    assert.deepEqual(await state(),before);
    await s.wait(650);await s.shot("resumed");console.log("Resumed",before.zone,before.depth,before.turns);
    await suspend();await s.press("ArrowDown");await s.press("z");
    await until(()=>GbaMenus.showing==="yesno");await s.shot("give-up");
    await s.press("z");await until(()=>!Game.player.realms.rescue.run&&Overworld.idle());
    await s.shot("return");
    const back=await s.eval(()=>JSON.parse(localStorage.getItem(Save.KEY)));
    assert(!back.rescueSave&&!back.realms.rescue.run);
    assert.equal(back.realms.rescue.money,0);assert.equal(back.realms.rescue.bank,402);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Buried Relic departure, quicksave, cancel, resume and Give Up passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
