"use strict";
const assert=require("node:assert/strict"),T=require("./lib");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Pikachu",partner:"Squirtle"});
    p.location=Rescue.begin(team,0);
  },null,{out:"/tmp/rescue-presentation"});
  try{
    await s.boot();
    await s.wait(1200);
    await s.shot("team");
    // Inspect the rendered atlas before the sprites and aim arrow cover it.
    const rings=await s.eval(async()=>{
      const draw=RescueVisuals.teamShadow,seen={};
      RescueVisuals.teamShadow=(g,id,...args)=>{
        const m=g.getTransform();
        draw(g,id,...args);
        const pixels=g.getImageData(m.e-10,m.f-6,20,12).data;
        const rim=pixels.some((r,i)=>i%4===0&&r===255&&pixels[i+1]===247&&pixels[i+2]===0);
        if(rim)seen[id]=RescuePresentation.shadowSizes[id];
      };
      try{
        for(let i=0;i<12&&Object.keys(seen).length<2;i++)await new Promise(requestAnimationFrame);
        return seen;
      }finally{RescueVisuals.teamShadow=draw;}
    });
    assert.deepEqual(rings,{7:1,25:1});
    await s.page.waitForFunction(()=>RescueVisuals.anchor(25,7,0,0)?.length===4);
    const counts=await s.eval(async()=>{
      const c=document.createElement("canvas");
      c.width=240;c.height=192;
      const g=c.getContext("2d",{willReadFrequently:true}),v=RescueVisuals;
      const visible=()=>g.getImageData(0,0,240,192).data.some((a,i)=>i%4===3&&a);
      const clear=()=>g.clearRect(0,0,240,192);
      const seen=new Set();
      for(const [id,[file,slot]] of Object.entries(RescuePresentation.moves)){
        const name=RescueLearnsets.moves[id][0];
        const {background:bg,launch}=await RescueSprites.attack("Pikachu",0,name);
        if(!bg||bg.slot!==slot||bg.frames!==RescuePresentation.backgrounds[file])throw Error(name);
        const start=slot?launch:-bg.length;
        clear();
        for(const tick of [start-1,start+bg.length])v.screen(g,{background:bg,tick,launch});
        if(visible())throw Error("Background outside move "+name);
        if(seen.has(file))continue;
        seen.add(file);
        for(let tick=start;tick<start+bg.length;tick++)v.screen(g,{background:bg,tick,launch});
        if(!visible())throw Error("Blank background "+name);
      }
      for(const name of ["rain","snow","sun","hail","sand"]){
        const fx=await v.weatherEffect(name);
        clear();
        for(let tick=0;tick<fx.length;tick++){
          if(fx.frames)v.screen(g,{background:fx,tick,launch:0});
          else RescueSprites.effect(g,fx,112,80,tick);
        }
        if(!visible())throw Error("Blank weather "+name);
        if(fx.frames)seen.add(RescuePresentation.backgrounds.indexOf(fx.frames));
      }
      const states=["sleepless","Burned","Poisoned","Badly poisoned","Confused","cower","taunt","encore",
        "reflect","safeguard","screen","protect","endure","low","curse","snatch","sure","whiff",
        "setDamage","focus","blind","crossEyed","eyedrops","silence","grudge","identified","Sleep","atk","Frozen"];
      for(const [i,key] of states.entries()){
        clear();
        const fx={status:key,[key]:key==="atk"?-1:1};
        for(let t=0;t<RescuePresentation.statuses[i+1][2]*4;t+=4)v.status(g,80,80,fx,key==="low",t);
        if(!visible())throw Error("Blank icon "+key);
      }
      const team=Game.player.realms.rescue;
      clear();v.line(g,team,50,200,0);
      const rgb=x=>[...g.getImageData(x,3,1,1).data].slice(0,3).join();
      if(rgb(167)!=="88,248,88"||rgb(168)!=="248,128,88"||rgb(144)!==rgb(167))throw Error("HP bar fill");
      const f=Rescue.floor,goal=f.goal,x=8+goal%56*4,y=16+Math.floor(goal/56)*4;
      const style=team.mapStyle,known=f.explored.has(goal);
      try{
        team.mapStyle=1;
        f.explored.add(goal);
        clear();RescueScreen.hud(g,Game.player);
        const pixels=g.getImageData(x,y,4,4).data;
        for(let i=0;i<16;i++){
          const cyan=pixels[i*4]===0&&pixels[i*4+1]===224&&pixels[i*4+2]===224;
          if(cyan===[5,6,9,10].includes(i))throw Error("Stairs should have a hollow cyan marker");
        }
      }finally{
        team.mapStyle=style;
        if(!known)f.explored.delete(goal);
      }
      // Isolate each symbol on an already revealed floor cell, then
      // sample the actual canvas, including transparent portions.
      const k=goal<500?850:450;
      const player=Game.player,r=team.run;
      const original={board:r.board,revealed:r.revealed,vision:r.vision},saved={};
      for(const key of ["traps","objects","loot","shop","treasure","client"])saved[key]=f[key];
      const prev=f.tiles[k],wasKnown=f.explored.has(k);
      const check=pattern=>{
        clear();RescueScreen.hud(g,player);
        const pixels=g.getImageData(8+k%56*4,16+Math.floor(k/56)*4,4,4).data;
        for(let i=0;i<16;i++){
          const value=pixels[i*4+3]?"#"+Array.from(pixels.slice(i*4,i*4+3),v=>v.toString(16).padStart(2,"0")).join(""):"";
          const want=pattern[i]==="0"?"":RescuePresentation.mapColors[parseInt(pattern[i],16)];
          if(value!==want)throw Error(pattern+" at "+i+" got "+value+" expected "+want);
        }
      };
      try{
        team.mapStyle=1;
        Object.assign(f,{loot:{},objects:{},traps:{},shop:null,client:null,treasure:null});
        f.tiles[k]=1;f.explored.add(k);
        r.board={foes:[],allies:[]};r.revealed=[k];r.vision=2;
        for(let id=1;id<=20;id++){
          f.traps[k]=id;
          check(id===18?"0000055005500000":"2002022002202002");
        }
        f.loot[k]=55;check("2002022002202002");
        r.revealed=[];check("0550555555550550");
        f.objects[k]="Rattata";check("0220222222220220");
        r.board.allies.push({k});check("0660666666660660");
      }finally{
        Object.assign(f,saved);f.tiles[k]=prev;if(!wasKnown)f.explored.delete(k);
        Object.assign(r,original);team.mapStyle=style;
      }
      const reactions=await RescueSprites.reactions();
      for(const fx of reactions){
        clear();
        for(let tick=0;tick<fx.length;tick++)RescueSprites.effect(g,fx,100,80,tick);
        if(!visible())throw Error("Blank reaction");
      }
      team.run.fx.status="Confused";
      team.run.allyFx={Squirtle:{status:"Sleep"}};
      return [seen.size,states.length,reactions.length];
    });
    assert.deepEqual(counts,[8,29,7]);
    await s.wait(2200);
    await s.shot("status");
    await s.eval(()=>{
      const p=Game.player,{x,y}=p.location;
      delete p.realms.rescue.run.fx.status;
      const from={name:"Pikachu",x,y,leader:true};
      const to={name:"Squirtle",x,y:y+1};
      window.playback=RescueScreen.event(p,"ai",{staged:true,say:async()=>{}},1,
        {animations:[{from,to,move:"Psychic",label:"−3",hp:17,max:20}],prompts:[]});
    });
    await s.wait(400);
    await s.shot("psychic");
    await s.eval(()=>window.playback);
    await s.page.emulateMedia({reducedMotion:"reduce"});
    assert(await s.eval(async()=>!(await RescueVisuals.background("Psychic"))));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Move backgrounds, status icons, reactions and Tiny Woods HUD passed",counts);
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
