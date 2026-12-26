"use strict";
// A real set-move key against a sleeping Synchronize user, followed by waits.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:35,Pikachu:15},
      moves:{Squirtle:["Toxic"]}});
    RescueFriends.initialize(team);
    p.location=Rescue.begin(team,0,1);
    assert(RescueActions.set(team,"Toxic"));
  },null,{out:"/tmp/rescue-status"});
  try{
    await s.boot();await s.wait(1800);
    await s.eval(async()=>{
      const f=Rescue.floor,r=Game.player.realms.rescue.run;
      f.tiles.fill(1);f.rooms.fill(0);
      Object.assign(f,{goal:700,start:570,initial:{},spawns:[571],objects:{571:"Abra"},
        levels:{571:30},traps:{},loot:{}});
      delete f.shop;delete f.house;
      r.rng=1;r.aim=2;r.fx.sure=1;
      r.board={allies:[{name:"Pikachu",k:569}],foes:[{id:571,k:571,fx:{status:"Sleep",sleep:3}}]};
      WORLD_MAPS.TinyWoods.collision.fill(0);
      await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
    });
    const state=()=>s.eval(()=>{
      const r=Game.player.realms.rescue.run,foe=r.board.foes[0];
      return {hero:r.fx.status,foe:RescueCombat.statuses(foe.fx),hp:foe.hp,sleep:foe.fx.sleep};
    });
    await s.press("v",70);await s.wait(1800);
    const first=await state();
    console.log(first);
    assert.deepEqual(first.foe,["Sleep","Badly poisoned"]);
    assert.equal(first.hero,"Badly poisoned");
    assert.equal(first.sleep,2);
    await s.shot("combined");
    for(let i=0;i<2;i++){await s.press(".",70);await s.wait(550);}
    const last=await state();
    console.log(last);
    assert.deepEqual(last.foe,["Badly poisoned"]);
    assert.equal(last.hp,first.hp-6);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("end");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
