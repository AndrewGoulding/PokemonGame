"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5,7,8,9,11,13],
      story:["awake","Whiscash","Punish bad Mankey"],jobs:{13:3}});
  },{map:"RescueBase",x:17,y:14,facing:"down"},{out:"/tmp/rescue-retries",storage:{"pokemon-sound":"off","pokemon-options":JSON.stringify({sound:2,textSpeed:2})}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue;
    return {idle:Overworld.idle(),text:(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent),
      zone:t.run?.zone,depth:t.run?.depth,story:t.story,map:Overworld.position().map};
  });
  async function advance(test,pattern,label){
    let found=false;
    for(let i=0;i<450;i++){
      const p=await state();
      if(i%60===30)console.log(i,p.map,p.zone,p.text,p.menu);
      if(!found&&pattern.test(p.text.replace(/\s+/g," "))){
        found=true;await s.shot(label);
      }
      if(test(p)&&p.idle){
        assert(found,label+" missing "+pattern);
        console.log(label);
        return;
      }
      await s.press("z",65);
    }
    throw Error(JSON.stringify(await state()));
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    for(const [zone,first,retry] of [[42,/brag/,/mocking/],[16,/Stay back/,/settle Groudon|psyched out|slugging/],[18,/airspace/,/You return/]]){
      for(const repeat of [false,true]){
        // Keep story flags between attempts. Stage the team one step before
        // the last staircase and use keyboard input to trigger the encounter.
        const step=await s.eval(async zone=>{
          const t=Game.player.realms.rescue;
          if(t.run)Rescue.endRun(t);
          const id=Rescue.entrance(zone);
          if(id===15&&!t.cleared.includes(42))t.cleared.push(42);
          if(id===17&&!t.cleared.includes(15))t.cleared.push(15);
          Rescue.begin(t,id,1);
          const depth=Rescue.zones[zone].floors.length;
          Object.assign(t.run,{zone,depth:depth-2});
          const pos=Rescue.advance(t),f=Rescue.floor;
          for(const [delta,dir] of [[56,"up"],[-56,"down"],[1,"left"],[-1,"right"]]){
            const k=f.goal+delta;
            if(![1,2].includes(f.tiles[k])||f.objects[k])continue;
            await Overworld.teleport({...pos,x:k%56,y:Math.floor(k/56),facing:dir});
            return {dir,depth};
          }
          throw Error("No approach to stairs");
        },zone);
        await s.walk(step.dir,1);
        await advance(p=>p.depth===step.depth,repeat?retry:first,zone+(repeat?"-retry":"-intro"));
        if(repeat)continue;
        await s.eval(()=>{const r=Game.player.realms.rescue.run;r.hp=1;r.belly=1;r.hunger=9.5;});
        await s.wait(320);
        await s.press(".");
        await advance(p=>!p.zone&&p.map==="RescueBase",/fainted/,zone+"-defeat");
        assert((await state()).story.includes("faced "+zone));
      }
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
