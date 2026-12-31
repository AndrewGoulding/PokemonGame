"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.WING_OUT||require("node:path").join(__dirname,"out","wing");
const file=name=>out+"/"+name+".json";
function prepare(source){
  T.loadHeadless();
  const raw=JSON.parse(source),t=raw.realms.rescue;
  assert(t.story.includes("Red Hill")&&t.leader==="Squirtle");
  for(const k of Object.keys(t))if(/^item[0-9]/.test(k))delete t[k];
  t.tms=[];t.reviverSeeds=14;t.berries=0;t.item82=4;t.item123=2;
  t.bag=Array.from({length:20},(_,i)=>[i<14?58:i<18?82:123,1]);
  const player=Player.load(raw).player;
  assert.equal(Rescue.itemCount(player.realms.rescue),20);
  return Player.serialize(player);
}
async function main(){
  const resume=process.argv[3],missing=[];
  const source=fs.readFileSync(resume?file(resume):process.argv[2]||require("node:path").join(__dirname,"out/meteor/Xatu.json"),"utf8");
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:resume?source:prepare(source),
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y}=Overworld.position();
    return {map,x,y,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      story:t.story,cleared:t.cleared,seeds:t.reviverSeeds,objective:RescueStory.objective(t)};
  });
  async function save(name){
    const p=await state();
    console.log(name,p.map,p.x,p.y,p.seeds,p.story.slice(-3),p.objective);
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {dungeon,enter,walk,advance,idle}=controls(s,state,save,true);
  try{
    const stop=process.env.WING_STOP;
    if(!stop)await s.page.emulateMedia({reducedMotion:"reduce"});
    const seen=new Set(),press=s.press;
    if(stop)s.press=async(...args)=>{
      const [set,text]=await s.eval(()=>[RescueDirector.set,document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent]);
      const capture=async key=>{
        if(seen.has(key))return;
        seen.add(key);console.log(key,text);await s.shot(key);
      };
      if(text.startsWith("???:"))await capture("voice");
      if(text.startsWith(stop+":")&&!set)await capture("challenge");
      if(["212/1","213/1","214/1"].includes(set)){
        if(/Gwooo/.test(text))await capture("defeat");
        if(/Wing/.test(text))await capture("wing");
        if(/Take this|If you|Rainbow Wing|You must/.test(text))await capture("transformation");
        if(/received/.test(text))await capture("received");
      }
      if(set==="1/45"&&text)await capture("farewell");
      if(set==="1/45"&&text.includes("keeled"))await capture("recovery");
      if(set==="1/43"&&text.includes("falling"))await capture("collapse");
      if(set==="104/9"&&text.includes("Wing"))await capture("clear-wing");
      if(set==="192/1"&&text.includes("reason"))await capture("xatu");
      if(set==="192/1"&&text.includes("However!"))await capture("vision");
      return press(...args);
    };
    await s.boot();await s.wait(1200);
    if(!resume)await save("ready");
    const check=async(...keys)=>{
      for(const key of keys)assert(seen.has(key),key);
      assert.deepEqual(missing,[]);
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    };
    if(stop==="canyon"){
      await dungeon(7,"Xatu",10);
      assert((await state()).story.includes("Red Hill"));
      return await check("xatu","vision");
    }
    const journey=[[34,"Entei","Red Wing"],[37,"Raikou","Sunset Wing"],[35,"Suicune","Rainbow Wing"],[60,"Ho-Oh"]];
    for(const [zone,name,wing] of journey){
      if(stop==="arrival")break;
      if((await state()).cleared.includes(zone))continue;
      assert.equal(await s.eval(id=>RescueStory.lock(Game.player.realms.rescue,id),zone),"");
      if(resume?.startsWith(name))await dungeon(zone,name,Number(resume.slice(name.length))-1);
      else await enter(zone,name);
      const t=await state();
      assert(t.cleared.includes(zone));
      if(wing)assert(t.story.includes(wing));
      assert(!t.story.includes(name),"First victory should not recruit "+name);
      if(stop===name){
        if(wing)assert(await s.eval(key=>Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue.story.includes(key),wing));
        return await check("voice","challenge",...(wing?["defeat","wing","received"]:[]));
      }
    }
    const visit=stop==="arrival"?"Clear Wing":"Farewell";
    if(!(await state()).story.includes(visit)){
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",33);
      await walk("Up","y",16);
      await walk("Right","x",35);
      await s.press("ArrowUp",80);
      while(!(await state()).story.includes(visit)){
        const key=await s.eval(()=>RescueStory.at(Game.player.realms.rescue,"visitor")[0]?.key);
        assert(key);
        await s.press("z");await s.wait(500);await s.shot(key);
        await advance(p=>idle(p)&&p.story.includes(key),900);
      }
      await walk("Down","y",20);
      await walk("Left","x",8);
      await walk("Left","x",7,"RescueBase");
      await walk("Left","x",17);
      await save("Spinda");
    }
    if(stop==="arrival")return await check("collapse","clear-wing");
    const flags=await s.eval(()=>Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue.story);
    for(const flag of ["Red Wing","Sunset Wing","Rainbow Wing","Farewell"])assert(flags.includes(flag),flag);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
