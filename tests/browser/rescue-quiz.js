"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.realms.area="hub";},{map:"PokemonHub",x:13,y:5,facing:"up"},{out:"/tmp/quiz",init:()=>{
    // Simulate the origin boundary encountered when launching from disk.
    const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");
    Object.defineProperty(HTMLImageElement.prototype,"src",{...src,set(v){
      src.set.call(this,v==="assets/world/rescue/portraits.png"?new URL(v,location.href.replace("localhost","127.0.0.1")).href:v);
    }});
  }});
  const until=async fn=>{
    for(let i=0;i<300;i++){if(await s.eval(fn))return;await s.press("z");}
    throw Error(await s.text());
  };
  try{
    await s.boot();
    assert(await s.eval(async()=>{
      const state={};
      let previews=0;
      const ok=await RescueScreen.quiz(state,async(prompt,x,y,options,opts)=>{
        if(opts?.under){
          const px=new Uint8Array(240*160*4);
          opts.under({fill(){},text(){},textWidth(){return 1;},px},0);
          if(px.some(Boolean))previews++;
        }
        return 0;
      });
      return ok&&state.hero&&state.partner&&previews===2;
    }));
    await until(()=>GbaMenus.showing==="multichoice"&&document.getElementById("textbox").textContent.includes("match is"));
    await s.shot("match");
    await s.press("ArrowDown");await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice"&&document.getElementById("textbox").textContent.includes("playable"));
    for(let i=0;i<9;i++)await s.press("ArrowDown");
    await s.shot("picker");await s.press("z");
    await until(()=>Overworld.position().map==="MysteryDungeon"&&Overworld.idle());
    await s.page.waitForFunction(()=>Overworld.position().map==="MysteryDungeon"&&Overworld.idle());
    assert.equal((await s.player()).realms.rescue.hero,"Chikorita");
    await s.shot("town");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).realms.rescue.hero,"Chikorita");
    for(let i=0;i<5;i++)await s.walk("up",1);
    await until(()=>Overworld.position().map==="TinyWoods");
    // B24E lvmp Chikorita gains 7 HP by the project's level-5 start.
    const entry=await s.eval(()=>{
      const team=Game.player.realms.rescue;
      return [RescueProgress.level(team,team.hero),team.run.hp,Rescue.leaderStats(team)[0]];
    });
    assert.deepEqual(entry,[5,30,30]);
    await s.wait(3500);await s.shot("woods");
    console.log("Quiz, scrolling picker, save reload and starter in Tiny Woods passed.");
  }finally{
    await s.shot("last");await s.close();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
