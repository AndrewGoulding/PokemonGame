"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Mudkip",partner:"Charmander"});
  },{map:"PokemonHub",x:13,y:5,facing:"up"},{out:"/tmp/rescue-opening-travel",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.eval(()=>{
      const draw=RescueSprites.draw;
      window.positions=new Set();
      window.pages=[];
      RescueSprites.draw=(g,n,x,y,...args)=>{
        if(n==="Mudkip"&&Game.player.realms.rescue.story.includes("awake")&&!Game.player.realms.rescue.run)
          positions.add(x);
        return draw(g,n,x,y,...args);
      };
      window.startTrip=RescueScreen.event(Game.player,"intro",{
        staged:true,say:async line=>pages.push(line),warp:loc=>Overworld.teleport(loc)
      });
    });
    await s.page.waitForFunction(()=>positions.size>0,null,{timeout:60000});
    await s.wait(1300);await s.shot("tiny-woods");
    await s.eval(()=>startTrip);
    const setup=await s.eval(()=>[positions.size,Game.player.realms.rescue.run.zone,pages.join(" ")]);
    assert(setup[0]>1);assert.equal(setup[1],0);
    assert.match(setup[2],/My Caterpie/);assert.match(setup[2],/We have to go help/);
    await s.eval(()=>{
      window.gains=new Map();
      const paint=RescueOpening.painter;
      RescueOpening.painter=g=>{
        const view=paint(g),text=view.text;
        view.text=(line,...args)=>{
          if(line.includes("went up")&&!gains.has(line))gains.set(line,performance.now());
          return text(line,...args);
        };
        return view;
      };
      const levelUps=["Mudkip","Charmander"].map(name=>({name,lv:6,gains:["HP went up 2!","Attack went up 1!"]}));
      window.promotion=RescueScreen.event(Game.player,"ai",{staged:true},1,{notes:[],prompts:[],levelUps});
    });
    await s.page.waitForFunction(()=>gains.size===4);await s.shot("stats");
    await s.eval(()=>promotion);
    const times=await s.eval(()=>Array.from(gains.values()));
    assert.equal(times.length,4);
    assert(times.every((v,i)=>!i||v-times[i-1]>250),JSON.stringify(times));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Butterfree, Tiny Woods travel and sequential stat gains for both teammates passed.");
  }finally{await s.close();}
})();
