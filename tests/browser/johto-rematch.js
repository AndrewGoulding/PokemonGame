"use strict";
const assert=require("node:assert/strict");
const T=require("./lib");
(async()=>{
  const s=await T.start(p=>{
    p.flags.gameClear=true;
    p.flags.HGSS_TRAINER_YOUNGSTER_JOEY=true;
    p.badges=Player.REGION_BADGES.kanto.slice();
  },{map:"NewBarkTown",x:10,y:10,facing:"up"},{out:"/tmp/johto-rematch"});
  async function reach(menu) {
    for(let i=0;i<30;i++){
      if(await s.eval(m=>GbaMenus.showing===m,menu))return;
      await s.press("z",60);
    }
    throw Error("Missing "+menu);
  }
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      const j=Game.player.flags.johto;
      j.f.FLAG_GOT_POKEGEAR=true;
      j.f.FLAG_HIDE_ROUTE_30_BATTLERS=true;
      delete j.f.FLAG_HIDE_ROUTE_30_YOUNGSTER_JOEY;
      return Overworld.teleport({map:"Route30",x:20,y:29,facing:"up"});
    });
    await s.wait(500);
    await reach("yesno");
    await s.wait(300);
    await s.press("x");
    await reach("multichoice");
    assert(!await s.eval(()=>Game.pokegear.registered(10)));
    await s.shot("offer");
    await s.press("x");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Rematch offered after declining Joey's number");
  }catch(e){
    console.error(s.errors,await s.text(),await s.eval(()=>[Overworld.position(),Overworld.personPosition("obj_R30_gsboy2")]));
    await s.shot("failure");
    throw e;
  }finally{await s.close();}
})();
