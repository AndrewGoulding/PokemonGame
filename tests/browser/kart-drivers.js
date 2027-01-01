"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.realms.area="hub";p.name="Riley";},
    {map:"MushroomKingdom",x:4,y:7,facing:"up"},{out:"/tmp/kart-drivers"});
  try{
    await s.boot();
    const loaded=new Set();
    s.page.on("request",request=>{
      const path=new URL(request.url()).pathname;
      if(path.startsWith("/assets/kart/"))loaded.add(path.split("/").pop());
    });
    // Simulate the unreadable image origin of a local installation without
    // granting Chromium any special file access. Use the real scrolling menu.
    await s.eval(()=>{
      const base=document.createElement("base");
      base.href=location.href.replace("localhost","127.0.0.1");
      document.head.append(base);
      const start=Kart.start;
      Kart.start=(...args)=>window.lastRace=start(...args);
      window.openGarage=mode=>{
        const canvas=document.getElementById("overlay-full");
        window.lastRace=null;
        window.runKart=KartScreen.event(mode,Game.player,{
          canvas,sfx:()=>{},say:async text=>{
            if(text.startsWith("Could not load"))throw Error(text);
          },
          choose:async(title,left,top,items,opts)=>{
            if(title!=="Choose your driver")return 0;
            if(items[0]!=="Riley"||items[1]!=="Mario")throw Error("Unexpected roster: "+items);
            return GbaMenus.multichoice(document.getElementById("overlay"),
              {items,left,top,frame:GameOptions.get().frame,...opts});
          }
        });
      };
    });
    for(const [row,id] of [8,0,1,2,3,4,5,6,7].entries()){
      await s.eval(mode=>{openGarage(mode);},row%2?"Trial":"Cup");
      await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
      for(let i=0;i<row;i++)await s.page.keyboard.press(row===1?"ArrowRight":"ArrowDown");
      await s.press("z");
      await s.page.waitForFunction(()=>document.getElementById("overlay-full").dataset.kart);
      assert.equal(await s.eval(()=>lastRace.driver),id);
      await s.wait(100);
      await s.press("Enter");await s.press("x");await s.press("z");
      await s.eval(()=>runKart);
      assert(await s.eval(()=>!document.getElementById("overlay-full").dataset.kart));
    }
    assert.deepEqual([...loaded].sort(),["cups.png.js","drivers.png.js","hud.png.js","rescue.png.js","track_24_2048x2048.png.js"]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Named trainer and all eight roster drivers preview, start and quit with isolated images.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
