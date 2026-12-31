"use strict";
const T=require("./lib"), assert=require("node:assert/strict");
(async()=>{
  for(const direction of ["up","left"]){
    const s=await T.start(p=>{p.party=[Party.create("Mew",80)];p.repelSteps=999;},
      {map:"UnionCave_1F",x:32,y:7,facing:direction},{out:"/tmp/johto-union"});
    try{
      await s.boot();
      await s.walk(direction,1);
      await s.page.waitForFunction(()=>document.querySelector("#textbox").innerText.includes("Ethan"),null,{timeout:8000});
      const actor=await s.eval(()=>Overworld.personPosition("UnionEthan"));
      console.log(direction,actor);
      assert.equal(actor.x,31);
      assert.equal(actor.y,6);
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    }catch(e){console.log(await s.eval(()=>[Overworld.position(),document.querySelector("#textbox").innerText]),s.errors.slice(-5));throw e;}
    finally{await s.close();}
  }
})();
