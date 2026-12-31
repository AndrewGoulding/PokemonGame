"use strict";
// Approach B40F on foot with and without a previously recruited Kyogre.
const T=require("./lib"),assert=require("node:assert/strict");
async function run(empty){
  let step;
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Charmander",partner:"Squirtle",
      levels:{Charmander:70,Squirtle:70},cleared:empty?[0,17,19]:[0,17],
      story:["friends","Team formation","Medicham","Lombre","Dive",...empty?["Kyogre"]:[]]});
    Rescue.begin(t,19,14);
    t.run.depth=39;
    delete t.run.explored;
    p.location=Rescue.install(t.run,t);
    const f=Rescue.floor;
    for(const [dir,d] of [["Up",-56],["Down",56],["Left",-1],["Right",1]]){
      const k=f.goal-d;
      if(f.tiles[k]===1&&!f.objects[k]){
        Object.assign(p.location,{x:k%56,y:Math.floor(k/56),facing:dir.toLowerCase()});
        step="Arrow"+dir;
        break;
      }
    }
    assert(step);
  },null,{out:"/tmp/rescue-kyogre-scenes",storage:{"pokemon-sound":"off","pokemon-options":JSON.stringify({sound:2,textSpeed:2})}});
  const seen=new Set(),label=empty?"empty":"challenge";
  try{
    await s.boot();await s.wait(800);
    await s.press(step,120);
    for(let i=0;i<220;i++){
      const p=await s.eval(()=>({map:Overworld.position().map,idle:Overworld.idle(),menu:GbaMenus.showing,
        depth:Game.player.realms.rescue.run?.depth,text:(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent)}));
      const text=p.text.replace(/\s+/g," ");
      for(const [name,phrase] of Object.entries({roar:"Gwoooo",recovery:"recover",reveal:"I am Kyogre",absent:"lord of this area",exit:"time to go back"})){
        if(!seen.has(name)&&text.includes(phrase)){
          seen.add(name);
          await s.shot(name);
        }
      }
      if(p.idle&&!p.menu&&(empty?p.map==="RescueBase":p.depth===40)){
        console.log(label,[...seen]);
        assert.deepEqual([...seen],empty?["absent","exit"]:["roar","recovery","reveal"]);
        assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
        return;
      }
      await s.press("z",75);
    }
    throw Error(label+" did not finish: "+[...seen]);
  }finally{await s.shot(label);await s.close();}
}
(async()=>{await run(false);await run(true);})().catch(e=>{console.error(e);process.exitCode=1;});
