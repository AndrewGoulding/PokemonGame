"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3],story:["awake","Caterpie"]});
  },{map:"RescueBase",x:17,y:25,facing:"down"},{out:process.env.ENTRANCES_OUT||"/tmp/rescue-entrances",storage:{"pokemon-sound":"off"},
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}});
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name);
  try{
    for(const answer of [0,1]){
      if(answer)await s.page.reload();
      await s.boot();
      await s.walk("down",1);
      await menu("multichoice");
      const index=await s.eval(()=>{
        const team=Game.player.realms.rescue;
        return [...new Set(Rescue.groups.slice(0,-1).flatMap(g=>g[1]))].filter(i=>!RescueStory.lock(team,i)).indexOf(4);
      });
      assert(index>=0);
      for(let i=0;i<index;i++)await s.press("ArrowDown");
      await s.press("z");await menu("yesno");await s.press("z");
      let chosen=false,reply=false,briefed=false,entered=false;
      for(let i=0;i<850;i++){
        const p=await s.eval(()=>({text:document.getElementById("textbox").textContent,set:RescueDirector.set,
          menu:GbaMenus.showing,zone:Game.player.realms.rescue.run?.zone,idle:Overworld.idle()}));
        if(p.zone===4&&p.idle){entered=true;break;}
        if(p.menu==="multichoice"){
          assert.equal(p.set,"186/1");assert(!chosen);chosen=true;
          await s.shot("question");
          if(answer)await s.press("ArrowDown");
        }
        if(!reply&&(answer?/Back me up|catch my drift/:/in pain too|anything to eat/).test(p.text)){
          assert(chosen);reply=true;await s.shot("answer-"+answer);
        }
        if(p.text.includes("B9F"))briefed=true;
        await s.press("z",60);
      }
      assert.deepEqual({chosen,reply,briefed,entered},{chosen:true,reply:true,briefed:true,entered:true});
      console.log("Silent Chasm choice",answer,"led to B1F");
    }
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
