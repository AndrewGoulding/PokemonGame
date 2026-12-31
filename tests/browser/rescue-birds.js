"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.BIRDS_OUT||require("node:path").join(__dirname,"out","birds");
const file=name=>out+"/"+name+".json";
function prepare(source){
  T.loadHeadless();
  const raw=JSON.parse(source),t=raw.realms.rescue;
  assert(t.cleared.includes(28)&&t.leader==="Squirtle");
  t.team=[];t.levels.Squirtle=100;t.hasBow=true;t.bowHolder="Squirtle";
  for(const k of Object.keys(t))if(/^item[0-9]/.test(k))delete t[k];
  t.reviverSeeds=12;t.berries=0;t.item82=6;
  t.bag=Array.from({length:18},(_,i)=>[i<12?58:82,1]);
  return Player.serialize(Player.load(raw).player);
}
async function main(){
  const resume=process.argv[3],missing=[];
  const source=fs.readFileSync(resume?file(resume):process.argv[2]||require("node:path").join(__dirname,"out/solar/valley.json"),"utf8");
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:resume?source:prepare(source),
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y}=Overworld.position();
    return {map,x,y,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      story:t.story,cleared:t.cleared,seeds:t.reviverSeeds,lock:RescueStory.lock(t,20)};
  });
  async function save(name){
    const p=await state();
    console.log(name,p.map,p.x,p.y,p.seeds,p.story.slice(-3),p.lock);
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {dungeon,enter,walk,advance,idle}=controls(s,state,save,true);
  const levels={Zapdos:45,Moltres:52,Articuno:53,Lugia:30};
  async function recruit(zone,name){
    if((await state()).story.includes(name))return;
    for(let i=0;i<10;i++){
      if(!i&&resume?.startsWith(name)&&resume!==name){
        if(process.env.BIRDS_WAIT)await s.presses(".",Number(process.env.BIRDS_WAIT));
        await dungeon(zone,name,+resume.slice(name.length)-1);
      }
      else await enter(zone,name);
      if((await state()).story.includes(name))return;
      console.log("Retry",name);
    }
    throw Error("No offer for "+name);
  }
  try{
    if(!process.env.BIRDS_BATTLE)await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    if(!resume)await save("ready");
    // Replay a single summit from its approach floor. Recruitment is random.
    if(process.env.BIRDS_BATTLE){
      const [label,n]=resume.match(/^([A-Za-z]+)([0-9]+)$/).slice(1);
      const zone={Zapdos:5,Moltres:9,Articuno:11,Lugia:20}[label];
      const empty=(await state()).story.includes(label);
      const pages=new Set(),press=s.press;
      const speech=await s.eval(zone=>RescueScenes[zone===20?"encounter20":"rematch"+({5:6,9:10,11:12}[zone])],zone);
      s.press=async(...args)=>{
        const text=await s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent);
        if((empty?/no one|isn.t here|time to go back|impossible to go/i.test(text):text.startsWith(label+":")&&speech.includes(text.replace(/\s+/g," ")))&&!pages.has(text)){
          pages.add(text);
          console.log(label,text);
          await s.shot(label+"-speech-"+pages.size);
        }
        return press(...args);
      };
      await dungeon(zone,label,+n-1);
      assert.equal(pages.size,empty?2:{Zapdos:4,Moltres:7,Articuno:5,Lugia:7}[label]);
      assert.deepEqual(missing,[]);
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
      return;
    }
    for(const [id,name] of [[5,"Zapdos"],[9,"Moltres"],[11,"Articuno"]])await recruit(id,name);
    if(!(await state()).story.includes("Vortex Stone")){
      if(resume!=="briefing"){
        await walk("Down","y",22);
        await walk("Right","x",26,"MysteryDungeon");
        await walk("Right","x",33);
        await walk("Up","y",16);
        await walk("Right","x",35);
        await s.press("ArrowUp",80);
        while(!(await state()).story.includes("Alakazam")){
          const key=await s.eval(()=>RescueStory.at(Game.player.realms.rescue,"visitor")[0]?.key);
          assert(key);
          console.log("visitor",key);
          await s.press("z");await s.wait(500);await s.shot(key);
          await advance(p=>idle(p)&&p.story.includes(key),900);
        }
        await walk("Down","y",20);
        await walk("Left","x",8);
        await walk("Left","x",7,"RescueBase");
        await save("briefing");
      }
      await walk("Left","x",9);
      await s.press("ArrowLeft");
      const menu=async()=>{
        await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:8000});
        await s.wait(350);
      };
      await menu();await s.press("z");await menu();
      const index=await s.eval(()=>RescueFriends.areas.filter(a=>RescueFriends.owned(Game.player.realms.rescue,a))
        .sort((a,b)=>a.name.localeCompare(b.name)).findIndex(a=>a.name==="Legendary Island"));
      assert(index>=0);
      for(let i=0;i<index;i++)await s.press("ArrowDown",80);
      await s.shot("atlas");await s.press("z");
      await s.page.waitForFunction(()=>RescueDirector.set==="158/2"&&
        document.getElementById("textbox").textContent.includes("Fire, ice"),null,{timeout:60000});
      await s.shot("vortex-stone");
      await advance(p=>idle(p)&&p.story.includes("Vortex Stone"),400);
      assert.equal(await s.eval(()=>RescueFriends.maps[Overworld.position().map]?.name),"Legendary Island");
      await s.shot("birds");
      await s.press("ArrowUp");await s.press("ArrowDown");await menu();await s.press("x");
      await walk("Right","x",17);
      await save("island");
    }
    assert.equal((await state()).lock,"");
    if(process.env.BIRDS_STOP==="island"){
      assert.deepEqual(missing,[]);
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
      return;
    }
    await recruit(20,"Lugia");
    assert.deepEqual(await s.eval(names=>{
      const t=Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue;
      return Object.fromEntries(names.map(n=>[n,RescueFriends.members(t).includes(n)&&RescueFriends.level(t,n)]));
    },Object.keys(levels)),levels);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
