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
      const number=RescueVisuals.number;
      RescueVisuals.number=(g,...args)=>{
        framesSeen.push(args);
        return number(g,...args);
      };
      const paint=RescueOpening.painter;
      RescueOpening.painter=g=>{
        const view=paint(g),text=view.text;
        view.text=(label,...args)=>{
          framesSeen.push([label,...args]);
          return text(label,...args);
        };
        return view;
      };
    });
    await s.wait(350);await s.shot("facing");
    await s.press("z",60);await s.wait(120);await s.shot("strike");
    await s.page.waitForFunction(()=>framesSeen.some(([v])=>v.includes("Exp. Points!")),null,{timeout:15000});
    await s.wait(650);
    const frames=await s.eval(()=>framesSeen);
    assert(!frames.some(([v])=>v.includes("used Attack")));
    assert(frames.some(([v])=>v==="-1"));
    const log=await s.eval(()=>Game.player.realms.rescue.run.messages);
    assert.deepEqual(log.slice(-4,-2),["Rattata took 1 damage!","Rattata was defeated!"]);
    assert(/^Pikachu gained [0-9]+ Exp. Points!$/.test(log.at(-2)));
    assert(/^Squirtle gained [0-9]+ Exp. Points!$/.test(log.at(-1)));
    for(const line of log.slice(-4))assert(frames.some(([v])=>v===line),line);
    assert(frames.some(([v,x,y,color])=>v==="Rattata"&&color==="#00f8f8"));
    assert(frames.some(([v,x,y,color])=>v==="Pikachu"&&color==="#f8f800"));
    assert(await s.eval(()=>Overworld.idle()));
    await s.shot("rewards");
    await s.eval(()=>{
      window.choice=RescueOpening.choose("Pikachu's moves",0,0,
        ["Thundershock  20/20","Regular attack","Items"],{battle:true});
    });
    await s.wait(180);await s.shot("commands");
    await s.press("ArrowDown");await s.press("z");
    assert.equal(await s.eval(()=>window.choice),1);
    await s.wait(3600);
    await s.eval(()=>{framesSeen.length=0;});
    await s.wait(350);
    assert(!await s.eval(()=>framesSeen.some(([v])=>v.includes("Exp. Points!"))));
    await s.eval(()=>{
      const s=Game.player.realms.rescue;
      s.run.fx={status:"Poisoned"};
      s.run.belly=90;
      framesSeen.length=0;
    });
    await s.press("z");
    await s.page.waitForFunction(()=>framesSeen.some(([v])=>v.includes("damage from poison!")));
    const damage=await s.eval(()=>Game.player.realms.rescue.run.messages.at(-1));
    assert.equal(damage,"Pikachu took 4 damage from poison!");
    await s.shot("poison");
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.eval(()=>{
      framesSeen.length=0;
      window.dialogue=RescueOpening.say("One\nTwo\nThree\nFour");
    });
    const bounds=()=>s.eval(()=>{
      const canvas=document.querySelector(".rescue-opening");
      const pixels=canvas.getContext("2d").getImageData(0,0,240,192).data;
      const occupied=[];
      for(let i=3;i<pixels.length;i+=4)if(pixels[i])occupied.push(i>>2);
      return [Math.floor(occupied[0]/240),Math.floor(occupied.at(-1)/240)];
    });
    await s.wait(180);
    assert.deepEqual(await bounds(),[152,191]);
    assert(!await s.eval(()=>framesSeen.some(([v])=>v.includes("damage from poison!"))));
    await s.shot("three-lines");
    await s.press("z");await s.wait(200);
    assert.deepEqual(await bounds(),[152,191]);
    await s.shot("one-line");
    await s.press("z");await s.eval(()=>dialogue);
    assert(!await s.eval(()=>RescueOpening.overlay));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Partner followed, attack and damage rendered before EXP.");
  }finally{await s.shot("end");await s.close();}
})();
