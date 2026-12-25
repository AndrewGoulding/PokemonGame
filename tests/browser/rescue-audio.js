"use strict";
// Local soundtrack pack required. Test both streamed and decoded playback.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{p.realms.area="hub";p.realms.rescue.hero="Pikachu";},
    {map:"MysteryDungeon",x:32,y:20,facing:"up"},{out:"/tmp/rescue-audio",onMissing:path=>{if(path!=="/favicon.ico")missing.add(path);}});
  try{
    await s.boot();
    await s.eval(()=>GameAudio.setEnabled(true));
    await s.page.waitForFunction(()=>GameAudio.now()==="rescue_7",null,{timeout:20000});
    for(const id of [17,18,128,26,125]){
      await s.page.evaluate(n=>GameAudio.music("rescue_"+n),id);
      await s.page.waitForFunction(n=>GameAudio.playing()==="rescue_"+n,id,{timeout:12000});
      await s.wait(500);
      assert.equal(await s.eval(()=>GameAudio.now()),"rescue_"+id);
    }
    console.log("Square, shop, theft, Monster House, long stream and dungeon audio passed.");
  }finally{await s.close();assert.deepEqual([...missing],[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);}
})();
