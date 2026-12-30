"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue;
    Object.assign(t,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"],
      levels:{Pikachu:50,Squirtle:50},team:["Squirtle"],iq:{Squirtle:63},bag:[],berries:0,reviverSeeds:0,escapeOrbs:0});
    for(const id of [88,88,78,62,74,60,79,80,81,64,82,78])RescueItems.receive(t,id);
    p.location=Rescue.begin(t,0,351);
    // Tiny Woods with the floor cleared and Squirtle directly south of Pikachu.
    Object.assign(t.run,{taken:Rescue.floor.spawns.slice(),aim:0,rng:2,tactics:{Squirtle:9}});
  },null,{storage:{"pokemon-sound":"off"},out:"/tmp/toss/screens",onMissing:path=>missing.push(path)});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,r=t.run;
    return {turn:r.windActions||0,level:t.levels.Squirtle,held:t.held.Squirtle,iq:t.iq.Squirtle,
      stats:t.gummiStats?.Squirtle,fx:r.allyFx?.Squirtle,rng:r.rng,bag:t.bag};
  });
  async function toss(turn,name){
    await s.wait(490);
    await s.press("Backspace");
    await s.page.waitForSelector('.rescue-opening[data-mode="items"]',{timeout:6000});
    await s.press("z");await s.press("ArrowUp");await s.press("ArrowUp");
    const label=await s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
    assert(label.includes(name)&&label.includes("Throw"),label);
    if(turn===3)await s.shot("protein");
    await s.press("z");
    await s.page.waitForFunction(i=>Game.player.realms.rescue.run.windActions===i,turn,{timeout:8000});
    await s.wait(510);
    if([1,2,4,5,10].includes(turn))await s.shot("turn-"+turn);
    const v=await state();
    console.log(turn,name,v.iq,v.level,v.stats,v.fx);
    return v;
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1100);
    console.log(await state());
    const first=await toss(1,"Blue Gummi");
    assert.equal(first.held,88);assert.equal(first.iq,63);
    assert.equal((await toss(2,"Blue Gummi")).iq,70);
    assert.equal((await toss(3,"Protein")).stats.atk,3);
    assert.equal((await toss(4,"Life Seed")).stats.hp,3);
    assert.equal((await toss(5,"Joy Seed")).level,51);
    assert.equal((await toss(6,"Doom Seed")).level,50);
    await toss(7,"Calcium");await toss(8,"Iron");
    assert.deepEqual((await toss(9,"Zinc")).stats,{atk:3,hp:3,spAtk:3,def:3,spDef:3});
    assert((await toss(10,"Hunger Seed")).fx.hungry);
    assert(!(await toss(11,"Apple")).fx.hungry);
    // Give the last Protein to Squirtle and accept the held Gummi in exchange.
    await s.wait(500);
    for(const key of ["Backspace","z","ArrowDown","z","ArrowDown","z","z"])await s.press(key);
    await s.page.waitForFunction(()=>Game.player.realms.rescue.run.windActions===12,null,{timeout:8000});
    await s.wait(600);await s.shot("item-master");
    const final=await state();
    assert.equal(final.held,undefined);
    assert.equal(final.stats.atk,6);
    assert.deepEqual(final.bag,[[88,1]]);
    console.log("Item Master passed",final);
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){console.error(await state(),s.errors);await s.shot("error");throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
