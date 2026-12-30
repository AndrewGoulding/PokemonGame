"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0],story:["awake"]});
  },{map:"RescueBase",x:25,y:22,facing:"right"},{storage:{"pokemon-sound":"off"},out:"/tmp/square-events",onMissing:path=>missing.push(path)});
  const until=async fn=>{
    for(let i=0;i<140;i++){if(await s.eval(fn))return;await s.press("z",90);}
    throw Error(await s.text());
  };
  const place=async(x,y,facing)=>s.eval(async pos=>Overworld.teleport(pos),{map:"MysteryDungeon",x,y,facing});
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});await s.boot();
    await s.walk("right",1);
    await until(()=>document.getElementById("textbox").textContent.includes("Kecleon Shop"));
    await s.wait(400);await s.shot("tour");
    await until(()=>Overworld.idle()&&Game.player.realms.rescue.story.includes("squareTour"));
    await s.eval(()=>{const t=Game.player.realms.rescue;t.cleared.push(1,2);t.story.push("friends");});
    await place(36,19,"up");
    await s.press("z");
    await s.page.waitForFunction(()=>document.getElementById("textbox").textContent.includes("Bellsprout"));
    await s.wait(650);await s.shot("dojo-news");
    await until(()=>Overworld.idle());
    await s.eval(()=>Game.player.realms.rescue.cleared.push(3,4,5,7,8,9,11,13));
    await place(20,17,"up");await s.press("z");
    await until(()=>document.getElementById("textbox").textContent.includes("I am so sorry"));
    await s.shot("apology");
    const shop=()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes("Kecleon Wares");
    await until(shop);await s.press("x");await s.press("z");await s.page.waitForFunction(()=>Overworld.idle());
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();await s.press("z");
    await s.page.waitForFunction(shop);
    await s.shot("shop");await s.press("x");await s.press("z");await s.page.waitForFunction(()=>Overworld.idle());
    // Only seed the two visitor draws, then cross from the base normally.
    await s.eval(async()=>{
      const team=Game.player.realms.rescue;
      team.cleared.push(42,15,17);
      team.story.push("Medicham","Lombre","Luminous Cave");
      team.marketDay=23;
      const roll=RescueRecords.enterSquare;
      RescueRecords.enterSquare=(s,from)=>{
        RescueRecords.enterSquare=roll;
        const draws=[0,.9];
        roll(s,from,()=>draws.shift());
      };
      await Overworld.teleport({map:"RescueBase",x:25,y:22,facing:"right"});
    });
    await s.walk("right",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="MysteryDungeon"&&Overworld.idle());
    assert(await s.eval(()=>RescueRecords.droppedApple(Game.player.realms.rescue)));
    await place(35,16,"up");await s.press("z");
    await until(()=>GbaMenus.showing==="multichoice");await s.shot("visitor");
    await s.press("z");await until(()=>Overworld.idle());
    assert.deepEqual(await s.eval(()=>{
      const t=Game.player.realms.rescue;
      return [t.records.nextSquareRoll,RescueRecords.droppedApple(t),RescueBag.amount(t,43)];
    }),[27,false,1]);
    assert.deepEqual(missing.filter(p=>p!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Square tour, direct conversation, purple counter and reload passed.");
  }finally{await s.shot("last");await s.close();}
})();
