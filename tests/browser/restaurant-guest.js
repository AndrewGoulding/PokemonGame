"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.TRAINER_LEADER_BROCK=true;
    p.flags.restaurantVisit={name:"Brock",seat:0};
  },{map:"CeladonCity_Restaurant",x:1,y:5,facing:"down"});
  try{
    await s.boot();
    assert(await s.eval(()=>Overworld.people().some(p=>p.def.sprite==="brock")));
    await s.shot("restaurant-guest");
    let dialogue="";
    for(let i=0;i<30&&!await s.eval(()=>!!document.querySelector("#field:not(.hidden)"));i++){
      await s.press("z");
      dialogue+=await s.text();
    }
    assert.match(dialogue,/delicious/);
    assert.match(dialogue,/rock-solid Pokémon\s+battle/);
    assert(await s.eval(()=>!!document.querySelector("#field:not(.hidden)")));
    await s.wait(1000);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Restaurant guest dialogue and battle passed.");
  }catch(e){console.log(s.errors,await s.text());throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
