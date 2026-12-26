"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.RELIC_OUT||require("node:path").join(__dirname,"out","relic");
const file=stage=>out+"/"+stage+".json";
// Optional reproducible endurance run. Prepare a separate entrance save without
// altering the user's file. The dungeon still generates every encounter.
function prepared(source){
  T.loadHeadless();
  const raw=JSON.parse(source),team=raw.realms.rescue;
  assert.deepEqual([team.hero,team.partner],["Charmander","Squirtle"]);
  assert(team.team.includes("Magnemite")&&!team.cleared.includes(27));
  for(const k of Object.keys(team))if(/^item[0-9]/.test(k))delete team[k];
  team.reviverSeeds=17;
  team.bag=Array.from({length:17},()=>[58,1]);
  Object.assign(team.levels,{Charmander:70,Squirtle:70,Magnemite:70});
  const p=Player.load(raw).player,t=p.realms.rescue;
  assert.equal(RescueStory.lock(t,27),"");
  p.location=Rescue.begin(t,27,14);
  assert(p.location);
  return Player.serialize(p);
}
async function main(){
  const seeded=process.argv[3]==="--seeded";
  const resume=seeded?null:process.argv[3];
  const source=fs.readFileSync(resume?file(resume):process.argv[2]||require("node:path").join(__dirname,"out/sea/relic.json"),"utf8");
  const missing=[];
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},
    save:seeded?prepared(source):source,
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y,facing}=Overworld.position();
    return {map,x,y,facing,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      story:t.story,cleared:t.cleared,box:t.run?.musicBox,relic:RescueStory.lock(t,27)};
  });
  async function save(name){
    const checkpoint=await state();
    const d=checkpoint.depth;
    if(d){
      const info=await s.eval(()=>[Rescue.floor.theme,Object.values(Rescue.floor.objects).includes("Mew"),Game.player.realms.rescue.reviverSeeds]);
      console.log(name,info,checkpoint.story.slice(-4));
      assert.equal(info[0],d<=20?25:d<=50?37:17);
      if(d>15)assert(checkpoint.story.includes("Rock Part"));
      if(d>25)assert(checkpoint.story.includes("Ice Part"));
      if(d>35)assert(checkpoint.story.includes("Music Box"));
      if(seeded&&d===37)assert(info[1]);
      if(info[1])assert(checkpoint.box&&d>=36&&d<=98);
    }
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {dungeon,enter}=controls(s,state,save);
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    assert.equal((await state()).relic,"");
    if(seeded)await dungeon(27,"buried");
    else if(resume)await dungeon(27,"buried",+resume.slice(5)-1);
    else await enter(27,"buried");
    assert((await state()).cleared.includes(27));
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={prepared};
