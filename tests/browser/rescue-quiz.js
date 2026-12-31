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
    await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="Welcome!"]',{timeout:10000});
    await s.shot("welcome");
    assert(await s.eval(()=>{
      const screen=document.querySelector(".screen"),opening=screen.querySelector(".rescue-opening");
      return opening.offsetWidth===screen.clientWidth&&opening.offsetHeight===screen.clientHeight;
    }));
    await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="choice");
    await s.shot("question");
    const pixel=()=>s.eval(()=>document.querySelector(".rescue-opening").getContext("2d").getImageData(0,0,1,1).data.join());
    const first=await pixel();
    await s.page.waitForFunction(first=>document.querySelector(".rescue-opening").getContext("2d").getImageData(0,0,1,1).data.join()!==first,first);
    await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="reveal");
    await s.shot("reveal");
    await until(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label").includes("match is"));
    await s.shot("match");
    await s.press("ArrowDown");await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="playable"]');
    for(let i=0;i<9;i++)await s.press("ArrowDown");
    await s.shot("picker");await s.press("z");
    await until(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label").includes("Choose your partner"));
    await s.shot("partner");await s.press("z");
    await until(()=>!!document.querySelector(".naming-canvas"));
    await s.wait(950);await s.shot("default-name");
    await s.press("m");await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="Charmander"]');
    await s.press("x");await s.page.waitForSelector(".naming-canvas");await s.wait(950);
    for(let i=0;i<10;i++)await s.press("x");
    await s.press("ArrowDown");await s.press("ArrowDown");
    // Type B first, shoulder left, switch OVR to INS, then insert A.
    for(const key of ["ArrowRight","z","a","ArrowLeft","ArrowDown","ArrowLeft","z","ArrowRight","ArrowUp","z"])await s.press(key);
    await s.press("m");await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="Is the name AB OK"]');
    await s.shot("confirm");await s.press("z");
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await until(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("AB:"));
    await s.wait(350);await s.shot("awake");
    await until(()=>!!document.querySelector(".naming-canvas"));
    await s.wait(950);await s.shot("hero");
    for(let i=0;i<3;i++)await s.press("x");
    await s.press("ArrowDown");await s.press("ArrowDown");
    await s.press("ArrowRight");await s.press("z");await s.press("ArrowRight");await s.press("z");
    await s.press("m");await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="yesno");
    await s.page.waitForSelector('.rescue-opening[aria-label*="Is the name BC OK"]');
    await s.press("z");
    await s.page.waitForFunction(()=>/AB:.*BC/s.test((document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent)));
    await s.wait(350);await s.shot("reply");
    await until(()=>Overworld.position().map==="TinyWoods"&&Overworld.idle());
    await s.page.waitForFunction(()=>Overworld.position().map==="TinyWoods"&&Overworld.idle());
    assert(!await s.eval(()=>document.querySelector(".rescue-opening")!==null));
    assert.equal((await s.player()).realms.rescue.hero,"Chikorita");
    await s.shot("arrival");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:120000});await s.boot();
    assert.equal((await s.player()).realms.rescue.hero,"Chikorita");

    await until(()=>Overworld.position().map==="TinyWoods");
    assert.deepEqual(await s.eval(()=>{
      const team=Game.player.realms.rescue;
      return [team.partner,RescueStory.partnerName(team),RescueFriends.party(team)[1],RescueStory.heroName(team),Game.player.name];
    }),["Charmander","AB","Charmander","BC","RED"]);
    // B24E lvmp Chikorita gains 7 HP by the project's level-5 start.
    const entry=await s.eval(()=>{
      const team=Game.player.realms.rescue;
      return [RescueProgress.level(team,team.hero),RescueProgress.level(team,team.partner),team.run.hp,Rescue.leaderStats(team)[0]];
    });
    assert.deepEqual(entry,[5,5,30,30]);
    await s.wait(3500);await s.shot("woods");
    console.log("Quiz, scrolling picker, save reload and starter in Tiny Woods passed.");
  }finally{
    await s.shot("last");await s.close();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
