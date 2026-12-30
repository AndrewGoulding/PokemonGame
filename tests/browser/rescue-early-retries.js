"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0],
      story:["awake","First request"]});
  },{map:"RescueBase",x:17,y:25,facing:"down"},
  {out:process.env.DAWN_OUT||"/tmp/rescue-dawn",storage:{"pokemon-sound":"off","pokemon-options":JSON.stringify({sound:2,textSpeed:2})}});
  const state=()=>s.eval(()=>({
    ...Overworld.position(),idle:Overworld.idle(),menu:GbaMenus.showing,set:RescueDirector.set,
    text:(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent),zone:Game.player.realms.rescue.run?.zone,
    story:Game.player.realms.rescue.story
  }));
  const {idle,destination}=controls(s,state);
  async function through(test,...expected){
    const seen=new Set();
    for(let i=0;i<550;i++){
      const p=await state();
      if(i%60===30)console.log(i,p.map,p.zone,p.text,p.menu);
      if(p.set&&p.text.trim()&&!seen.has(p.set)){
        console.log(p.set);seen.add(p.set);
        await s.eval(()=>Screen.printed());
        await s.shot(p.set.replace("/","-"));
      }
      if(test(p)){
        assert.deepEqual([...seen],expected);
        return;
      }
      await s.press("z",65);
    }
    throw Error(JSON.stringify(await state()));
  }
  async function enter(id,...expected){
    await destination(id,String(id));
    await through(p=>idle(p)&&p.zone===id,...expected);
    console.log("Entered",id);
  }
  async function lose(...expected){
    // Start one turn from fainting and wait through an actual dungeon turn.
    await s.eval(()=>{
      const r=Game.player.realms.rescue.run;
      r.belly=1;r.hunger=9.5;r.hp=1;
    });
    await s.wait(320); // The overworld ignores input for 200 ms after a warp.
    await s.press(".");
    await through(p=>idle(p)&&p.map==="RescueBase"&&!p.zone,...expected);
    console.log("Returned to base");
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    for(const [id,group,gate] of [[1,21,180],[2,27,182],[3,33,184],[4,38,186],[5,42,188],[7,44,191]]){
      // Skip the successful rescue and intervening jobs between chapters.
      await s.eval(async id=>{
        const t=Game.player.realms.rescue;
        if(t.run){
          t.cleared.push(t.run.zone);
          Rescue.endRun(t);
        }
        if(id===2){t.jobs[1]=10;RescueStory.give(t,"Dugtrio");}
        if(id===3){
          t.jobs[2]=10;
          for(const key of ["friends","Team Meanies","Caterpie"])RescueStory.give(t,key);
        }
        await Overworld.teleport({map:"RescueBase",x:17,y:25,facing:"down"});
      },id);
      await enter(id,gate+"/1");
      await lose("101/"+group);
      await enter(id,...(id===4?[]:[gate+"/2"]));
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
