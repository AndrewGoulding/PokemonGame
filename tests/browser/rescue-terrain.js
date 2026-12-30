"use strict";
// Prepared encounters, with all movement and wait actions sent through Chromium.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    p.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:90},
      team:[],story:["friends","Team formation"],cleared:[0,1,17,20]});
    p.location=Rescue.begin(p.realms.rescue,0,1);
  },null,{storage:{"pokemon-sound":"off"},out:process.env.TERRAIN_OUT||require("node:path").join(__dirname,"out","terrain")});
  const state=()=>s.eval(()=>{
    const r=Game.player.realms.rescue.run,f=Rescue.floor;
    return {turn:r.turns,hp:r.hp,weather:r.weather,depth:r.depth,ambush:r.ambush,
      mirage:Rescue.mirageActive(r,f),foes:r.board?.foes.length,wild:r.wildClock,
      terrain:f.tiles[515],loot:f.loot[516],x:Game.player.location.x};
  });
  const wait=async name=>{
    const before=await state();
    await s.press(".");
    await s.page.waitForFunction(t=>Game.player.realms.rescue.run.turns>t,before.turn,{timeout:8000});
    await s.wait(650);await s.shot(name);
    const after=await state();
    console.log(name,after);
    return after;
  };
  try{
    await s.boot();await s.wait(1100);
    await s.eval(async()=>{
      const t=Game.player.realms.rescue,f=Rescue.floor,r=t.run;
      r.taken=f.spawns.slice();r.turns=35;r.wildClock=35;r.rng=1;
      r.board={foes:[],allies:[]};
      for(const k of f.spawns){delete f.objects[k];delete f.levels[k];}
    });
    const wild=await wait("reinforcement");
    assert.equal(wild.foes,1);assert.equal(wild.wild,0);
    for(const rain of [true,false]){
      const hp=await s.eval(async rain=>{
        const t=Game.player.realms.rescue,r=t.run,f=Rescue.floor;
        r.rng=1;r.board={foes:[],allies:[]};r.hp=81;r.fx={};
        delete r.weather;delete r.weatherTurns;delete r.weatherOverride;
        if(rain)RescueEffects.cast(r,"rain");
        Object.assign(f,{spawns:[],objects:{},levels:{},loot:{516:82},traps:{571:15},goal:700});
        f.tiles.fill(1);f.rooms.fill(1);f.tiles[515]=0;f.unbreakable.delete(515);
        r.revealed=[571];Rescue.updateTerrain(t);
        await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
        return r.hp;
      },rain);
      await s.wait(550);await s.press("ArrowRight");
      await s.page.waitForFunction(()=>GbaMenus.showing==="dialogue",null,{timeout:8000});
      await s.wait(550);await s.shot(rain?"rain":"explosion");
      const result=await state();console.log("trap",result);
      assert.equal(result.x,11);assert.equal(result.hp,rain?hp:41);
      assert.equal(result.terrain,rain?0:2);assert.equal(result.loot,rain?82:undefined);
      await s.press("z");await s.page.waitForFunction(()=>Overworld.idle());
    }
    for(const zone of [20,21]){
      await s.eval(async zone=>{
        const t=Game.player.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",
          team:[],story:["friends","Team formation"],cleared:[0,1,17,20],levels:{Pikachu:90}});
        let position=Rescue.begin(t,zone,1);
        if(zone===20){
          t.run.depth=14;position=Rescue.advance(t);
        }
        await Overworld.teleport(position);
      },zone);
      await s.wait(900);
      const before=await state(),after=await wait(zone===20?"silver-trench":"meteor-cave");
      if(zone===20){
        assert(before.ambush&&before.depth===15&&before.foes>0&&before.foes<=16);
        assert.equal(after.foes,before.foes);
      }else assert(after.mirage&&after.foes===1&&!after.wild);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){console.error(s.errors);await s.shot("error");throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
