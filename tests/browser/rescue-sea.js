"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.SEA_OUT||require("node:path").join(__dirname,"out","sea");
const file=stage=>out+"/"+stage+".json";
async function main(){
  const resume=process.argv[3];
  const missing=[];
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},
    save:resume?fs.readFileSync(file(resume),"utf8"):fs.readFileSync(process.argv[2]||require("node:path").join(__dirname,"out/sky/postgame.json"),"utf8"),
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y,facing}=Overworld.position();
    return {map,x,y,facing,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      story:t.story,cleared:t.cleared,sea:RescueStory.lock(t,19),relic:RescueStory.lock(t,27)};
  });
  async function save(name){
    const checkpoint=await state();
    if(checkpoint.zone===19){
      const [theme,weather]=await s.eval(()=>[Rescue.floor.theme,Game.player.realms.rescue.run.weather]);
      assert.equal(theme,checkpoint.depth===40?74:checkpoint.depth>=16?49:0);
      if(checkpoint.depth===40)assert.equal(weather,"rain");
    }
    console.log(name,checkpoint);
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {advance,idle,walk,dungeon,enter}=controls(s,state,save);
  async function talk(key){
    console.log(key,(await state()).map);
    await s.press("z");
    await s.wait(450);
    await s.shot(key);
    await advance(p=>idle(p)&&p.story.includes(key),450);
  }
  async function square(){
    await walk("Right","x",26,"MysteryDungeon");
    await walk("Right","x",33);
    await walk("Up","y",16);
    await walk("Right","x",35);
    await s.press("ArrowUp",80);
  }
  async function home(){
    await walk("Down","y",20);
    await walk("Left","x",8);
    await walk("Left","x",7,"RescueBase");
    await walk("Left","x",17);
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    if(!resume){
      assert.match((await state()).sea,/Medicham/);
      await square();
      await talk("Medicham");
      assert.match((await state()).sea,/Lombre/);
      await talk("Lombre");
      assert.match((await state()).sea,/Whiscash/);
      await walk("Left","x",33);
      await walk("Up","y",8,"WhiscashPond");
      await walk("Up","y",12);
      await talk("Dive");
      assert.equal((await state()).sea,"");
      await walk("Down","y",33,"MysteryDungeon");
      await walk("Right","x",33);
      await home();
      await save("dive");
    }
    if(resume?.startsWith("floor"))await dungeon(19,"sea",+resume.slice(5)-1);
    else if(!resume||resume==="dive")await enter(19,"sea");
    assert((await state()).cleared.includes(19));
    assert.match((await state()).relic,/mailbox/);
    await walk("Down","y",17);
    await walk("Left","x",15);
    await s.press("ArrowUp",80);
    await talk("Relic mail");
    assert.match((await state()).relic,/Lombre/);
    await walk("Right","x",17);
    await walk("Down","y",22);
    await square();
    await talk("Relic rumor");
    assert.match((await state()).relic,/Shiftry/);
    await talk("Shiftry");
    assert.equal((await state()).relic,"");
    await home();
    await save("relic");
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
