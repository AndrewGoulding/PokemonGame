"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Object.assign(p.realms,{area:"kamurocho",debtCollected:true,metNishiki:true,yen:572});
  },{map:"Kamurocho",x:65,y:79,facing:"down"});
  try{
    await s.boot();
    await s.press("m");await s.wait(600);await s.press("z");
    await s.page.waitForSelector(".km-map",{timeout:5000});
    await s.press("ArrowDown",55);
    assert.equal(await s.page.locator(".km-map p").textContent(),"Drinks on Pink Street");
    await s.press("x");await s.wait(600);
    await s.walk("down",1);
    const cues=["Nishikiyama","hag salad","Middle-aged","Gah!","fists","sobered","train","All’s well"];
    for(let i=0;i<600;i++){
      const [line,done]=await s.eval(()=>[document.querySelector("#textbox").textContent,Game.player.realms.pinkStreetFight]);
      if(done)break;
      if(cues.length&&line.includes(cues[0])){
        await s.shot("drinks-"+cues.length);
        cues.shift();
      }
      await s.press("z",30);
    }
    assert.deepEqual(cues,[]);
    assert((await s.player()).realms.pinkStreetFight);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert((await s.player()).realms.pinkStreetFight);
    assert.equal((await s.player()).realms.yen,572);
    await s.press("m");await s.wait(600);await s.press("z");
    await s.page.waitForSelector(".km-map",{timeout:5000});
    for(let i=0;i<3;i++)await s.press("ArrowUp",55);
    assert.equal(await s.page.locator(".km-map p").textContent(),"Pink Street");
    assert.deepEqual(await s.eval(()=>UltimaxParty.companions(Game.player.realms)),["kiryu","nishiki"]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Drinks marker, scene and reload passed.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
