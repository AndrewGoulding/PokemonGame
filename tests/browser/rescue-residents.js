"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0],story:["awake"]});
  },{map:"MakuhitaDojo",x:17,y:15,facing:"up"},
  {storage:{"pokemon-sound":"off"},out:"/tmp/residents",onMissing:path=>missing.push(path)});
  const place=(map,x,y,facing="up")=>s.eval(pos=>Overworld.teleport(pos),{map,x,y,facing});
  const until=async fn=>{
    for(let i=0;i<140;i++){
      if(await s.eval(fn))return;
      await s.press("z",110);
    }
    throw Error(await s.text());
  };
  const idle=()=>until(()=>Overworld.idle());
  const menu=()=>until(()=>GbaMenus.showing==="multichoice");
  const shot=async(text,name)=>{
    await s.page.waitForFunction(t=>[document.querySelector(".rescue-opening")?.getAttribute("aria-label"),
      document.getElementById("textbox").textContent].some(v=>v?.replace(/\s+/g," ").includes(t)),text,{timeout:12000});
    await s.eval(()=>Screen.printed());await s.wait(250);
    await s.shot(name);
  };
  try{
    await s.boot();
    await s.press("z");await shot("no one inside","construction");await idle();
    await s.eval(()=>{const t=Game.player.realms.rescue;t.cleared.push(1,2,3);t.story.push("friends");});
    await s.press("z");await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="choice");await s.shot("dojo");
    await s.press("ArrowDown");await s.press("z");await until(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label").includes("founded"));await s.shot("info");
    await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="choice");await s.press("x");await idle();
    await place("WhiscashPond",11,19,"left");
    await s.press("z");await shot("Metapod","metapod");await idle();
    await place("PelipperPostOffice",21,20,"down");
    await s.press("z");await shot("sea vast","seaside");await idle();
    await s.eval(()=>{
      const t=Game.player.realms.rescue;
      t.cleared.push(4,5,7,8,9,11,13,42,15,17);
      t.story.push("Luminous Cave","Team formation");
    });
    await place("PelipperPostOffice",21,19);
    await s.press("z");await menu();await s.press("z");
    await shot("Papa still","reunion");await idle();
    assert(await s.eval(()=>Game.player.realms.rescue.story.includes("Dugtrio returned")&&Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    await place("PelipperPostOffice",21,20,"down");
    await s.press("z");await shot("papa is so special","after-reload");await idle();
    assert.deepEqual(missing.filter(p=>p!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Construction, dojo Info, Metapod, the seaside and the reunion across reload passed.");
  }finally{await s.shot("last");await s.close();}
})();
