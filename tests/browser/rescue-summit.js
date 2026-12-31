"use strict";
// Use the real scene director and dialogue renderer. Advance intervening
// text automatically and stop for keyboard input at selected camera marks.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Mudkip",partner:"Charmander",cleared:[0,1,2,3,4,5,7],
      story:["awake","friends","Whiscash"],nicknames:{Charmander:"Ember"}});
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{out:"/tmp/rescue-summit",storage:{"pokemon-sound":"off"}});
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.eval(()=>{
      const t=Game.player.realms.rescue;
      const scene=k=>RescueStory.scene(t,k,true);
      const read=text=>{
        if(/Grgaaaaaah|Out! Quickly|These are shock waves|Take charge of your destiny|Fear not! The star/.test(text))
          return RescueOpening.say(text);
      };
      window.summitRun=(async()=>{
        await RescueDirector.play(t,scene(15),read);
        await RescueDirector.play(t,[...scene("shockWaves"),{panorama:"173/2"},...scene(17),
          {panorama:"173/3"},...scene("impact"),...scene("limbo"),...scene("saved"),...scene("peace")],read);
      })();
    });
    for(const [tag,label] of [["groudon","Grgaaaaaah"],["escape","Out! Quickly"],["quake","These are shock waves"],
      ["rayquaza","Take charge of your destiny"],["xatu","Fear not! The star"]]){
      await s.page.waitForSelector('.rescue-opening[aria-label*="'+label+'"]',{timeout:20000});
      await s.wait(180);await s.shot(tag);await s.press("z");
    }
    await s.eval(()=>summitRun);
    assert(!await s.eval(()=>RescueDirector.active));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Magma Cavern escape, Sky Tower shock waves and the team's return passed.");
  }finally{await s.shot("last");await s.close();}
})();
