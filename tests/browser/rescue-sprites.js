"use strict";
const assert=require("node:assert/strict"),T=require("./lib");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Pikachu",partner:"Squirtle"});
    p.location=Rescue.begin(team,0);
  },null,{out:"/tmp/rescue-sprites",storage:{"pokemon-sound":"off"},onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}});
  try{
    await s.boot();
    await s.wait(2000);
    await s.shot("woods");
    const counts=await s.eval(async()=>{
      const g=document.createElement("canvas").getContext("2d");
      const roster=new Set([...Object.values(RescueData.species),...Object.values(RescueLearnsets.species).slice(1)].map(row=>row[0]));
      roster.delete("??????????");
      const names=[...roster];
      for(let i=0;i<names.length;i+=16)await Promise.all(names.slice(i,i+16).map(async name=>{
        const asset=await RescueSprites.load(name)?.ready;
        if(!asset?.img.naturalWidth)throw Error(name);
        for(let d=0;d<8;d++)for(const action of [0,1,2,3,4,5,6,7]){
          RescueSprites.draw(g,name,80,60,d,action,3);
        }
      }));
      const seen=new Set();
      for(const [move] of RescueLearnsets.moves){
        const {source,target,projectile}=await RescueSprites.attack("Squirtle",2,move);
        for(const effect of [source,target,projectile]){
          if(!effect)continue;
          seen.add(effect.atlas);
          RescueSprites.effect(g,effect,100,70,0);
        }
      }
      const water=await RescueSprites.attack("Squirtle",2,"Water Gun");
      if(!water.projectile||!water.target||water.action!==3||water.impact<=water.launch)throw Error("Water Gun playback");
      if((await RescueSprites.attack("Clefairy",2,"Water Gun")).action!==4)throw Error("Species override");
      return [names.length,seen.size];
    });
    assert(counts[0]>=410&&counts[1]>90);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Decoded and rendered species and move effect atlases",counts);
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
