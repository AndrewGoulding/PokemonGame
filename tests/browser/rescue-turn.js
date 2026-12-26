"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Pikachu",partner:"Squirtle",levels:{Pikachu:50,Squirtle:15}});
    p.location=Rescue.begin(team,0);
  },null,{out:"/tmp/rescue-turn"});
  try{
    await s.boot();await s.wait(1900);
    await s.eval(async()=>{
      const f=Rescue.floor,r=Game.player.realms.rescue.run;
      f.tiles.fill(1);f.goal=700;f.start=570;f.initial={};f.spawns=[];
      f.objects={};f.levels={};f.traps={};f.loot={};delete f.shop;delete f.house;
      r.board={allies:[{name:"Squirtle",k:569}],foes:[]};
      WORLD_MAPS.TinyWoods.collision.fill(0);
      await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
    });
    await s.walk("right",1);
    await s.wait(450);
    assert.equal(await s.eval(()=>Game.player.realms.rescue.run.board.allies[0].k),570);
    assert.deepEqual(await s.eval(()=>{
      const ally=Game.player.realms.rescue.run.board.allies[0];
      return [ally.movedFrom,JSON.stringify(ally).includes("movedFrom")];
    }),[569,false]);
    await s.eval(()=>{
      const f=Rescue.floor,r=Game.player.realms.rescue.run;
      f.spawns=[572];f.objects={572:"Rattata"};f.levels={572:1};
      r.board.foes=[{id:572,k:572,hp:1}];r.rng=12;
      window.framesSeen=[];
      const orig=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(label,...args){
        if(String(label).includes(" used ")||String(label).startsWith("−"))
          framesSeen.push([label,document.getElementById("textbox").textContent]);
        return orig.call(this,label,...args);
      };
    });
    await s.wait(350);await s.shot("facing");
    await s.press("z",60);await s.wait(120);await s.shot("strike");
    await s.wait(1800);
    const frames=await s.eval(()=>framesSeen);
    assert(frames.some(([v])=>v.includes("Pikachu used Attack on Rattata")),JSON.stringify(frames.slice(0,2)));
    assert(frames.some(([v])=>v==="−1"));
    assert(frames.every(([,box])=>!box.includes("EXP")));
    await s.page.waitForFunction(()=>document.getElementById("textbox").textContent.includes("EXP"),null,{timeout:5000});
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Partner followed, attack and damage rendered before EXP.");
  }finally{await s.shot("end");await s.close();}
})();
