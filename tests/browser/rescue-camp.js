"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3,4,5,7],story:["Whiscash","Fugitives"]});
  },{map:"RescueCamp",x:28,y:16,facing:"up"},{out:"/tmp/rescue-camp",storage:{"pokemon-sound":"off"},
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}});
  const state=()=>s.eval(()=>({map:Overworld.position().map,menu:GbaMenus.showing,idle:Overworld.idle(),
    zone:Game.player.realms.rescue.run?.zone,set:RescueDirector.set,text:document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent}));
  const idle=p=>p.idle&&!p.menu;
  async function advance(test){
    for(let i=0;i<280;i++){
      const p=await state();
      if(test(p))return p;
      await s.press("z",65);
    }
    throw Error(JSON.stringify(await state()));
  }
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:8000});
  async function trail(){
    await s.walk("up",3);await s.press("z");
    await advance(p=>p.menu==="multichoice"&&p.set==="193/3");
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    assert.equal((await s.player()).location.map,"RescueCamp");
    await trail();await s.shot("ready");
    await s.press("ArrowDown");await s.press("z");
    await advance(p=>p.text.includes("ready.")&&p.menu==="dialogue");
    await advance(idle);
    assert(!(await state()).zone);
    assert(await s.eval(()=>Overworld.follower.shown()));
    await s.press("z");await advance(p=>p.menu==="multichoice");
    await s.press("z");await advance(p=>p.menu==="multichoice");
    await s.shot("fork");await s.press("ArrowDown");await s.press("z");
    await advance(p=>idle(p)&&p.zone===47);
    await s.wait(850);await s.shot("rock");
    await s.press("Escape");await menu("start");
    for(let i=0;i<3;i++)await s.press("ArrowDown");
    await s.press("z");await menu("multichoice");
    await s.press("ArrowDown");await s.press("z");
    await s.page.waitForSelector('.rescue-opening[aria-label*="Quicksave"]');
    await s.press("ArrowDown");await s.press("z");
    await menu("yesno");await s.press("z");
    await advance(p=>p.set==="193/5"&&p.text.includes("through"));
    await s.shot("retry");await advance(idle);await s.wait(750);
    assert.equal((await state()).map,"RescueCamp");
    await s.press("Escape");await menu("start");
    for(let i=0;i<10&&(await state()).text!=="Others";i++)await s.press("ArrowDown");
    await s.press("z");
    for(let i=0;i<10&&(await state()).text!=="Dungeons";i++)await s.press("ArrowDown");
    assert.equal((await state()).text,"Dungeons");
    await s.press("z");
    await advance(p=>idle(p)&&p.zone===8);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Camp refusal, Rock Path, failed detour and Lapis Cave passed.");
  }finally{
    console.log(await state());await s.shot("last");await s.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
