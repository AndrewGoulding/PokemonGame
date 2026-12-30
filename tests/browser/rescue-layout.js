"use strict";
// node tests/browser/rescue-layout.js [quiet-mid-floor-save.json]
// Use a copy in an isolated browser. A wait must be safe on this floor.
const fs=require("node:fs"),assert=require("node:assert/strict"),T=require("./lib");
const crypto=require("node:crypto");

(async()=>{
  const save=process.argv[2]?fs.readFileSync(process.argv[2],"utf8"):T.makeSave(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue;
    Object.assign(t,{hero:"Charmander",partner:"Squirtle"});
    RescueFriends.initialize(t);
    p.location=Rescue.begin(t,0,1);
  });
  const {location,realms:{rescue:{run}}}=JSON.parse(save);
  const s=await T.start(null,null,{save,storage:{"pokemon-sound":"off"},out:"/tmp/rescue-layout"});
  const snapshot=()=>s.eval(()=>{
    const {x,y}=Game.player.location,r=Game.player.realms.rescue.run,f=Rescue.floor;
    return {x,y,rng:r.rng,zone:r.zone,depth:r.depth,turn:r.windActions||0,
      tiles:f.tiles,start:f.start,goal:f.goal};
  });
  async function boot(){
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
  }
  try{
    await boot();
    const before=await snapshot();
    assert.deepEqual([before.x,before.y,before.rng,before.zone,before.depth],
      [location.x,location.y,run.rng,run.zone,run.depth]);
    await s.shot("before");
    // Hash both buffers in Chromium so the test also checks browser number
    // conversions and that repeated calls leave the loaded floor untouched.
    const rows=await s.eval(async()=>{
      if(window.RescueFloorCore||!window.RescueFloorBuilder)throw Error("Unexpected floor module");
      const hash=async bytes=>{
        const digest=await crypto.subtle.digest("SHA-256",bytes);
        return Array.from(new Uint8Array(digest,0,8),n=>n.toString(16).padStart(2,"0")).join("");
      };
      const rows=[],enc=new TextEncoder();
      for(let id=0;id<1764;id++){
        const r={rng:1,trace:[]},f=RescueLayout.generate(r,id);
        rows.push([id,1,f.start,f.goal,f.keeper,r.rng,r.trace.length,
          await hash(f.bytes),await hash(enc.encode(JSON.stringify(r.trace)))]);
      }
      return rows;
    });
    assert.equal(crypto.createHash("sha256").update(JSON.stringify(rows)).digest("hex"),
      "6c55f51fcd8c7da13b35ceec3222cc8c2ff07a48999cfbc924f06c70eb1f05f5");
    console.log("Chromium matched all 1,764 B24E layouts.");
    assert.deepEqual(await snapshot(),before);
    await s.press(".");
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.wait(700);
    const after=await snapshot();
    assert.equal(after.turn,before.turn+1);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:90000});
    await boot();
    assert.deepEqual(await snapshot(),after);
    await s.shot("after");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Wait, save and reload preserved the map, position, turn and random state.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
