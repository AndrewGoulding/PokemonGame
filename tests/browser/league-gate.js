"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const gate="Route22_NorthEntrance";
  const s=await T.start(p=>{
    p.flags.gameClear=true;
    p.badges=[...Player.REGION_BADGES.kanto,...Player.REGION_BADGES.johto];
  },{map:gate,x:12,y:6,facing:"right"},{out:"/tmp/league-gate"});
  const at=async(map,x,y)=>s.page.waitForFunction(([map,x,y])=>{
    const p=Overworld.position();
    return Overworld.idle()&&p.map===map&&p.x===x&&p.y===y;
  },[map,x,y],{timeout:7000});
  try{
    await s.boot();
    await s.walk("right",1);
    await at(gate,12,6);
    assert(await s.eval(()=>Overworld.people().some(p=>p.x===13&&p.y===6&&p.def.text.join(" ").includes("Mt. Silver"))));
    await s.eval(()=>Overworld.teleport({map:"Route22_NorthEntrance",x:1,y:6,facing:"left"}));
    await s.walk("left",1);
    await at(gate,0,6);
    await s.walk("left",1);
    await at("Route26",12,6);
    await s.walk("up",1);
    await at(gate,0,6);
    await s.walk("right",1);
    await at(gate,1,6);
    await s.eval(async()=>{
      Object.assign(Game.player.flags,{johtoLeagueClear:true,orreStory:1});
      await Overworld.teleport({map:"Route22_NorthEntrance",x:12,y:6,facing:"right"});
    });
    for(let x=13;x<=14;x++){await s.walk("right",1);await at(gate,x,6);}
    await s.walk("right",1);
    await at("Route28",53,13);
    await s.walk("up",1);
    await at(gate,14,6);
    await s.walk("left",1);
    await at(gate,13,6);
    console.log("League guards and Routes 26 and 28 round trips passed.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
