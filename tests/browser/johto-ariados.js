"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.party=[Party.create("Pikachu",25)];},
    {map:"AzaleaTown_Gym",x:6,y:40,facing:"up"},{out:"/tmp/ariados"});
  try{
    await s.boot();
    await s.shot("station");
    const state=()=>s.eval(()=>[Overworld.position(),Overworld.follower.shown(),Overworld.idle()]);
    await s.walk("up",1);
    let riding=false;
    for(let i=0;i<120;i++){
      const [{x,y},shown,idle]=await state();
      if(y<38&&y>28){
        if(!riding)await s.shot("riding");
        riding=true;
        assert(!shown);
      }
      if(idle&&y===27&&x===11){
        assert(riding);
        await s.walk("up",1);
        assert((await state())[1]);
        assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
        return console.log("Ariados crossing and follower release passed");
      }
      await s.wait(85);
    }
    throw Error(JSON.stringify(await state())+s.errors);
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
