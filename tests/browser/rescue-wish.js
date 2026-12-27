"use strict";
const T=require("./lib"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.WISH_OUT||path.join(__dirname,"out","wish");
const file=name=>path.join(out,name+".json");
async function main(){
  const mode=process.argv[3],missing=[];
  const raw=JSON.parse(fs.readFileSync(mode?file(mode):process.argv[2]||path.join(__dirname,"out","western","Save Medicham.json")));
  const team=raw.realms.rescue;
  if(!mode){
    assert(team.story.includes("Save Medicham"));
    raw.location={map:"RescueBase",x:17,y:22,facing:"down"};
    for(const k of Object.keys(team))if(/^item[0-9]/.test(k))delete team[k];
    // Prepared supplies and defensive training. Let departure apply the level reset.
    Object.assign(team,{training:20,money:500,reviverSeeds:17,item82:2,bag:[],tms:[],berries:0});
  }
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:JSON.stringify(raw),
    onMissing:p=>{if(p!=="/favicon.ico")missing.push(p);}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y}=Overworld.position();
    return {map,x,y,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      story:t.story,cleared:t.cleared,seeds:t.reviverSeeds,stone:t.item54+(t.storage[54]||0),level:RescueFriends.level(t),money:t.money};
  });
  async function save(name){
    const p=await state();
    console.log(name,p.map,p.level,p.seeds,p.stone,p.story.slice(-2));
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {dungeon,destination,advance,idle}=controls(s,state,save,true);
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1000);
    if(!mode){
      await destination(26,"Wish");
      const p=await advance(p=>p.zone===26&&idle(p));
      assert.equal(p.level,1);
      assert.equal(p.money,0);
    }
    await dungeon(26,"Medicham",(await state()).depth-1);
    const t=await state();
    assert(t.story.includes("Wish Stone")&&!t.cleared.includes(26));
    assert.equal(t.level,100);
    assert.equal(t.stone,1);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
