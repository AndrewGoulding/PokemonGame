"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5],story:["awake"]});
  },{map:"PelipperPostOffice",x:21,y:19,facing:"up"},
  {out:"/tmp/rescue-panorama",storage:{"pokemon-sound":"off"},onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}});
  try{
    await s.boot();
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    await s.shot("post");
    await s.press("z");
    for(let i=0;i<40;i++){
      if(await s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes("swim")&&GbaMenus.showing==="multichoice"))break;
      await s.press("z");
    }
    assert(await s.eval(()=>GbaMenus.showing==="multichoice"));
    await s.press("ArrowDown");await s.press("z");
    await s.page.waitForFunction(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes("can't swim"));
    for(let i=0;i<30&&!await s.eval(()=>Overworld.idle());i++)await s.press("z");
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.eval(()=>{
      const team=Game.player.realms.rescue;
      const pages=["towerView","towerFarewell"].flatMap(k=>RescueStory.scene(team,k,true));
      window.sequence=RescueDirector.play(team,pages,text=>{
        if(text.replaceAll("#W","").replace(/\s+/g," ").includes("tower of clouds"))return new Promise(resolve=>{window.resumeShot=resolve;});
      });
    });
    await s.page.waitForFunction(()=>!!window.resumeShot);
    await s.shot("clouds");
    assert(await s.eval(()=>RescueDirector.active));
    await s.eval(async()=>{resumeShot();await sequence;});
    assert(!await s.eval(()=>RescueDirector.active));
    // Exercise the ending backgrounds and transitions with accelerated
    // animation frames. Check each dialogue stage renders nonempty pixels.
    const rendered=await s.eval(async()=>{
      const team=Game.player.realms.rescue,seen=[];
      const canvas=document.createElement("canvas");
      canvas.width=240;canvas.height=160;
      const ctx=canvas.getContext("2d"),raf=window.requestAnimationFrame;
      try{
        window.requestAnimationFrame=fn=>raf(()=>fn(performance.now()+60000));
        for(const key of ["Rescue party","Underground","beforeMagma",15,"homecoming","star","dream","gem",17,"impact","limbo","saved","farewell","spirit","loss","voices","wishBack","epilogue"]){
          const pages=RescueStory.scene(team,key,true);
          if(key==="star")pages.unshift({panorama:"173/1"});
          if(key===17)pages.unshift({panorama:"173/2"});
          if(key==="impact")pages.unshift({panorama:"173/3"});
          if(key==="epilogue")pages.unshift({panorama:"177/1"});
          await RescueDirector.play(team,pages,()=>{
            if(!RescueScreen.drawScene(ctx))return;
            const pixels=new Uint32Array(ctx.getImageData(0,0,240,160).data.buffer);
            if(pixels.some(x=>x!==pixels[0])&&!seen.includes(key))seen.push(key);
          },async()=>0);
        }
      }finally{window.requestAnimationFrame=raf;}
      return seen;
    });
    assert.deepEqual(rendered,["Rescue party","Underground","beforeMagma",15,"homecoming","star","dream","gem",17,"impact","limbo","saved","farewell","spirit","loss","voices","wishBack"]);
    assert.deepEqual(missing,[]);
  }finally{
    await s.close();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
