"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {plan}=require("./rescue-walkthrough");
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
  async function advance(test,max=2000){
    for(let i=0;i<max;i++){
      const p=await state();
      if(test(p))return p;
      if(i%200===0)console.log(i,p.map,p.x,p.y,p.menu);
      await s.press("z",60);
    }
    throw Error(JSON.stringify(await state()));
  }
  const idle=p=>p.idle&&!p.menu;
  const walk=async(dir,axis,value,map)=>{
    for(let i=0;i<300;i++){
      const p=await state();
      if(idle(p)&&(map?p.map===map:p[axis]===value))return;
      if(idle(p))await s.press("Arrow"+dir,125);
      else await s.wait(90);
    }
    throw Error(JSON.stringify(await state()));
  };
  let actionsSelected=false;
  async function setEmber(){
    await s.wait(320);
    await s.press("Escape");
    await s.wait(450);
    if(!actionsSelected)for(let i=0;i<4;i++)await s.press("ArrowDown");
    await s.press("z");
    for(const name of ["actions","moves"]){
      await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:5000});
      await s.wait(250);
      await s.press("ArrowDown");
      await s.shot(name);
      await s.press("z");
    }
    await advance(idle,25);
    assert.equal(await s.eval(()=>Game.player.realms.rescue.run.setMoves?.Charmander),"Ember");
    actionsSelected=true;
  }
  async function dungeon(zone,label){
    let last=0,prev="",repeat=0;
    const kb=s.page.keyboard;
    for(let i=0;i<3200;i++){
      const a=await s.eval(plan,zone);
      if(a.end){
        assert.equal(last,zone===0?3:10);
        assert.equal(a.map,"RescueBase");
        await save(label);
        return;
      }
      if(a.busy){
        const p=await state();
        if(zone===0&&p.menu==="yesno"&&p.depth<3&&p.done?.includes(p.depth)){
          await s.press("ArrowDown");
        }
        await s.press("z",60);
        continue;
      }
      if(a.depth!==last){
        assert.equal(a.depth,++last);
        console.log(label,last,a.target,a.bosses,(await state()).nuts,a.hp,a.pp);
        if(zone===42&&last===10)assert.equal(a.bosses,label==="forest"?3:undefined);
        await s.shot(label+"-"+last);
      }
      const key=[last,a.k,a.turn].join();
      repeat=key===prev?repeat+1:0;prev=key;
      assert(!a.blocked&&repeat<12,JSON.stringify(a));
      if(!a.attack&&!a.poisoned&&!a.bosses&&a.hp<a.max*0.6&&a.belly>25){await s.press(".",85);continue;}
      const dirs=[["Down"],["Down","Right"],["Right"],["Up","Right"],["Up"],["Up","Left"],["Left"],["Down","Left"]][a.d];
      const keys=[...(a.attack?["c"]:dirs.length===2?["r"]:[]),...dirs.map(d=>"Arrow"+d)];
      for(const k of keys)await kb.down(k);
      await s.wait(78);
      for(const k of keys.reverse())await kb.up(k);
      if(a.attack)await s.press(a.pp>(a.depth<10?4:0)?"v":"z",65);
      await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing||!Game.player.realms.rescue.run,null,{timeout:500}).catch(()=>{});
    }
    throw Error("Dungeon timeout");
  }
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
    async function enter(label){
      await walk("Down","y",25);
      await s.press("ArrowDown",95);
      await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
      const index=await s.eval(()=>{
        const t=Game.player.realms.rescue;
        return [...new Set(Rescue.groups.slice(0,-1).flatMap(g=>g[1]))].filter(i=>!RescueStory.lock(t,i)).indexOf(42);
      });
      assert(index>=0);
      for(let i=0;i<index;i++)await s.press("ArrowDown",70);
      await s.shot(label+"-map");
      const p=await advance(p=>p.zone!=null&&idle(p),80);
      assert.equal(p.zone,42);
      await setEmber();
      await dungeon(42,label);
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
    if(!start.cleared.includes(42))await enter("forest");
    if(!(await state()).story.includes("first Chestnut")){
      await give(true);
      await give(false);
      assert((await state()).story.includes("first Chestnut"));
      await save("progress");
    }
    if(!(await state()).nuts)await enter("revisit");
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
