"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",story:["awake"],cleared:[0]});
  },{map:"RescueBase",x:15,y:20,facing:"up"},{storage:{"pokemon-sound":"off"},
    out:"/tmp/yard",onMissing:path=>missing.push(path)});
  const place=(x,y,facing="up")=>s.eval(pos=>Overworld.teleport(pos),{map:"RescueBase",x,y,facing});
  const until=async fn=>{
    const end=Date.now()+180000;
    while(Date.now()<end){
      if(await s.eval(fn))return;
      await s.press("z",100);
    }
    throw Error(await s.text());
  };
  const idle=()=>until(()=>Overworld.idle());
  const shot=async name=>{await s.eval(()=>Screen.printed());await s.wait(180);await s.shot(name);};
  try{
    await s.boot();await place(15,17,"left");
    await s.press("z");await until(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("Mailbox"));
    await shot("partner");await idle();
    await place(16,16,"left");await s.press("z");
    await until(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("warning tag"));
    await shot("tag");await idle();
    await place(15,17);await s.press("z");
    await until(()=>GbaMenus.showing==="multichoice");
    await s.shot("mail");await s.press("ArrowDown");await s.press("z");
    await until(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("Why?"));await shot("why");
    await until(()=>GbaMenus.showing==="multichoice");await s.press("z");
    await until(()=>Game.player.realms.rescue.run?.zone===1&&Overworld.idle());
    await s.shot("thunderwave");
    await s.eval(async()=>{
      const t=Game.player.realms.rescue;
      Rescue.endRun(t);
      t.cleared.push(1,2,3,4,5,7,8,9,11,13,42);
      t.story.push("friends","Team Meanies");
      await Overworld.teleport({map:"RescueBase",x:15,y:20,facing:"up"});
    });
    await s.press("z");await until(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("Wynaut"));
    await shot("builders");await idle();
    await s.eval(()=>{
      const t=Game.player.realms.rescue;
      t.cleared.push(15,17);
      t.story.push("base","Luminous Cave","Team formation");
    });
    await s.press("z");
    await until(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("Medicham"));
    await shot("medicham");await until(()=>Game.player.realms.rescue.story.includes("Medicham")&&Overworld.idle());
    assert(await s.eval(()=>{
      const t=Game.player.realms.rescue;
      t.story.push("Lugia","Ho-Oh","Southern Island","Surf");
      t.marketDay++;RescueStory.nextDay(t);
      return t.baseMorning==="Meteor report"&&Save.write(Game.player).ok;
    }));
    await s.page.reload();await s.boot();
    await until(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("Xatu"));
    await shot("morning");await until(()=>Game.player.realms.rescue.story.includes("Meteor report")&&Overworld.idle());
    assert(await s.eval(()=>{
      const t=Game.player.realms.rescue;
      return !t.baseMorning&&!t.story.includes("Western expedition")&&Save.write(Game.player).ok;
    }));
    await s.page.reload();await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle()&&!RescueDirector.active);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    console.log("Mailbox, refusal, Thunderwave, builders, Medicham, morning priority and reload passed.");
  }finally{await s.shot("last");await s.close();}
})();
