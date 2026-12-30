"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",
      cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17,28,...Array.from({length:18},(_,i)=>75+i)],
      story:["awake","friends","Luminous Cave","Team formation","Sky Blue Plains",
        "Pond","Pond day","Pond plan","Plan day","Dugtrio returned"]});
  },{map:"MakuhitaDojo",x:17,y:15,facing:"up"},
  {storage:{"pokemon-sound":"off"},out:"/tmp/daily-events",onMissing:path=>missing.push(path)});
  const until=async fn=>{
    const deadline=Date.now()+90000;
    while(Date.now()<deadline){
      if(await s.eval(fn))return;
      await s.press("z",120);
    }
    throw Error(await s.text());
  };
  const capture=async name=>{await s.eval(()=>Screen.printed());await s.wait(200);await s.shot(name);};
  const count=()=>s.eval(()=>RescueBag.amount(Game.player.realms.rescue,73));
  try{
    await s.boot();
    const before=await count();
    await s.press("z");await until(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label").includes("placed outside"));
    await capture("bonsly");await until(()=>Overworld.idle());
    assert.equal(await count(),before+1);
    await s.press("z");await until(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label").includes("Ginseng"));
    await capture("ginseng");await until(()=>Overworld.idle());
    assert.equal(await count(),before+2);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    await s.press("z");await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="choice");
    assert.equal(await count(),before+2);
    await s.press("x");await until(()=>Overworld.idle());
    await s.eval(()=>Overworld.teleport({map:"WhiscashPond",x:9,y:20,facing:"up"}));
    await s.press("z");
    await until(()=>document.getElementById("textbox").textContent.includes("KO'd"));
    await capture("ekans");
    await until(()=>Overworld.idle()&&Game.player.realms.rescue.story.includes("Ekans"));
    // Advance the outing boundary without playing a separate dungeon.
    await s.eval(()=>{
      const t=Game.player.realms.rescue;
      t.marketDay++;RescueStory.nextDay(t);
      return Overworld.teleport({map:"PelipperPostOffice",x:11,y:17,facing:"left"});
    });
    await s.press("z");
    await s.page.waitForFunction(()=>document.getElementById("textbox").textContent.includes("Medicham"));
    await capture("next-day");await until(()=>Overworld.idle());
    assert.deepEqual(missing.filter(p=>p!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Dojo prizes, reload, Ekans at the pond and the next-day office visit passed.");
  }finally{await s.shot("last");await s.close();}
})();
