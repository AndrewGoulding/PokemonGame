"use strict";
// Same one-hit corridor fight in both trials. Seed 2 rolls 381/1000,
// between the Lv. 100 leader's ordinary (335) and Bow (435) thresholds.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    p.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:100},
      story:["friends","Team formation"],cleared:[0,1,17],hasBow:true,bowHolder:"Pikachu"});
    p.location=Rescue.begin(p.realms.rescue,1,351);
  },null,{out:"/tmp/oak/bow",storage:{"pokemon-sound":"off"}});
  const menu=mode=>s.page.waitForFunction(m=>GbaMenus.showing===m,mode,{timeout:12000});
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1500);
    for(const sticky of [true,false]){
      await s.eval(async sticky=>{
        const t=Game.player.realms.rescue;
        if(!window.initialTeam)window.initialTeam=JSON.stringify(t);
        Object.assign(t,Rescue.load(JSON.parse(window.initialTeam)));
        const f=Rescue.floor,r=t.run;
        f.tiles.fill(1);f.rooms.fill(0);
        Object.assign(f,{goal:700,start:570,initial:{},spawns:[571],objects:{571:"Rattata"},
          levels:{571:3},traps:{},loot:{}});
        delete f.shop;delete f.house;
        r.rng=2;r.aim=2;r.taken=[];
        if(sticky)r.stickyHeld=["Pikachu"];
        r.board={allies:[],foes:[{id:571,k:571,hp:1}]};
        WORLD_MAPS.TinyWoods.collision.fill(0);
        await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
      },sticky);
      await s.wait(600);await s.press("z",70);
      await menu(sticky?"dialogue":"yesno");
      const label=await s.eval(()=>document.querySelector(".rescue-opening").getAttribute("aria-label"));
      console.log(sticky,label);
      if(sticky){
        assert.match(label,/EXP/);
        await s.shot("sticky");await s.press("z");await s.page.waitForFunction(()=>Overworld.idle());
      }else{
        assert.match(label,/Rattata wants to join/);
        await s.shot("offer");await s.press("z");await menu("yesno");await s.press("x");
        await menu("dialogue");await s.shot("joined");
        assert.deepEqual(await s.eval(()=>Game.player.realms.rescue.run.pending),["Rattata"]);
      }
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
