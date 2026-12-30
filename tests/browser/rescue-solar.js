"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.SOLAR_OUT||require("node:path").join(__dirname,"out","solar");
const file=stage=>out+"/"+stage+".json";
// Make a stocked copy of a postgame save for the three expeditions.
function prepare(source){
  T.loadHeadless();
  const raw=JSON.parse(source),t=raw.realms.rescue;
  for(const k of Object.keys(t))if(/^item[0-9]/.test(k))delete t[k];
  t.money=11000;t.reviverSeeds=12;t.item123=2;
  t.bag=Array.from({length:14},(_,i)=>[i<2?123:58,1]);
  const p=Player.load(raw).player,s=p.realms.rescue;
  assert(RescueFriends.makeLeader(s,"Squirtle"));
  return Player.serialize(p);
}
async function main(){
  const resume=process.argv[3],missing=[];
  const recover=resume==="recover";
  let source=fs.readFileSync(resume?file(recover?"solar10":resume):process.argv[2]||require("node:path").join(__dirname,"out/relic/buried.json"),"utf8");
  if(recover){
    // The normal browser save keeps Dive permanently. Exercise the missing-HM branch separately.
    const raw=JSON.parse(source),t=raw.realms.rescue;
    t.story=t.story.filter(key=>key!=="Dive");
    source=JSON.stringify(raw);
  }
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:resume?source:prepare(source),
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const seen=new Set();
  const state=async()=>{
    const p=await s.eval(()=>{
      const t=Game.player.realms.rescue,{map,x,y,facing}=Overworld.position();
      return {map,x,y,facing,set:RescueDirector.set,frame:RescueDirector.frame,text:document.getElementById("textbox").textContent,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
        story:t.story,cleared:t.cleared,keys:t.item123||0,link:t.item118||0,seeds:t.reviverSeeds,
        north:RescueStory.lock(t,29),valley:RescueStory.lock(t,28)};
    });
    const text=p.text.replace(/\s+/g," ");
    const capture=async key=>{
      if(!seen.has(key)){
        seen.add(key);console.log("scene",key,p.set,p.frame);
        await s.shot(key);
      }
    };
    if(p.set==="218/1"&&p.frame>=290&&p.frame<570)await capture("gem");
    if(p.set==="218/1"&&p.frame>=590&&p.frame<720)await capture("escape");
    if(p.set==="217/1"&&text.includes("Please"))await capture("fallen");
    if(p.set==="218/1"&&text.includes("wing"))await capture("wing");
    if(p.set==="101/83"&&text.includes("sound"))await capture("night");
    if(["1/47","1/48","1/49"].includes(p.set)&&text.length>10)await capture("square"+p.set.slice(2));
    if(p.zone===36&&text.includes("Picked up"))await capture("pickup"+p.depth);
    if(p.zone===29&&text.includes("TMs back"))await capture("challenge");
    return p;
  };
  async function save(name){
    const p=await state();
    console.log(name,p.map,p.x,p.y,p.keys,p.link,p.seeds,p.story.slice(-4),p.north,p.valley);
    if(name==="solar11")assert(p.keys===1&&p.link===1);
    if(name==="solar16")assert(!p.keys&&p.story.includes("Waterfall"));
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {dungeon,enter,walk,advance,idle}=controls(s,state,save);
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    // Stop after a checkpoint when verifying individual scenes from prior saves.
    const stop=(...keys)=>{
      for(const key of keys)assert(seen.has(key),key);
      assert.deepEqual(missing,[]);
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    };
    if(process.env.SOLAR_PICKUP){
      const d=Number(process.env.SOLAR_PICKUP);
      await dungeon(36,"solar",d-1,d+1);
      return stop("pickup"+d);
    }
    if(recover){
      const before=await state();
      assert(!before.story.includes("Dive"));
      await dungeon(36,"recover",9,11);
      const after=await state();
      assert(after.story.includes("Dive")&&after.link===before.link&&after.keys===before.keys-1);
      assert.deepEqual(missing,[]);
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
      return;
    }
    if(!resume){
      await walk("Down","y",22);
      await save("ready");
      await enter(36,"solar");
    }else if(resume.startsWith("solar")&&resume!=="solar")await dungeon(36,"solar",+resume.slice(5)-1);
    if(!resume||resume.startsWith("solar")){
      const p=await state();
      assert(p.cleared.includes(36)&&p.story.includes("Surf")&&p.story.includes("Waterfall"));
      assert(p.link&&p.story.includes("Dive"));
      assert.match(p.north,/Southern Island/);
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",48);
      await walk("Up","y",18);
      await s.press("z");
      await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
      await s.wait(350);
      const index=await s.eval(()=>{
        const t=Game.player.realms.rescue;
        return RescueFriends.areas.filter(a=>RescueStory.shop[a.name]&&(a.method==="S"||t.cleared.includes(17))&&
          !RescueFriends.owned(t,a)).map(a=>a.name).sort().indexOf("Southern Island");
      });
      assert(index>=0);
      for(let i=0;i<index;i++)await s.press("ArrowDown",80);
      await s.shot("wiggly");
      await advance(p=>idle(p)&&p.story.includes("Southern Island"),150);
      await save("island");
    }
    if((await state()).map==="MysteryDungeon"){
      await walk("Down","y",20);
      await walk("Left","x",33);
      await walk("Up","y",16);
      await walk("Right","x",35);
      await s.press("ArrowUp",80);
      while(!(await state()).story.includes("Kecleon robbery")){
        const key=await s.eval(()=>RescueStory.at(Game.player.realms.rescue,"visitor")[0]?.key);
        assert(key);
        console.log("visitor",key);
        await s.press("z");
        await s.wait(500);
        await s.shot(key);
        await advance(p=>idle(p)&&p.story.includes(key),900);
      }
      await walk("Down","y",20);
      await walk("Left","x",8);
      await walk("Left","x",7,"RescueBase");
      await walk("Left","x",17);
      await save("robbery");
      if(process.env.SOLAR_STOP==="robbery"){
        if(resume==="solar20")assert(seen.has("pickup20"));
        return stop("night","square47");
      }
    }
    if(!(await state()).cleared.includes(29)){
      assert.equal((await state()).north,"");
      if(resume?.startsWith("north"))await dungeon(29,"north",+resume.slice(5)-1);
      else await enter(29,"north");
    }
    const north=await state();
    assert(north.cleared.includes(29)&&!north.valley);
    if(process.env.SOLAR_STOP==="north")return stop("challenge","fallen","square48");
    if(!north.cleared.includes(28)){
      assert(!north.story.includes("Latios")&&!north.story.includes("Latias"));
      if(resume?.startsWith("valley"))await dungeon(28,"valley",+resume.slice(6)-1);
      else await enter(28,"valley");
      assert.deepEqual(await s.eval(()=>{
        const team=Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue;
        return ["Latios","Latias"].map(n=>RescueStory.displayName(team,n));
      }),["AB","Latias"]);
    }
    if(["valley24","valley25"].includes(resume))stop("wing","gem","square49");
    assert.deepEqual(await s.eval(()=>{
      const t=Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue;
      return ["Latias","Latios"].map(n=>RescueFriends.members(t).includes(n)&&RescueFriends.level(t,n));
    }),[25,25]);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{console.log(await state());await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
