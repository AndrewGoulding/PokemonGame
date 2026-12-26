"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    p.realms.kingdomCoins=12;
  },{map:"MushroomKingdom",x:7,y:8,facing:"up"},{out:"/tmp/kart-coins"});
  try{
    await s.boot();
    await s.eval(()=>{
      const tick=Kart.tick;
      let course=0;
      // Give the player two real pickups per course, then simulate losing
      // the racing balance. Shorten the race, keeping the normal results UI.
      Kart.tick=(r,keys)=>{
        if(r.frames)return;
        r.money=[0,1].map(()=>({kind:0,x:r.x,y:r.y,cool:0}));
        tick(r,keys);
        r.coins=0;
        if(++course===2)window.readyToQuit=true;
        else r.done=true;
      };
      const play=()=>KartScreen.event("Cup",Game.player,{
        canvas:document.getElementById("overlay-full"),sfx(){},choose:async()=>0,
        say:async message=>{window.result=message;}
      });
      window.runs=(async()=>{
        await play();
        const quit=[Game.player.realms.kingdomCoins,Game.player.flags.kartScore1||0];
        await play();
        return {quit,total:Game.player.realms.kingdomCoins,result:window.result};
      })();
    });
    await s.page.waitForFunction(()=>window.readyToQuit);
    await s.press("Enter");await s.shot("paused");await s.press("x");
    const {quit,total,result}=await s.eval(()=>window.runs);
    assert.deepEqual(quit,[16,0]);
    assert.equal(total,24);
    assert.match(result,/Cup coins \+8/);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Grand Prix quit during race two and full cup paid every pickup exactly once.");
  }finally{await s.close();}
})();
