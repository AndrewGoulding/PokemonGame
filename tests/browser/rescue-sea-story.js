"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",postgamePending:true,
      cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17],
      story:["awake","base","Teleport Gem","towerView","faced 18","Whiscash","Punish bad Mankey","Rescue party","Underground"]});
  },{map:"RescueBase",x:17,y:14,facing:"down"},{out:"/tmp/rescue-sea-story",
    storage:{"pokemon-sound":"off","pokemon-options":JSON.stringify({sound:2,textSpeed:2})}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue;
    return {...Overworld.position(),menu:GbaMenus.showing,idle:Overworld.idle(),story:t.story,
      set:RescueDirector.set,text:document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent,lock:RescueStory.lock(t,19)};
  });
  const {idle,walk}=controls(s,state);
  async function through(label,test,answers=[]){
    const sets=new Set(),lines=[];
    for(let i=0;i<600;i++){
      const p=await state();
      if(p.set)sets.add(p.set);
      if(p.text)lines.push(p.text);
      if(test(p)&&idle(p)){
        assert.equal(answers.length,0);
        console.log(label,[...sets]);
        return {sets,text:lines.join(" ").replace(/\s+/g," ")};
      }
      if(p.menu==="multichoice"){
        assert(answers.length,label);
        await s.shot(label+"-choice-"+answers.length);
        if(answers.shift())await s.press("ArrowDown");
      }
      await s.press("z",65);
    }
    throw Error(JSON.stringify(await state()));
  }
  async function talk(label,test,answers){
    await s.wait(350);await s.press("z");
    return through(label,test,answers);
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    const morning=await through("morning",()=>true);
    assert(morning.sets.has("101/69")&&morning.text.includes("Snubbull"));
    await walk("Down","y",22);
    await walk("Right","x",26,"MysteryDungeon");
    await walk("Right","x",33);
    await walk("Up","y",9);
    await s.press("ArrowUp",110);
    await through("pond",p=>p.story.includes("Luminous Cave"));
    await walk("Down","y",33,"MysteryDungeon");
    await walk("Right","x",33);
    await walk("Down","y",20);
    await walk("Left","x",8);
    await s.press("ArrowLeft",110);
    const team=await through("formation",p=>p.story.includes("Team formation"),[1,0]);
    assert(team.sets.has("101/71")&&team.sets.has("101/72"));
    await walk("Right","x",26,"MysteryDungeon");
    await walk("Right","x",33);
    await walk("Up","y",16);
    await walk("Right","x",35);
    await s.press("ArrowUp",80);
    await talk("Medicham",p=>p.story.includes("Medicham"));
    const no=await talk("refuse",()=>true,[1]);
    assert(no.text.includes("Humph")&&!no.text.includes("stormy sea"));
    assert.match((await state()).lock,/Lombre/);
    const yes=await talk("accept",p=>p.story.includes("Lombre"),[0]);
    assert(!yes.text.includes("Humph")&&yes.text.includes("stormy sea"));
    assert.match((await state()).lock,/Whiscash/);
    await walk("Left","x",33);
    await walk("Up","y",8,"WhiscashPond");
    await walk("Up","y",12);
    await talk("Dive",p=>p.story.includes("Dive"));
    assert.equal((await state()).lock,"");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
