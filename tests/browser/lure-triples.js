"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  T.loadHeadless();
  for(const [lure,expected] of [["lure",[0,0,2,2]],["super-lure",[0,0,0,3]],["max-lure",[0,5,5,5]],[null,[0,0,0,0]]])
    assert.deepEqual([0,1,2,3].map(n=>Hordes.lureSize(lure,n)),expected);
  const m=WORLD_MAPS.Route1;
  let start;
  for(let y=1;y<m.height-2&&!start;y++)for(let x=1;x<m.width-1;x++){
    if([0,1,2].every(i=>World.isGrass(World.blockAt("Route1",x,y+i))&&!World.blockAt("Route1",x,y+i).collision)){
      start={map:"Route1",x,y};break;
    }
  }
  assert(start);
  const s=await T.start(p=>{
    p.party.push(Party.create("Lapras",25),Party.create("Raichu",25));
    p.flags.lastLure="super-lure";p.lureSteps=200;
  },start,{out:"/tmp/lure-triples",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    await s.eval(()=>{
      World.stepEncounter=()=>({species:"Pidgey",level:3,slot:0});
      Hordes.roll=()=>true; // Forced triples take priority over a natural horde.
    });
    await s.walk("down",1);
    await s.page.waitForFunction(()=>BattleScreen._test.battle?.triples);
    for(let i=0;i<45&&!await s.eval(()=>GbaMenus.showing==="battle");i++){
      await s.press("z");await s.wait(200);
    }
    assert.deepEqual(await s.eval(()=>{
      const {battle:b,view}=BattleScreen._test;
      return [b.wild,b.sides.p1.actives.filter(Boolean).length,b.sides.p2.actives.filter(Boolean).length,
        view.p2.species,!!view.p1c.species,!!view.p2c.species,Game.player.lureSteps,GbaMenus.showing];
    }),[true,3,3,"Pidgey",true,true,199,"battle"]);
    await s.shot("triple");
    console.log("Lure thresholds and wild 3v3 opening passed.");
  }catch(e){await s.shot("failure");console.log(s.errors);throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
