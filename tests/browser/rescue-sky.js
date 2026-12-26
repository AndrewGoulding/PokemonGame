"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.SKY_OUT||require("node:path").join(__dirname,"out","sky");
const file=stage=>out+"/"+stage+".json";
async function main(){
  const resume=process.argv[3];
  const missing=[];
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},
    save:resume?fs.readFileSync(file(resume),"utf8"):fs.readFileSync(process.argv[2]||require("node:path").join(__dirname,"out/magma/magma.json"),"utf8"),
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y,facing}=Overworld.position();
    return {map,x,y,facing,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      pending:t.postgamePending,story:t.story,cleared:t.cleared,sky:RescueStory.lock(t,17)};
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
    if(resume?.startsWith("floor"))await dungeon(17,"ending",+resume.slice(5)-1);
    else if(!resume)await enter(17,"ending");
    const end=await state();
    assert(end.cleared.includes(17)&&end.story.includes("towerView"));
    assert.match(end.sky,/Fly/);
    if(!resume||resume.startsWith("floor")){
      const stored=await s.eval(()=>localStorage.getItem(Save.KEY));
      assert(JSON.parse(stored).realms.rescue.postgamePending);
      fs.writeFileSync(file("credits"),stored);
      await s.page.reload();
      await s.boot();
    }
    if(resume!=="ending"&&resume!=="pond"){
      await s.shot("morning");
      await advance(idle);
      assert(!(await state()).pending);
    }
    if(resume!=="pond"){
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",33);
      await walk("Up","y",9);
      await s.press("ArrowUp",100);
      await advance(p=>idle(p)&&p.story.includes("Luminous Cave"),600);
      await save("pond");
    }
    await walk("Down","y",33,"MysteryDungeon");
    await walk("Right","x",33); // Butterfree stands at (32,14).
    await walk("Down","y",20);
    await walk("Left","x",8);
    await s.press("ArrowLeft",100);
    await advance(p=>idle(p)&&p.story.includes("Team formation"),600);
    await save("postgame");
    assert(await s.eval(()=>RescueFriends.flexible(Game.player.realms.rescue)));
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
