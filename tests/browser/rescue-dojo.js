"use strict";
const T=require("./lib"),assert=require("node:assert/strict"),{plan}=require("./rescue-walkthrough");
(async()=>{
  // One type course remains. Play every floor with normal keyboard controls.
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:65,Squirtle:65},
      cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17,...Array.from({length:16},(_,i)=>76+i)],
      story:["awake","friends","Team Meanies","Team formation","Luminous Cave"]});
  },{map:"MakuhitaDojo",x:17,y:15,facing:"up"},{storage:{"pokemon-sound":"off"},out:"/tmp/dojo",onMissing:path=>missing.push(path)});
  const until=async fn=>{
    for(let i=0;i<60;i++){
      if(await s.eval(fn))return;
      await s.press("z",130);
    }
    throw Error(await s.text());
  };
  const menu=()=>until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="choice");
  const courses=()=>until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="courses");
  const stats=()=>s.eval(()=>{
    const t=Game.player.realms.rescue;
    return [t.money,t.rescues,RescueBag.amount(t,73)];
  });
  const chord=async keys=>{
    for(const k of keys)await s.page.keyboard.down(k);
    await s.wait(76);
    for(const k of keys.reverse())await s.page.keyboard.up(k);
  };
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    const [money,rescues,ginseng]=await stats();
    await s.press("z");await menu();await s.shot("welcome");
    await courses();await s.shot("courses");
    await s.press("ArrowRight");await s.shot("second");
    await s.press("ArrowRight");await s.shot("third");
    await s.press("x");await menu();await courses();
    await until(()=>Game.player.realms.rescue.run?.zone===75);
    await s.wait(1200);
    const floors=new Set();
    for(let i=0;i<450;i++){
      if(!await s.eval(()=>!!Game.player.realms.rescue.run))break;
      const a=await s.eval(plan,75);
      if(a.busy||a.end){await s.press("z",110);continue;}
      if(!floors.has(a.depth)){
        floors.add(a.depth);console.log("Floor",a.depth);await s.shot("floor-"+a.depth);
      }
      assert(!a.blocked,JSON.stringify(a));
      const keys=[["Down"],["Down","Right"],["Right"],["Up","Right"],["Up"],["Up","Left"],["Left"],["Down","Left"]][a.d].map(d=>"Arrow"+d);
      if(a.attack){await chord(["c",...keys]);await s.press("z",65);}
      else await chord([...(keys.length===2?["r"]:[]),...keys]);
      await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing||!Game.player.realms.rescue.run,null,{timeout:500}).catch(()=>{});
    }
    assert(await s.eval(()=>Game.player.realms.rescue.cleared.includes(75)));
    await until(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label").includes("placed outside"));
    await s.shot("doll");
    await until(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label").includes("Ginseng"));
    await s.shot("ginseng");
    await until(()=>Overworld.idle());
    assert.deepEqual(await stats(),[money,rescues,ginseng+1]);
    assert.deepEqual([...floors],[1,2,3]);
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Normal Maze, course pages, cancellation and completion rewards passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
