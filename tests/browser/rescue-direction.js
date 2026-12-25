"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Chikorita"});
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{out:"/tmp/rescue-direction"});
  try{
    await s.boot();
    for(const key of ["awake","Whiscash","Gardevoir"]){
      await s.eval(key=>{
        const team=Game.player.realms.rescue;
        window.sceneTest=RescueDirector.play(team,RescueStory.scene(team,key,true).slice(0,1),
          text=>new Promise(resolve=>{window.sceneLine=text;window.advanceScene=resolve;}));
      },key);
      await s.page.waitForFunction(()=>!!window.sceneLine);
      await s.wait(800);
      assert(await s.eval(()=>RescueDirector.active));
      await s.shot(key);
      await s.eval(async()=>{advanceScene();await sceneTest;window.sceneLine=null;});
      assert(!await s.eval(()=>RescueDirector.active));
    }
    console.log("Opening, pond and postgame scene playback passed.");
  }finally{await s.close();}
})();
