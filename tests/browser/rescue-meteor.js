"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.METEOR_OUT||require("node:path").join(__dirname,"out","meteor");
const file=name=>out+"/"+name+".json";
function prepare(source){
  T.loadHeadless();
  const raw=JSON.parse(source),t=raw.realms.rescue;
  assert(t.cleared.includes(20)&&t.story.includes("Lugia"));
  for(const k of Object.keys(t))if(/^item[0-9]/.test(k))delete t[k];
  for(const id of [...RescueItems.hms,...RescueItems.relics])t[RescueItems.key(id)]=0;
  t.tms=[];t.reviverSeeds=3;t.berries=0;t.bag=[[58,1],[58,1],[58,1]];
  const player=Player.load(raw).player;
  // Older end-of-expedition checkpoints predate the saved morning selector.
  if(!player.realms.rescue.baseMorning)RescueStory.nextDay(player.realms.rescue);
  assert.equal(Rescue.itemCount(player.realms.rescue),3);
  return Player.serialize(player);
}
async function main(){
  const resume=process.argv[3],missing=[];
  const source=fs.readFileSync(resume?file(resume):process.argv[2]||require("node:path").join(__dirname,"out/birds/Lugia.json"),"utf8");
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:resume?source:prepare(source),
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y}=Overworld.position();
    return {map,x,y,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      story:t.story,cleared:t.cleared,seeds:t.reviverSeeds,lock:RescueStory.lock(t,21)};
  });
  async function save(name){
    const p=await state();
    console.log(name,p.map,p.x,p.y,p.seeds,p.story.slice(-3),p.lock);
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {dungeon,enter,walk,advance,idle}=controls(s,state,save,true);
  try{
    const stop=process.env.METEOR_STOP,seen=new Set(),press=s.press;
    if(stop){
      s.press=async(...args)=>{
        const text=await s.eval(()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent));
        const cues={greeting:"Hi, Xatu",shopping:"Shopping in",teasing:"cowardly",reply:"What's that?!",
          mirage:"was a mirage",unknown:"Where am I?",arrival:"sudden explosion",identity:"I am Deoxys",
          challenge:"I must know",empty:"no one here",returning:"time to go back"};
        for(const [key,line] of Object.entries(cues)){
          if(!seen.has(key)&&text.replace(/\s+/g," ").includes(line)){
            seen.add(key);console.log(key,text);await s.shot(key);
          }
        }
        return press(...args);
      };
    }else await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    if(!resume)await save("ready");
    if(!(await state()).story.includes("Meteor report")){
      await advance(p=>idle(p)&&p.story.includes("Meteor report"),900);
      await save("briefing");
    }
    assert.equal((await state()).lock,"");
    if(stop==="report"){
      for(const key of ["greeting","shopping","teasing","reply"])assert(seen.has(key),key);
      assert.deepEqual(missing,[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
      return;
    }
    if((await state()).map==="RescueBase"&&(await state()).x>17)await walk("Left","x",17);
    if(resume?.startsWith("Deoxys")&&resume!=="Deoxys"){
      if(process.env.METEOR_WAIT)await s.presses(".",Number(process.env.METEOR_WAIT));
      if(process.env.METEOR_STEP)await s.press("Arrow"+process.env.METEOR_STEP,110);
      await dungeon(21,"Deoxys",Number(resume.slice(6))-1);
    }else if(!(await state()).story.includes("Deoxys"))await enter(21,"Deoxys");
    assert((await state()).cleared.includes(21));
    if(stop==="battle"||stop==="empty"){
      for(const key of stop==="empty"?["empty","returning"]:["unknown","arrival","identity","challenge"])
        assert(seen.has(key),key);
      assert.deepEqual(missing,[]);assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
      return;
    }
    if(!(await state()).story.includes("Deoxys"))throw Error("No recruitment offer");
    assert.deepEqual(await s.eval(()=>{
      const t=Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue;
      return [RescueFriends.members(t).includes("Deoxys"),RescueFriends.level(t,"Deoxys"),RescueFriends.owned(t,RescueFriends.home("Deoxys"))];
    }),[true,35,true]);
    // The Clear Wing quest is independent of Deoxys. Continue it from this save.
    if(!stop&&(await state()).story.includes("Clear Wing")&&!(await state()).story.includes("Red Hill")){
      await enter(7,"Xatu");
      assert((await state()).story.includes("Red Hill"));
      assert.equal(await s.eval(()=>RescueStory.lock(Game.player.realms.rescue,34)),"");
    }
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
