"use strict";
// Enter each guardian floor from the preceding floor and play through the fight.
const T=require("./lib"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
async function run(depth){
  const out=process.env.RELIC_SCENES_OUT||"/tmp/rescue-relic-scenes";
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Charmander",partner:"Squirtle",
      levels:{Charmander:100,Squirtle:100},cleared:[0,17,19],
      story:["friends","Shiftry","Relic mail","Relic rumor","Team formation","Dive",
        ...["Rock Part","Ice Part"].slice(0,(depth-15)/10)]});
    Rescue.begin(t,27,14);
    t.run.depth=depth-1;
    delete t.run.explored;
    p.location=Rescue.install(t.run,t);
  },null,{out,storage:{"pokemon-sound":"off","pokemon-options":JSON.stringify({sound:2,textSpeed:2})}});
  const seen=new Set();
  async function state(){
    const p=await s.eval(()=>{
      const t=Game.player.realms.rescue;
      return {menu:GbaMenus.showing,story:t.story,cleared:t.cleared,depth:t.run?.depth,
        text:(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent)};
    });
    for(const [label,phrase] of Object.entries({alarm:"INTRUDER",warning:"EXTERMINATE",
        part:"obtained the",reaction:"reacting",box:"obtained the Music Box"})){
      if(!seen.has(label)&&p.text.replace(/\s+/g," ").includes(phrase)){
        seen.add(label);
        await s.shot(depth+"-"+label);
      }
    }
    return p;
  }
  try{
    await s.boot();await s.wait(1000);
    await controls(s,state,async()=>{}).dungeon(27,"relic",depth-2,depth+1);
    const p=await state();
    console.log(depth,[...seen],p.story.slice(-4));
    assert.equal(p.depth,depth+1);
    assert(p.story.includes({15:"Rock Part",25:"Ice Part",35:"Music Box"}[depth]));
    for(const key of ["alarm","warning","part",...depth===35?["reaction","box"]:[]])assert(seen.has(key),key);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot(depth+"-last");await s.close();}
}
(async()=>{for(const d of process.argv.length>2?process.argv.slice(2).map(Number):[15,25,35])await run(d);})()
  .catch(e=>{console.error(e);process.exitCode=1;});
