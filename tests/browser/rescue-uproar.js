"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out="/tmp/rescue-uproar";
const file=stage=>out+"/"+stage+".json";
function initial(){
  const p=JSON.parse(fs.readFileSync(process.argv[2]||"/tmp/rescue-route-13-4/finish.json","utf8"));
  const t=p.realms.rescue;
  assert(t.cleared.includes(13)&&!t.cleared.includes(42)&&!t.jobs[13]);
  const job=depth=>({zone:0,depth,type:0,client:16,target:16,item:55,prize:58,seed:depth,reward:0});
  // Two active jobs and one new notice, all on distinct floors.
  t.missions={...t.missions,day:t.marketDay,board:[job(1)],list:[2,3].map(d=>({...job(d),active:true}))};
  p.location={map:"PelipperPostOffice",x:18,y:19,facing:"up"};
  return JSON.stringify(p);
}
async function main(){
  const resume=process.argv[3];
  const s=await T.start(null,null,{out,save:resume?fs.readFileSync(file(resume),"utf8"):initial()});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y,facing}=Overworld.position();
    return {map,x,y,facing,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      done:t.run?.completed,story:t.story,cleared:t.cleared,jobs:t.jobs[13],nuts:RescueBag.amount(t,104),lock:RescueStory.lock(t,42)};
  });
  async function save(name){
    console.log(name,await state());
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {advance,idle,walk,dungeon,enter}=controls(s,state,save);
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    console.log(await state());
    if(!resume){
      await advance(p=>p.zone===0&&idle(p));
      await dungeon(0,"jobs");
    }
    await story();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
  async function story(){
    const start=await state();
    assert.equal(start.jobs,3);
    if(!start.story.includes("Punish bad Mankey")){
      assert.match(start.lock,/bulletin board/);
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",52,"PelipperPostOffice");
      await walk("Right","x",18);
      await walk("Up","y",19);
      await advance(p=>idle(p)&&p.story.includes("Punish bad Mankey"));
      assert.equal((await state()).lock,"");
      await walk("Down","y",20);
      await walk("Left","x",7,"MysteryDungeon");
      await walk("Left","x",7,"RescueBase");
      await walk("Left","x",17);
      await save("notice");
    }
    async function give(decline){
      const before=await state();
      assert(before.nuts>0);
      await walk("Down","y",21);
      await walk("Right","x",19);
      await s.press("ArrowUp",75);
      await advance(p=>p.menu==="multichoice",100);
      await s.shot(decline?"refuse":"deliver");
      if(decline)await s.press("ArrowDown");
      await s.press("z");
      const after=await advance(idle);
      assert.equal(after.nuts,before.nuts-(decline?0:1));
      if(decline)assert.deepEqual(after.story,before.story);
      await walk("Left","x",17);
    }
    if(!start.cleared.includes(42))await enter(42,"forest");
    if(!(await state()).story.includes("first Chestnut")){
      await give(true);
      await give(false);
      assert((await state()).story.includes("first Chestnut"));
      await save("progress");
    }
    if(!(await state()).nuts)await enter(42,"revisit");
    await give(false);
    assert((await state()).story.includes("base"));
    await save("complete");
    await walk("Up","y",14);
    await s.press("z");
    await advance(p=>idle(p)&&p.map==="RescueBaseRoom",100);
    await save("interior");
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
