"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5,7,8,9,11,13],
      story:["awake","Whiscash","Fugitives"],jobs:{13:3}});
  },{map:"PelipperPostOffice",x:18,y:19,facing:"up"},
  {out:"/tmp/rescue-late",storage:{"pokemon-sound":"off","pokemon-options":JSON.stringify({sound:2,textSpeed:2})}});
  const state=()=>s.eval(()=>({
    ...Overworld.position(),idle:Overworld.idle(),menu:GbaMenus.showing,set:RescueDirector.set,
    text:document.getElementById("textbox").textContent,zone:Game.player.realms.rescue.run?.zone,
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
    await s.press("z");
    await through(p=>idle(p)&&p.story.includes("Punish bad Mankey"),"101/74","4/3");
    for(const id of [42,15,17]){
      // Independent chapter saves, skipping the intervening construction and jobs.
      await s.eval(async id=>{
        const t=Game.player.realms.rescue;
        if(id!==42){
          Rescue.endRun(t);
          t.cleared.push(id===15?42:15);
          t.jobs[42]=6;
          for(const k of ["base","Rescue party","Underground"])RescueStory.give(t,k);
          if(id===17)RescueStory.give(t,"Teleport Gem");
        }
        await Overworld.teleport({map:"RescueBase",x:17,y:25,facing:"down"});
      },id);
      await enter(id,...(id===42?[]:id===15?["101/62","204/1"]:["171/4","207/1","172/1","207/2"]));
      await lose(...(id===42?[]:[id===15?"101/63":"101/67"]));
      const retry=id===42?[]:[id===15?"204/2":"207/3"];
      await enter(id,...retry);
      if(id===42)continue;
      await s.eval(async()=>{
        const t=Game.player.realms.rescue;
        t.run.depth=Rescue.zones[t.run.zone].floors.length;
        await Overworld.teleport(Rescue.advance(t));
      });
      await lose(id===15?"205/1":"208/1");
      await enter(id,...retry);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
