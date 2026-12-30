"use strict";
// Print differences without treating existing gameplay discrepancies as successes
// in strict mode. Replay exactly the same movement code in Node and Chromium.
const assert=require("node:assert/strict");
const path=require("node:path");
const trace=require("./fixtures/kart-peach-trial.json");
const scripts=["data/kart-rom.js","data/kart-lines.js","game/kart-motion.js","game/kart.js"];
const maps=()=>({RealmHub:{signs:[]}});
function replay(trace){
  const runs={};
  for(const [name,{inputs}] of Object.entries(trace.runs)){
    for(const diagnostic of [false,true]){
      const r=Kart.start(Kart.cups[0].indices[0],0,true,diagnostic?2:Kart.trialEngine,1);
      if(r.track.id!=="24"||Kart.drivers[r.driver][0]!=="Mario")throw Error("Wrong trial");
      // Isolate the effect of the starting position and acceleration table.
      // Only the diagnostic changes the grid and engine for this replay.
      if(diagnostic){
        r.x=trace.initial[0]/262144;r.y=trace.initial[1]/262144;
        r.slot=r.track.locate(r.x,r.y,r.slot);
      }
      function read(){
        const m=r.motion;
        return [Math.round(r.x*262144),Math.round(r.y*262144),m.velocity,m.accel,m.steer,m.heading,m.slip];
      }
      const samples=[read()];
      for(const [count,...buttons] of inputs){
        const keys=Object.fromEntries(buttons.map(k=>[k,true]));
        for(let i=0;i<count;i++){
          Kart.tick(r,keys);
          samples.push(read());
        }
      }
      runs[name+(diagnostic?"-aligned":"")]=samples;
    }
  }
  return runs;
}
async function inBrowser(){
  const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    const page=await browser.newPage();
    await page.evaluate(m=>{window.WORLD_MAPS=m;},maps());
    for(const file of scripts)await page.addScriptTag({path:path.join(__dirname,"..",file)});
    return await page.evaluate(replay,trace);
  }finally{await browser.close();}
}
(async()=>{
  global.window=global;global.WORLD_MAPS=maps();
  for(const file of scripts)require("../"+file);
  const results=replay(trace);
  assert.deepEqual(results,replay(trace));
  if(process.argv.includes("--browser")){
    assert.deepEqual(await inBrowser(),results);
    console.log("Chromium and Node produced identical frame samples.");
  }
  let mismatch=false;
  assert.deepEqual(trace.fields,["x","y","velocity","accel","steer","heading","slip"]);
  for(const [name,{samples}] of Object.entries(trace.runs)){
    assert.equal(samples.length,120);
    assert.deepEqual(samples.slice(0,60),trace.runs.straight.samples.slice(0,60));
    const expected=[trace.initial,...samples];
    // Independent consistency checks on the captured fields. These relationships
    // describe the recorded inputs only, before any contact or speed cap.
    for(let frame=1;frame<expected.length;frame++){
      const [x,y,v,a,steer,heading]=expected[frame-1],next=expected[frame];
      assert.equal(next[2],v+a,name+" velocity at "+frame);
      assert.equal(next[5],heading+Math.trunc(steer/8),name+" heading at "+frame);
      if(name!=="turn"){
        assert.equal(next[0],x);
        assert.equal(next[1],y-256*(v>>16),name+" displacement at "+frame);
      }
    }
    for(const key of [name,name+"-aligned"]){
      const actual=results[key];
      assert.equal(actual.length,expected.length);
      assert(actual.every(row=>row.length===trace.fields.length&&row.every(Number.isSafeInteger)));
      const diffs=[];
      for(const [i,field] of trace.fields.entries()){
        const f=expected.findIndex((row,j)=>row[i]!==actual[j][i]);
        if(f<0)continue;
        if(key===name)mismatch=true;
        diffs.push(field+"@"+f+" "+expected[f][i]+"/"+actual[f][i]);
      }
      console.log(key+" first differences (ROM/JS): "+(diffs.join(", ")||"none"));
    }
  }
  if(process.argv.includes("--strict"))assert(!mismatch,"Time Trial diverged from AMKE");
})().catch(e=>{console.error(e);process.exitCode=1;});
