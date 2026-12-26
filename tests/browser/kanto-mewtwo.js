"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const moves=["Swift","Recover","Safeguard","Psychic"];
  const s=await T.start(p=>{
    p.flags.champion=true;
    p.party=[Party.create("Venusaur",75)];
    p.bag={"master-ball":1};
  },{map:"CeruleanCave_B1F",x:7,y:13,facing:"up"},{out:"/tmp/kanto-mewtwo"});
  async function advance(until){
    for(let i=0;i<200;i++){
      if(await s.eval(until))return;
      if(await s.eval(()=>GbaMenus.showing==="yesno"))await s.press("x");
      else await s.press("z",65);
    }
    throw Error(await s.eval(()=>document.body.innerText.slice(-300)));
  }
  try{
    await s.boot();await s.wait(1000);
    await advance(()=>GbaMenus.showing==="battle");
    await s.shot("first-command");
    const foe=await s.eval(()=>{
      const b=BattleScreen._test.battle,m=b.sides.p2.active;
      return [m.species,m.level,m.moves.map(v=>v.name),m.ability,m.mega,b.events.filter(e=>e[0]==="-mega").length];
    });
    console.log(foe);
    assert.deepEqual(foe,["Mewtwo-Mega-Y",70,moves,"Insomnia",true,1]);
    await s.press("ArrowRight");await s.press("z");await s.wait(400);
    for(let i=0;i<await s.eval(()=>Bag.BATTLE_POCKETS.indexOf("Poké Balls"));i++)await s.press("ArrowRight");
    await s.press("z");await s.wait(300);await s.press("z");
    await advance(()=>Game.player.flags.foughtMewtwo&&Overworld.idle());
    const caught=await s.eval(()=>{
      const m=Game.player.party[1];
      return [m.species,m.moves.map(v=>v.name),m.item||"",m.ability];
    });
    console.log(caught);
    assert.deepEqual(caught,["Mewtwo",moves,"","Pressure"]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("end");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
