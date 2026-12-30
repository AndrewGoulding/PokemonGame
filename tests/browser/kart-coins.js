"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    p.realms.kingdomCoins=12;
    p.name="Riley";
  },{map:"MushroomKingdom",x:7,y:8,facing:"up"},{out:"/tmp/kart-coins"});
  try{
    await s.boot();
    await s.eval(()=>{
      const tick=Kart.tick;
      let course=0;
      const balances=[27,8,27,30,25,20];
      window.betweenCourses=[];
      window.standings=[];
      // Shorten each race, exercise pickups, then simulate losses before settlement.
      Kart.tick=(r,keys)=>{
        if(r.frames)return;
        betweenCourses.push(Game.player.realms.kingdomCoins);
        r.coins=35;
        r.money=[{kind:0,x:r.x,y:r.y,cool:0}];
        tick(r,keys);
        r.coins=balances[course++];
        if(course===2)window.readyToQuit=true;
        else {
          // Put the trainer first so the standings exercise the saved name.
          r.d=3*r.track.length;r.rank=1;r.done=true;
        }
      };
      const play=()=>KartScreen.event("Cup",Game.player,{
        canvas:document.getElementById("overlay-full"),sfx(){},choose:async()=>0,
        say:async message=>{if(Array.isArray(message))standings.push(message[1]);window.result=message;}
      });
      window.runs=(async()=>{
        await play();
        const quit=[Game.player.realms.kingdomCoins,Game.player.flags.kartScore1||0];
        await play();
        return {quit,total:Game.player.realms.kingdomCoins,result:window.result};
      })();
    });
    await s.page.waitForFunction(()=>window.readyToQuit);
    await s.press("Enter");await s.press("x");await s.shot("confirm");
    assert.equal((await s.player()).realms.kingdomCoins,12);
    await s.press("x"); // No returns to pause.
    await s.press("Enter"); // Resume the same course.
    assert(await s.eval(()=>!!document.getElementById("overlay-full").dataset.kart));
    assert.equal((await s.player()).realms.kingdomCoins,12);
    await s.press("Enter");await s.press("x");await s.press("z");
    const {quit,total,result}=await s.eval(()=>window.runs);
    assert.deepEqual(quit,[47,0]);
    assert.deepEqual(await s.eval(()=>betweenCourses),[12,12,47,47,47,47]);
    assert.equal(total,149);
    assert.match((await s.eval(()=>standings))[0],/^Cup leader: Riley /);
    assert.match(result,/Cup coins \+102/);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Quit cancellation, confirmed quit for 35 Coins and full cup for 102 Coins passed.");
  }finally{await s.close();}
})();
