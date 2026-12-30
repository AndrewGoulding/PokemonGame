"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue;
    Object.assign(t,{hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:35,Squirtle:15},
      moves:{Pikachu:["Thundershock"]}});
    RescueFriends.initialize(t);
    p.location=Rescue.begin(t,0,1);
    assert(RescueActions.set(t,"Thundershock"));
  },null,{out:"/tmp/skills/screens",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();await s.wait(1400);
    await s.eval(async()=>{
      const f=Rescue.floor,r=Game.player.realms.rescue.run;
      f.tiles.fill(1);f.rooms.fill(1);
      Object.assign(f,{goal:700,start:570,initial:{},spawns:[571,573,458,682],
        objects:{571:"Abra",573:"Electrike",458:"Ninjask",682:"Rattata"},
        levels:{571:30,573:30,458:30,682:30},traps:{},loot:{}});
      delete f.shop;delete f.house;
      r.rng=1;r.aim=2;r.taken=[];r.tactics={Squirtle:9};
      r.board={allies:[{name:"Squirtle",k:569}],foes:f.spawns.map(id=>({id,k:id,
        hp:id===682?3:undefined,fx:id===682?{}:{bound:10,speedBoostFrames:id===458?249:0}}))};
      WORLD_MAPS.TinyWoods.collision.fill(0);
      await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
      const act=RescueActions.act;
      RescueActions.act=(...args)=>window.report=act(...args);
    });
    await s.press("v",70);
    await s.page.waitForFunction(()=>window.report?.animations?.length);
    await s.wait(260);await s.shot("lightningrod");
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.shot("abilities");
    const {shot,notes,foes}=await s.eval(()=>({shot:window.report.animations[0],
      notes:window.report.notes,foes:Game.player.realms.rescue.run.board.foes}));
    console.log(shot,notes,foes.map(v=>[v.id,v.k,v.fx.speed,v.runAway]));
    assert.equal(shot.to.name,"Electrike");
    assert.equal(shot.hp,shot.before);
    assert.equal(shot.label,"Miss");
    assert(notes.includes("A Lightningrod took the move!"));
    assert.equal(foes.find(v=>v.id===458).fx.speed,1);
    const rat=foes.find(v=>v.id===682);
    assert(rat.runAway&&Math.floor(rat.k/56)>12);
    await s.press(".",70);await s.page.waitForFunction(()=>Overworld.idle());
    await s.shot("retreat");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
