"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.MAGMA_OUT||require("node:path").join(__dirname,"out","magma");
const file=stage=>out+"/"+stage+".json";
function initial(){
  const p=JSON.parse(fs.readFileSync(process.argv[2]||"/tmp/rescue-uproar/complete.json","utf8"));
  const t=p.realms.rescue;
  assert(t.story.includes("base")&&!t.cleared.includes(15));
  // Start at the first Square meeting with the two follow-up jobs accepted.
  t.jobs[42]=4;
  t.missions={...t.missions,day:t.marketDay,list:[1,2].map(depth=>({zone:0,depth,type:0,client:16,target:16,item:55,prize:58,seed:depth,reward:0,active:true}))};
  return JSON.stringify(p);
}
async function main(){
  const resume=process.argv[3];
  const missing=[];
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},
    save:resume?fs.readFileSync(file(resume),"utf8"):initial(),
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y,facing}=Overworld.position();
    return {map,x,y,facing,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      done:t.run?.completed,story:t.story,cleared:t.cleared,jobs:t.jobs[42],lock:RescueStory.lock(t,15),sky:RescueStory.lock(t,17)};
  });
  async function save(name){
    console.log(name,await state());
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {advance,idle,walk,dungeon,enter,destination}=controls(s,state,save);
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    console.log(await state());
    if(resume?.startsWith("floor"))await dungeon(15,"magma",+resume.slice(5)-1);
    else if(resume!=="magma")await story();
    const end=await state();
    assert(end.story.includes("Teleport Gem")&&end.story.includes("cavernPit")&&end.cleared.includes(15));
    assert.equal(end.sky,"");
    if(resume==="magma"){
      await destination(17,"sky");
      await s.press("z");
      await advance(p=>p.menu==="yesno",30);
      await s.shot("sky-confirm");
      assert.match(await s.eval(()=>document.getElementById("textbox").textContent),/Sky Tower/);
    }
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
  async function story(){
    async function meeting(key){
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",33);
      await walk("Up","y",16);
      await walk("Right","x",35);
      await s.press("ArrowUp",80);
      await advance(p=>idle(p)&&p.story.includes(key));
      await s.shot(key);
      await walk("Down","y",20);
      await walk("Left","x",7,"RescueBase");
      await walk("Left","x",17);
    }
    if(!(await state()).story.includes("Rescue party")){
      await meeting("Rescue party");
      assert.match((await state()).lock,/2 more jobs/);
      await save("party");
    }
    if((await state()).jobs<6)await enter(0,"jobs");
    if(!(await state()).story.includes("Underground")){
      assert.equal((await state()).jobs,6);
      await meeting("Underground");
      await save("ready");
    }
    assert.equal((await state()).lock,"");
    await enter(15,"magma");
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
