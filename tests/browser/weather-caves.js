"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.hoenn={init:true,f:{FLAG_SYS_GAME_CLEAR:true},v:{VAR_ABNORMAL_WEATHER_LOCATION:1},pos:{},mov:{}};
  },{map:"Route114",x:7,y:5,facing:"up"},{out:"/tmp/weather-caves"});
  try {
    await s.boot();
    async function reach(map) {
      for(let i=0;i<40;i++){
        if(await s.eval(name=>Overworld.position().map===name,map)) return;
        await s.wait(200);
      }
      assert.fail("Did not reach "+map);
    }
    await s.shot("drought");
    await s.press("ArrowUp",300);
    await reach("TerraCave_Entrance");
    await s.wait(1600);
    await s.press("ArrowDown",400);
    await reach("Route114");
    await s.wait(1500);
    const sites=await s.eval(async()=>{
      const checks=[];
      for(const [i,route] of [114,114,115,115,116,116,118,118,105,105,125,125,127,127,129,129].entries()){
        const map="Route"+route;
        Game.hoenn.setVar("VAR_ABNORMAL_WEATHER_LOCATION",i+1);
        const table=HOENN_SCRIPTS.s[map+"_OnLoad"];
        const place=table.find(t=>t[1]==="VAR_ABNORMAL_WEATHER_LOCATION" && Game.hoenn.getVar(t[2])===i+1);
        const [,x,y]=HOENN_SCRIPTS.s[place[3]].find(t=>/Bottom|RoughDeepWater/.test(t[3]));
        await Overworld.teleport({map,x,y:y+(i<8?1:0),facing:"up"});
        await Game.hoenn.transition(map);
        if(i<8) checks.push(World.step({map,x,y:y+1},"up").warp?.map);
        else {
          const water=WORLD_MAPS[map].connections.find(c=>c.direction==="dive").map;
          const pos={map:water,x,y}, seen=new Set([x+","+y]), queue=[pos];
          let dest;
          if([17,18].includes(World.blockAt(map,x,y).behavior)) {
            for(const at of queue) for(const dir of ["up","down","left","right"]){
              const next=World.step(at,dir);
              if(next.warp?.map==="Underwater_MarineCave") dest=next.warp.map;
              const key=next.x+","+next.y;
              if(next.ok && next.map===water && !seen.has(key)){seen.add(key);queue.push(next);}
            }
          }
          checks.push(dest);
        }
      }
      return checks;
    });
    await s.shot("downpour");
    assert.deepEqual(sites,[...Array(8).fill("TerraCave_Entrance"),...Array(8).fill("Underwater_MarineCave")]);
    console.log("Terra Cave round trip and all 16 weather entrance paths passed.");
  } finally {await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
