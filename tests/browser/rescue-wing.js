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
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    if(!resume)await save("ready");
    const journey=[[34,"Entei","Red Wing"],[37,"Raikou","Sunset Wing"],[35,"Suicune","Rainbow Wing"],[60,"Ho-Oh"]];
    for(const [zone,name,wing] of journey){
      if((await state()).cleared.includes(zone))continue;
      assert.equal(await s.eval(id=>RescueStory.lock(Game.player.realms.rescue,id),zone),"");
      if(resume?.startsWith(name))await dungeon(zone,name,Number(resume.slice(name.length))-1);
      else await enter(zone,name);
      const t=await state();
      assert(t.cleared.includes(zone));
      if(wing)assert(t.story.includes(wing));
      assert(!t.story.includes(name),"First victory should not recruit "+name);
    }
    if(!(await state()).story.includes("Farewell")){
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",33);
      await walk("Up","y",16);
      await walk("Right","x",35);
      await s.press("ArrowUp",80);
      while(!(await state()).story.includes("Farewell")){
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
    const flags=await s.eval(()=>Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue.story);
    for(const flag of ["Red Wing","Sunset Wing","Rainbow Wing","Farewell"])assert(flags.includes(flag),flag);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
