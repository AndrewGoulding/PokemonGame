"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:50,Squirtle:15}});
    p.location=Rescue.begin(team,0);
  },null,{out:"/tmp/rescue-regroup"});
  try{
    await s.boot();await s.wait(1900);
    await s.eval(async()=>{
      // The last four leader steps end on the far side of a hairpin.
      const f=Rescue.floor,r=Game.player.realms.rescue.run;
      f.tiles.fill(0);f.rooms.fill(0);
      Object.assign(f,{goal:700,start:570,initial:{},spawns:[],objects:{},levels:{},traps:{},loot:{}});
      delete f.shop;delete f.house;
      const collision=WORLD_MAPS.TinyWoods.collision;
      collision.fill(1);
      for(const k of [568,512,456,400,401,402,458,514,570,571]){
        f.tiles[k]=2;collision[k]=0;
      }
      r.board={trail:[514,458,402,401],allies:[{name:"Squirtle",k:568}],foes:[]};
      await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
    });
    const ally=()=>s.eval(()=>Game.player.realms.rescue.run.board.allies[0].k);
    for(const k of [512,456,400,401,402,458,514,514]){
      await s.press(".",80);await s.wait(300);
      assert.equal(await ally(),k);
    }
    await s.walk("right",1);await s.wait(450);
    assert.equal(await ally(),570);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Partner rounded the hairpin, waited beside the leader and resumed following.");
  }finally{await s.shot("end");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
