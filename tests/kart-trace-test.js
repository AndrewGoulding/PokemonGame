"use strict";
// Replay the same movement code in Node and Chromium. All reference fields are required.
const assert=require("node:assert/strict");
const path=require("node:path");
const trace=require("./fixtures/kart-peach-trial.json");
trace.pickups=require("./fixtures/kart-pickups.json");
trace.rivals=require("./fixtures/kart-cpu.json");
trace.drifts=require("./fixtures/kart-drifts.json");
trace.starts=require("./fixtures/kart-starts.json");
trace.contacts=require("./fixtures/kart-contact.json");
trace.progress=require("./fixtures/kart-progress.json");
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
  const pickups={
    priorities:trace.pickups.priorities.map((_,cc)=>Kart.start(peach,0,false,cc,1).bots.map(b=>b.priority)),
    pickups:trace.pickups.pickups.map(([kind,x,y,z])=>{
      const r=Kart.start(peach,0,false,0,1);
      r.x=x;r.y=y;
      if(z){r.air=z*256;r.vz=KART_ROM.jump.gravity;}
      Kart.tick(r,{});
      return [kind,x,y,z,kind==="box"?!!r.wait:r.coins===6];
    }),
    balances:[true,false].map(cpu=>{
      const r=Kart.start(peach,0,false,0,1),first=cpu?r.bots.at(-1):r;
      first.x=121;first.y=129;
      return Array.from({length:4},()=>{
        Kart.tick(r,{});
        return [r.coins,...r.bots.map(b=>b.coins).reverse()];
      });
    }),
    repeats:trace.pickups.repeats.map(([kind,cpu,delay])=>{
      const r=Kart.start(peach,0,false,0,1),first=cpu?r.bots.at(-1):r;
      const [x,y]=kind==="coin"?[121,129]:[122,114];
      const home={x:first.x,y:first.y};
      r.bots=cpu?[first]:[];
      first.x=x;first.y=y;
      Kart.tick(r,{});
      if(kind==="box"?!first.wait:first.coins!==(cpu?5:6))throw Error("Missed first pickup");
      Object.assign(first,home);
      for(let i=1;i<delay;i++)Kart.tick(r,{});
      const before=r.coins;
      r.x=x;r.y=y;
      Kart.tick(r,{});
      return [kind,cpu,delay,kind==="box"?!!r.wait:r.coins>before];
    }),
    timers:trace.pickups.timers.map(([cpu,stop])=>{
      const r=Kart.start(peach,0,false,0,1),k=cpu?r.bots.at(-1):r;
      k.x=123;k.y=115;
      for(let i=1;i<=180;i++){
        Kart.tick(r,{use:stop===i});
        if(!k.wait)return [cpu,stop,i];
      }
      throw Error("Roulette did not stop");
    })
  };
  const rivals=trace.rivals.map(({grid,turns,pairs},engine)=>{
    const race=Kart.start(peach,0,false,engine,1);
    const opening=grid.map(()=>{
      Kart.tick(race,{});
      return race.bots.map(b=>[b.id,b.x*1024,b.y*1024,b.motion.travel,b.motion.velocity]);
    });
    // Isolate steering from later differences in race order and pace selection.
    const steering=turns.map(([x,y,heading,pace,lane])=>{
      const t=race.track,gate=t.zone(2*x,2*y)&127;
      const point=t.raw.lines[lane][(gate+1)%t.gates];
      const aim=KartMotion.cpuAim(2*x,2*y,point);
      const m={heading};
      KartMotion.cpuTurn(m,engine,pace,aim);
      return [Math.round((aim+Math.PI/2)*32768/Math.PI)&0xff00,m.travel];
    });
    const impacts=pairs.map(([,pair])=>{
      const r=Kart.start(peach,0,false,engine,1);
      r.bots=pair.map(([id,x,y,heading,speed,px,py])=>{
        const b=r.bots.find(o=>o.id===id);
        b.x=x/1024;b.y=y/1024;b.prevX=px/4;b.prevY=py/4;
        b.motion.travel=b.motion.heading=heading;b.motion.velocity=speed;
        return b;
      });
      Kart.tick(r,{});
      return r.bots.map(b=>[(b.x-b.prevX)*1024,(b.y-b.prevY)*1024]);
    });
    return {opening,steering,impacts};
  });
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
  const progress={steps:[],falls:[],poses:[],releases:[],boo:[],routes:[]};
  function snapshot(r){
    return [r.x*262144,r.y*262144,r.motion.heading,r.air*256,r.checkpoint,r.crossings,r.coins,+!!r.rescue];
  }
  for(const [id,x,y,dy] of trace.progress.steps){
    const r=Kart.start(Kart.routes.findIndex(a=>+a[1]===id),0,true);
    r.x=x;r.y=y+dy/1024;
    r.track.progress(r,y);
    progress.steps.push([id,x,y,dy,r.checkpoint,r.crossings]);
  }
  for(const {tile,x,y,coins,rows} of trace.progress.falls){
    const r=Kart.start(peach,0,false,0,1);
    r.x=x;r.y=y;r.coins=coins;
    const terrain=r.track.tile;
    r.track.tile=(u,v)=>u===x&&v===y?tile:terrain(u,v);
    const poses=[];
    progress.falls.push(rows.map(()=>{
      Kart.tick(r,{});
      poses.push(KartScreen.rescuePose(r));
      return snapshot(r);
    }));
    progress.poses.push(poses);
    progress.releases.push([r.released.coins,...[2,10,20,24].map(dt=>
      KartScreen.rescuePose({...r,frames:r.frames+dt})?.cloud??null)]);
  }
  const boo=Kart.start(Kart.cups[1].indices[1],0,true);
  for(const [count,...keys] of trace.progress.boo.inputs){
    const input={a:keys.includes(8),b:keys.includes(11),left:keys.includes(6),right:keys.includes(7)};
    for(let i=0;i<count;i++){
      Kart.tick(boo,input);
      progress.boo.push(snapshot(boo));
    }
  }
  for(const {track,x,y,heading,speed,rows} of trace.progress.routes){
    const r=Kart.start(Kart.routes.findIndex(a=>+a[1]===track),0,true);
    r.x=x;r.y=y;
    r.motion.velocity=speed*65536;
    r.motion.heading=r.motion.travel=heading;
    progress.routes.push(rows.map(()=>{Kart.tick(r,{a:true});return snapshot(r);}));
  }
  progress.restarts=trace.progress.restarts.map(({gas,rows})=>{
    const r=Kart.start(Kart.cups[1].indices[1],0,true);
    const samples=[];
    for(let frame=1;frame<=290+rows.length;frame++){
      Kart.tick(r,{a:frame<=102||frame>=gas,b:frame>60&&frame<=102,
        left:frame>60&&frame<=72||frame>94&&frame<=102,right:frame>72&&frame<=94});
      if(frame>=291)samples.push([r.x*262144,r.y*262144,r.motion.velocity,r.motion.accel]);
    }
    return samples;
  });
  const contacts=trace.contacts.map(({name,track,inputs,x,y,speed,heading,height,pair,heights,wait})=>{
    const index=Kart.routes.findIndex(a=>+a[1]===track);
    const r=Kart.start(index,0,!pair,pair?0:Kart.trialEngine,1);
    for(let i=0;i<wait;i++)Kart.tick(r,{});
    if(pair){
      const rival=r.bots.find(b=>b.id===5);
      rival.x=r.x+pair[0];rival.y=r.y+pair[1];
    }else if(x!==null){
      r.x=Math.trunc(x*262144)/262144;r.y=Math.trunc(y*262144)/262144;
      r.motion.velocity=speed*65536;
      r.motion.heading=r.motion.travel=heading;
      r.angle=heading*Math.PI/32768-Math.PI/2;
    }
    const rows=[],changes=[],positions=[];
    const crusher=heights&&r.hazards.find(h=>h.type==="thwomp"&&h.x===x&&h.y===y);
    let locked=false;
    for(const [count,...keys] of inputs){
      const input={use:keys.includes(10),a:keys.includes(8),b:keys.includes(11),left:keys.includes(6),right:keys.includes(7)};
      for(let i=0;i<count;i++){
        // Match a fixed height injected into the ROM on these probes.
        if(height){r.air=height*256;r.vz=KART_ROM.jump.gravity;}
        Kart.tick(r,input);
        if(crusher)positions.push(crusher.height);
        rows.push([...read(r,false),r.coins]);
        if(!!r.crushed!==locked){changes.push(rows.length);locked=!locked;}
      }
    }
    return {name,rows,changes,positions};
  });
  return {runs,cpu,pickups,rivals,starts,drifts,handling,timing,progress,contacts};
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
  // Exercise the complete player tick on every course. Crossing back
  // and forth over the starting line must never complete a lap.
  for(let i=0;i<Kart.routes.length;i++){
    const r=Kart.start(i,0,true),t=r.track;
    for(const reverse of [false,true,false]){
      r.y=t.raw.finish-(reverse ? .5 : 0);
      r.motion.velocity=512*65536;
      r.motion.travel=reverse?32768:0;
      Kart.tick(r,{});
      assert.equal(r.crossings,reverse?-1:0,t.name);
      assert.equal(r.lap,1,t.name);
      assert(!r.done);
    }
  }
  const {progress}=results;
  const {maps:grids,steps,boo,falls,routes}=trace.progress;
  assert.equal(Object.keys(grids).length,16);
  for(const [id,encoded] of Object.entries(grids)){
    const t=Kart.start(Kart.routes.findIndex(a=>+a[1]===+id),0,true).track;
    const cells=require("node:zlib").inflateSync(Buffer.from(encoded,"base64"));
    assert.equal(cells.length,128*128);
    cells.forEach((v,i)=>assert.equal(t.zone((i%128)*4,(i>>7)*4),v,t.name+" cell "+i));
  }
  assert.equal(steps.length,79);
  assert.deepEqual(progress.steps,steps);
  function checkRoute(label,actual,rows){
    assert.equal(actual.length,rows.length);
    rows.forEach((row,i)=>assert.deepEqual(actual[i],row,label+" frame "+(i+1)));
  }
  assert.equal(trace.contacts.length,70);
  for(const [i,{name,rows,changes,heights}] of trace.contacts.entries()){
    const actual=results.contacts[i];
    checkRoute(name,actual.rows,rows);
    if(changes){
      assert.deepEqual(actual.changes,changes,name+" impact and release");
      checkRoute(name+" height",actual.positions,heights);
    }
  }
  console.log("70 wall, kart and course hazard runs matched.");
  checkRoute("Boo Lake drift",progress.boo,boo.rows);
  assert.equal(falls.length,9);
  assert.equal(routes.length,3);
  // AMKE Peach Circuit OBJ captures. Frame one is the terrain hit.
  const [gap,water,lava,edge,rainbow]=progress.poses;
  for(const frames of [gap,rainbow]){
    assert(frames[15].falling&&frames[15].lift<0);
    assert(frames[16].hidden&&frames[107].hidden);
    assert.equal(frames[139].cloud,-6);
    assert.equal(frames[159].cloud,34);
    assert.equal(frames[179].cloud,62);
  }
  for(const [poses,reappear] of [[water,178],[lava,65]]){
    assert.deepEqual([2,11,20,29].map(f=>poses[f-1].splash),[0,1,2,null]);
    assert(poses[reappear-2].hidden&&!poses[reappear-1].hidden);
  }
  assert.equal(water[125].cloud,33);
  assert.equal(lava[53].cloud,72);
  assert(!edge[20].hidden&&edge[20].splash==null);
  progress.poses.forEach((poses,i)=>{
    assert.deepEqual(progress.releases[i],[Math.min(2,falls[i].coins),72,56,-9,null]);
    assert.equal(poses.at(-1).departure,0);
    assert.equal(poses.at(-1).cloud,72);
  });
  for(const [i,{rows}] of falls.entries())checkRoute("GP fall "+i,progress.falls[i],rows);
  for(const [i,{rows}] of routes.entries())checkRoute("Shortcut or ramp "+i,progress.routes[i],rows);
  assert.equal(trace.progress.restarts.length,6);
  for(const [i,{gas,rows}] of trace.progress.restarts.entries()){
    checkRoute("Restart with gas on frame "+gas,progress.restarts[i],rows);
  }
  console.log("16 checkpoint maps, 79 line probes, grass cut, jumps, recoveries and restarts matched.");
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
  assert.equal(trace.pickups.priorities.length,3);
  assert.equal(trace.pickups.pickups.length,26);
  assert.equal(trace.pickups.timers.length,6);
  assert.equal(trace.pickups.repeats.length,9);
  assert.deepEqual(results.pickups,trace.pickups);
  console.log("CPU priorities, 26 pickup boundaries, 9 repeat pickups and 6 roulette timings matched.");
  assert.equal(trace.rivals.length,3);
  trace.rivals.forEach(({grid,turns,pairs},cc)=>{
    const {opening,steering,impacts}=results.rivals[cc];
    assert.equal(grid.length,361);
    assert.equal(turns.length,[1054,1024,1196][cc]);
    assert.equal(pairs.length,[5,4,6][cc]);
    const matched=[99,240,104][cc];
    for(let i=0;i<matched;i++)assert.deepEqual(opening[i],grid[i],"CPU class "+cc+" frame "+(i+1));
    const first=grid.findIndex((row,i)=>JSON.stringify(opening[i])!==JSON.stringify(row));
    console.log((50+50*cc)+"cc GP opening matched "+(first<0?grid.length:first)+" consecutive frames.");
    turns.forEach((row,i)=>assert.deepEqual(steering[i],row.slice(-2),"CPU class "+cc+" turn "+i));
    pairs.forEach(([frame,pair],i)=>assert.deepEqual(impacts[i],pair.map(k=>k.slice(-2)),"CPU class "+cc+" impact "+frame));
  });
  console.log("3274 steering inputs and 15 moving CPU pairs matched.");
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
