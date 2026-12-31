"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(null,{map:"AzaleaTown",x:53,y:20,facing:"up"},{out:"/tmp/azalea"});
  try{
    await s.boot();
    await s.walk("up",1);
    const state=()=>s.eval(()=>[Overworld.position(),Game.player.flags.johto.v.VAR_UNK_4080,
      Overworld.people().filter(p=>p.def.localId.includes("rocketm")||p.def.localId.endsWith("middleman1_2")).map(p=>p.def.localId),
      document.querySelector("#textbox").innerText,Overworld.idle()]);
    console.log(await state());
    for(let i=0;i<120;i++){
      const [,done,actors,,idle]=await state();
      if(done&&idle){
        assert.deepEqual(actors.sort(),["obj_T23_rocketm","obj_T23_rocketm_2"]);
        assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
        return console.log("Azalea guard at well",await state());
      }
      await s.press("z",90);
    }
    throw Error(JSON.stringify(await state())+s.errors);
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
