"use strict";
// Replay the same movement code in Node and Chromium. All reference fields are required.
const assert=require("node:assert/strict");
const path=require("node:path");
const trace=require("./fixtures/kart-peach-trial.json");
trace.drifts=require("./fixtures/kart-drifts.json");
trace.starts=require("./fixtures/kart-starts.json");
trace.handling=require("./fixtures/kart-handling.json");
const scripts=["data/kart-rom.js","data/kart-lines.js","game/kart-motion.js","game/kart.js","ui/kart.js"];
const maps=()=>({RealmHub:{signs:[]}});
function replay(trace){
  const runs={},cpu={};
  const peach=Kart.cups[0].indices[0];
  function read(r,drift){
    const m=r.motion;
    const row=[Math.round(r.x*262144),Math.round(r.y*262144),m.velocity,m.accel,
      m.steer,m.heading,m.slip,r.air*256,r.vz||0];
    // The realm decrements before the next tick. AMKE records the
    // timer after decrementing on the activation frame.
    if(drift)row.push(r.driftTime,+r.charged,r.dash?0:Math.max(0,r.boost-1));
    if(drift==="handling")row.push(r.coins);
    return row;
  }
  function drive(r,inputs,drift=false){
    const samples=drift?[]:[read(r,drift)];
    for(const [count,...buttons] of inputs){
      const keys=Object.fromEntries(buttons.map(k=>[k,true]));
      for(let i=0;i<count;i++){
        Kart.tick(r,keys);
        samples.push(read(r,drift));
      }
    }
    return samples;
  }
  for(const [name,{inputs}] of Object.entries(trace.runs)){
    const r=Kart.start(peach,0,true,Kart.trialEngine,1);
    if(r.track.id!=="24"||Kart.drivers[r.driver][0]!=="Mario")throw Error("Wrong trial");
    runs[name]=drive(r,inputs);
  }
  const drifts={};
  for(const [name,{engine,rocket,inputs}] of Object.entries(trace.drifts)){
    const trial=engine===null;
    const r=Kart.start(peach,0,trial,engine??Kart.trialEngine,1);
    for(let i=0;i<Kart.gridFrames;i++)Kart.countdown(r,{a:rocket&&i>=160});
    const idle=rocket?0:trial?16:165;
    for(let i=0;i<idle;i++)Kart.tick(r,{});
    drifts[name]=drive(r,inputs,true);
  }
  const gp=Kart.start(peach,0,false,0,1);
  for(const b of gp.bots)cpu[b.id]=[];
  for(let i=0;i<40;i++){
    Kart.tick(gp,{});
    for(const b of gp.bots)cpu[b.id].push(b.motion.velocity);
  }
  const starts={};
  for(const [mode,cases] of Object.entries(trace.starts)){
    starts[mode]=cases.map(({before,after})=>{
      const trial=mode==="trial",r=Kart.start(peach,0,trial,trial?Kart.trialEngine:["50cc","100cc","150cc"].indexOf(mode),1);
      const idle=Kart.gridFrames-before.reduce((n,d)=>n+Math.abs(d),0);
      for(const d of [-idle,...before]){
        for(let i=0;i<Math.abs(d);i++)Kart.countdown(r,{a:d>0});
      }
      if(r.clock||r.frames||r.motion.velocity||r.bots.some(b=>b.motion.velocity))throw Error("Early grid motion");
      const rev=r.rev,changes=[];
      for(const d of after){
        for(let i=0;i<Math.abs(d);i++){
          Kart.tick(r,{a:d>0});
          if(changes.at(-1)?.[1]!==r.motion.accel)changes.push([r.frames-1,r.motion.accel]);
        }
      }
      return {before,after,rev,changes,speed:r.motion.velocity};
    });
  }
  const handling={};
  for(const [name,{start,inputs,coins}] of Object.entries(trace.handling)){
    const [kind,group,course]=name.split("-");
    const trial=coins===null;
    const index=trial?Kart.cups[group].indices[kind==="course"?course:0]:peach;
    const r=Kart.start(index,0,trial,trial?Kart.trialEngine:+group,1);
    if(!trial){
      for(let i=0;i<165;i++)Kart.tick(r,{});
      r.coins=coins;
    }
    if(r.x*262144!==start[0]||r.y*262144!==start[1])throw Error("Wrong start for "+name);
    handling[name]=drive(r,inputs,"handling");
  }

  // Deliver the same key changes between simulation ticks, varying only
  // display cadence. Include every physics step, even between draws.
  const timing={};
  for(const hz of [30,60,120]){
    const r=Kart.start(peach,0,true,Kart.trialEngine,1);
    const clock=KartScreen.raceClock(r,()=>{},0);
    const keys={a:"z",b:"x",left:"ArrowLeft",right:"ArrowRight",brake:"ArrowDown"};
    const samples=[],tick=Kart.tick;
    let draw=1,frame=Kart.gridFrames,held=[];
    function advance(ms){
      while(draw*1000/hz<ms)clock.advance(draw++*1000/hz);
    }
    try{
      Kart.tick=(race,k)=>{tick(race,k);samples.push(read(race,"handling"));};
      for(const [count,...next] of trace.handling["brake-0"].inputs){
        const timeStamp=(frame+.5)*1000/Kart.hz;
        advance(timeStamp);
        for(const [button,key] of Object.entries(keys)){
          if(held.includes(button)===next.includes(button))continue;
          clock.key({key,timeStamp,type:next.includes(button)?"keydown":"keyup",
            stopImmediatePropagation(){},preventDefault(){}});
        }
        frame+=count;
        held=next;
      }
      const end=(frame+.5)*1000/Kart.hz;
      advance(end);
      clock.advance(end);
      timing[hz]=samples;
    }finally{Kart.tick=tick;}
  }
  return {runs,cpu,starts,drifts,handling,timing};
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
  const fields=[...trace.fields,"driftTime","charged","turbo"];
  const handlingFields=[...fields,"coins"];
  assert.equal(Object.keys(trace.handling).length,58);
  for(const [name,{samples}] of Object.entries(trace.handling)){
    const actual=results.handling[name];
    assert.equal(actual.length,samples.length);
    samples.forEach((row,i)=>{
      assert.equal(row.length,handlingFields.length);
      row.forEach((v,j)=>assert.equal(actual[i][j],v,name+" "+handlingFields[j]+" at frame "+(i+1)));
    });
  }
  for(const hz of [30,60,120])assert.deepEqual(results.timing[hz],trace.handling["brake-0"].samples,hz+" Hz");
  console.log("Native courses, combined inputs, coin thresholds and 30/60/120 Hz replay matched.");
  assert.deepEqual(Object.keys(trace.drifts),["counter50","counter100","counter150","standingHop","slowHop",
    "keepTurning","belowSpeed","oneShort","fullTurbo","unwind","turnDuringTurbo","hopDuringTurbo","delayUntilLanding"]);
  for(const [name,{samples}] of Object.entries(trace.drifts)){
    const actual=results.drifts[name];
    assert.equal(actual.length,samples.length);
    samples.forEach((row,i)=>{
      assert.equal(row.length,fields.length);
      row.forEach((v,j)=>assert.equal(actual[i][j],v,name+" "+fields[j]+" at frame "+(i+1)));
    });
    console.log(name+": matched all "+samples.length+" frames.");
  }
  assert(!results.drifts.oneShort.some(row=>row[10]||row[11]));
  assert.equal(results.drifts.fullTurbo[94][10],1);
  assert.deepEqual(results.drifts.fullTurbo.slice(112,160).map(row=>row[11]),
    Array.from({length:48},(_,i)=>47-i));
  for(const mode of ["trial","50cc","100cc","150cc"]){
    assert.equal(trace.starts[mode].length,14);
    trace.starts[mode].forEach((run,i)=>assert.deepEqual(results.starts[mode][i],run,mode+" grid "+run.before));
  }
  console.log("56 countdown and launch sequences matched.");
  assert.deepEqual(Object.keys(trace.cpu),["1","2","3","4","5","6","7"]);
  assert.deepEqual(results.cpu,trace.cpu,"50cc CPU starting velocities");
  console.log("Seven 50cc CPU drivers matched the first 40 frames of acceleration.");
  assert.deepEqual(Object.keys(trace.runs).sort(),["brake","drift","hop","left","straight","turn","wall"]);
  assert.deepEqual(trace.fields,["x","y","velocity","accel","steer","heading","slip","height","verticalSpeed"]);
  for(const [name,{samples}] of Object.entries(trace.runs)){
    assert.equal(samples.length,120);
    assert.deepEqual(samples.slice(0,40),trace.runs.straight.samples.slice(0,40));
    const expected=[trace.initial,...samples];
    // Independent consistency checks on the captured fields. These relationships
    // describe the recorded inputs only, before any contact or speed cap.
    for(let frame=1;frame<expected.length;frame++){
      if(name==="wall"&&frame>=118)break;
      const [x,y,v,a,steer,heading]=expected[frame-1],next=expected[frame];
      assert.equal(next[2],v+a,name+" velocity at "+frame);
      assert.equal(next[5],(heading+Math.trunc(steer/8))&65535,name+" heading at "+frame);
      if(["straight","brake","hop"].includes(name)){
        assert.equal(next[0],x);
        assert.equal(next[1],y-256*(v>>16),name+" displacement at "+frame);
      }
    }
    const actual=results.runs[name];
    assert.equal(actual.length,expected.length);
    for(const [frame,row] of actual.entries()){
      assert.equal(row.length,trace.fields.length);
      for(const [i,value] of row.entries()){
        assert(Number.isSafeInteger(value));
        assert.equal(value,expected[frame][i],name+" "+trace.fields[i]+" at frame "+frame);
      }
    }
    console.log(name+": matched all "+samples.length+" frames.");
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
