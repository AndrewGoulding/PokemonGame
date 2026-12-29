"use strict";
// Continue from a completed rescue-walkthrough.js save with keyboard input.
const T=require("./lib"),assert=require("node:assert/strict"),fs=require("node:fs");
async function run(zone,seed){
  const out="/tmp/rescue-route-"+zone+"-"+seed;
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:fs.readFileSync(out+"/finish.json","utf8")});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y,facing}=Overworld.position();
    return {map,x,y,facing,busy:!Overworld.idle()||!!GbaMenus.showing,menu:GbaMenus.showing,
      story:t.story,zone:t.run?.zone,objective:RescueStory.objective(t),party:RescueFriends.party(t)};
  });
  async function walk(dir,axis,goal,warp){
    const start=await state();
    for(let n=0;n<110;n++){
      const p=await state();
      if(warp?p.map===warp:p[axis]===goal&&!p.busy)return;
      if(p.busy)await s.wait(100);
      else await s.press("Arrow"+dir,95);
    }
    throw Error(JSON.stringify({start,dir,goal,now:await state()}));
  }
  async function talk(key){
    for(let i=0;i<1700;i++){
      const p=await state();
      if(!p.busy&&(key?p.story.includes(key):p.zone!=null)){
        console.log(key||"departure",p);
        return p;
      }
      if(i===10||i===100||i%200===199)await s.shot((key||"trail")+"-"+i);
      if(i%100===0)console.log(i,p.map,p.x,p.y,p.menu);
      await s.press("z",65);
    }
    throw Error(JSON.stringify(await state()));
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    console.log(await state());
    if(zone===7){
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",33);
      await walk("Up","y",8,"WhiscashPond");
      await walk("Up","y",12);
      await talk("Whiscash");
      await walk("Down","y",33,"MysteryDungeon");
      await walk("Right","x",33);
      await walk("Down","y",16);
      await walk("Right","x",35);
      await s.press("ArrowUp",80);
      await talk("Fugitives");
    }
    assert.equal((await state()).map,"RescueCamp");
    await walk("Up","y",13);
    await s.press("z");
    // Advance the readiness question, accept, then stop on the route fork.
    for(let i=0;i<2;i++){
      for(let n=0;n<100&&(await state()).menu!=="multichoice";n++)await s.press("z",65);
      assert.equal((await state()).menu,"multichoice");
      if(!i)await s.press("z");
    }
    await s.shot("trail");
    // The main route is first at all four forks.
    const p=await talk();
    assert.equal(p.zone,({7:8,8:9,9:11,11:13})[zone]);
    assert.equal(p.party.length,zone===11?3:2);
    if(zone===11)assert.equal(p.party[2],"Absol");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{
    console.log(await state());
    await s.shot("trail-end");await s.close();
  }
}
run(Number(process.argv[2]||7),Number(process.argv[3]||1)).catch(e=>{console.error(e);process.exitCode=1;});
