"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Bulbasaur",partner:"Charmander",cleared:[0,1,2,3,17],
      story:["awake","friends","Luminous Cave","Team formation"],leader:"Bulbasaur",team:[],levels:{Bulbasaur:16}});
  },{map:"WhiscashPond",x:12,y:12,facing:"up"},{out:"/tmp/rescue-evolution"});
  try{
    await s.boot();
    await s.shot("island");
    let entered=false;
    for(let i=0;i<60;i++){
      if(!entered&&await s.eval(()=>RescueScreen.inCave)){
        entered=true;
        await s.shot("cave");
      }
      if(await s.eval(()=>RescueFriends.leader(Game.player.realms.rescue)==="Ivysaur"&&Overworld.idle()))break;
      await s.press("z");
    }
    assert(entered);
    assert.equal((await s.player()).realms.rescue.leader,"Ivysaur");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.deepEqual(await s.eval(()=>RescueFriends.party(Game.player.realms.rescue)),["Ivysaur"]);
    await s.shot("evolved");
    console.log("Solo Luminous Cave interaction, evolution and save reload passed.");
  }finally{
    await s.shot("last");await s.close();assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
