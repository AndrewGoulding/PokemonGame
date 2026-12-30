"use strict";
const assert=require("node:assert/strict");
const {inflateSync}=require("node:zlib");
const path=require("node:path");
const scripts=["data/kart-rom.js","data/kart-lines.js","game/kart-motion.js","game/kart.js"];
const fields=["x","y","velocity","accel","steer","heading","slip","height","verticalSpeed","driftTime","charged"];
function decode(encoded){
  const data=inflateSync(Buffer.from(encoded,"base64"));
  assert.equal(data.length%31,0);
  return Array.from({length:data.length/31},(_,frame)=>{
    const p=frame*31;
    return [data.readInt32LE(p),data.readInt32LE(p+4),data.readInt32LE(p+8),data.readInt32LE(p+12),
      data.readInt16LE(p+16),data.readUInt16LE(p+18),data.readInt16LE(p+20),data.readInt32LE(p+22),
      data.readInt16LE(p+26),data.readUInt16LE(p+28),data[p+30]];
  });
}
function replay({engine,driver}){
  const normal=[[18,"right"],[14,"left"],[8]];
  const drift=[[12,"left","b"],[22,"right","b"],[12,"left","b"],[23,"right","b"],[20,"b"]];
  const r=Kart.start(Kart.cups[0].indices[0],driver,false,engine,1);
  // Reproduce the isolated straight after the pack has pulled away.
  r.bots=[];r.hazards=[];r.money=[];r.boxes=[];
  function run(r,steps,surface){
    const out=[];
    for(const [count,...keys] of steps){
      const input={a:true,...Object.fromEntries(keys.map(k=>[k,true]))};
      for(let i=0;i<count;i++){
        Kart.tick(r,input);
        if(surface<64)r.track.tile=()=>64;
        const m=r.motion;
        out.push([r.x*262144,r.y*262144,m.velocity,m.accel,m.steer,m.heading,m.slip,
          r.air*256,r.vz||0,r.driftTime,+r.charged]);
      }
    }
    return out;
  }
  const boosted={...r,motion:{...r.motion},track:{...r.track},history:r.history.slice()};
  run(boosted,[[12]]);
  boosted.track.tile=()=>22;
  const rows={approach:run(r,[[95]]),padDrift:run(boosted,[[38],...drift],22)};
  function test(tile,steps){
    const race={...r,motion:{...r.motion},track:{...r.track,tile:()=>tile},history:r.history.slice()};
    return run(race,steps,tile);
  }
  for(let tile=64;tile<=94;tile+=2){
    rows[tile]=test(tile,normal);
    rows["d"+tile]=test(tile,drift);
  }
  for(const tile of [0,16,18,20,22,24,28,30])rows[tile]=test(tile,normal);
  if(engine===2&&driver===0)rows.spin=test(24,[[120]]);
  return rows;
}
async function main(){
  global.window=global;global.WORLD_MAPS={RealmHub:{signs:[]}};
  for(const file of scripts)require("../"+file);
  let browser,page;
  if(process.argv.includes("--browser")){
    const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
    page=await browser.newPage();
    await page.evaluate(()=>{window.WORLD_MAPS={RealmHub:{signs:[]}};});
    for(const file of scripts)await page.addScriptTag({path:path.join(__dirname,"..",file)});
  }
  let frames=0;
  try{
    for(let engine=0;engine<3;engine++)for(let driver=0;driver<8;driver++){
      const id=engine+"-"+driver;
      const expected=require("./fixtures/kart-surfaces/"+id+".json");
      const rows=replay({engine,driver});
      // Every driver must charge on the same steering frame and
      // accelerate out of the turn even in the slowest class.
      assert.equal(rows.padDrift.findIndex(row=>row[10]),106,id+" charge frame");
      assert.equal(rows.padDrift.at(-1)[3]>>16,3,id+" mini-turbo acceleration");
      if(page)assert.deepEqual(await page.evaluate(replay,{engine,driver}),rows);
      assert.deepEqual(Object.keys(expected).sort(),Object.keys(rows).sort());
      for(const [name,encoded] of Object.entries(expected)){
        const samples=decode(encoded);
        assert.equal(rows[name].length,samples.length);
        frames+=samples.length;
        samples.forEach((row,i)=>row.forEach((v,j)=>{
          if(rows[name][i][j]!==v)assert.fail(id+" "+name+" frame "+(i+1)+" "+fields[j]+" expected "+v+" saw "+rows[name][i][j]);
        }));
      }
    }
    console.log(frames+" surface frames matched for all 8 drivers in all 3 classes.");
  }finally{await browser?.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
