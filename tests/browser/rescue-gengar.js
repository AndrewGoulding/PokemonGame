"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.GENGAR_OUT||require("node:path").join(__dirname,"out","gengar");
const file=name=>out+"/"+name+".json";
async function main(){
  const resume=process.argv[3],missing=[];
  const raw=JSON.parse(fs.readFileSync(resume?file(resume):process.argv[2]||require("node:path").join(__dirname,"out/wish/recruit.json")));
  if(!resume)Object.assign(raw.realms.rescue,{reviverSeeds:14,item82:4});
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:JSON.stringify(raw),
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y}=Overworld.position();
    return {map,x,y,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      story:t.story,cleared:t.cleared,seeds:t.reviverSeeds,objective:RescueStory.objective(t)};
  });
  async function save(name){
    const p=await state();
    console.log(name,p.map,p.x,p.y,p.seeds,p.story.slice(-2),p.objective);
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  if(process.env.GENGAR_SCENES){
    const press=s.press,seen=new Set();
    s.press=async(...args)=>{
      const [set,text,menu]=await s.eval(()=>[RescueDirector.set,(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent),GbaMenus.showing]);
      if(set&&text){
        const key=set.replace("/","-")+"-"+(menu==="multichoice"?"choice":
          text.match(/Ninetales:|Gardevoir:|Mobile Scarf|Gengar:|Judge:|newest member/i)?.[0].replace(/:$/,"")||"first");
        if(!seen.has(key)){
          seen.add(key);console.log(key,text);await s.shot(key);
        }
      }
      return press(...args);
    };
  }
  const {advance,idle,walk,dungeon,destination}=controls(s,state,save);
  const has=async key=>(await state()).story.includes(key);
  async function square(){
    await walk("Down","y",22);
    await walk("Right","x",26,"MysteryDungeon");
    await walk("Right","x",33);
  }
  async function home(){
    await walk("Down","y",20);
    if((await state()).map==="PelipperPostOffice")await walk("Left","x",7,"MysteryDungeon");
    await walk("Left","x",7,"RescueBase");
    await walk("Left","x",17);
  }
  async function visit(key){
    await square();
    await walk("Up","y",16);
    await walk("Right","x",35);
    await s.press("ArrowUp",80);
    let declined=false;
    while(!await has(key)){
      const next=await s.eval(()=>RescueStory.at(Game.player.realms.rescue,"visitor")[0]?.key);
      console.log("Visitor",next);assert(next);
      await s.press("z");await s.wait(500);await s.shot(next);
      if(next==="Gardevoir"&&!declined){
        await advance(p=>p.menu==="yesno",200);
        await s.wait(300);await s.shot("invitation");
        await s.press("ArrowDown");await s.press("z");
        await advance(idle,200);
        assert(!await has("Gardevoir"));
        declined=true;
      }else await advance(p=>idle(p)&&p.story.includes(next),650);
    }
    await home();await save(key);
  }
  async function trip(zone,label){
    const p=await state();
    if(p.zone==null){
      await destination(zone,label);
      await advance(p=>p.zone===zone&&idle(p),300);
    }
    if(zone)assert.equal(await s.eval(()=>Game.player.realms.rescue.run.escort),"Gengar #9999");
    await dungeon(zone,label,p.zone?p.depth-1+(p.zone===14?15:0):0);
  }
  try{
    if(!process.env.GENGAR_SCENES)await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1000);
    if(!await has("Gengar missing")){
      await square();
      await walk("Right","x",52,"PelipperPostOffice");
      await walk("Right","x",18);await walk("Up","y",19);
      const i=await s.eval(()=>RescueStory.at(Game.player.realms.rescue,"bulletin").findIndex(e=>e.key==="Gengar missing"));
      assert(i>=0);
      await s.press("z");await s.page.waitForSelector('.rescue-opening[data-mode="choice"]');
      await s.press("z");
      await s.page.waitForSelector('.rescue-opening[data-mode="missions"]');await s.wait(300);
      for(let j=0;j<i;j++)await s.press("ArrowDown");
      await advance(p=>idle(p)&&p.story.includes("Gengar missing"),400);
      await home();await save("notice");
    }
    if(!await has("Gengar day"))await trip(0,"day1");
    if(!await has("Freeze rumor"))await visit("Freeze rumor");
    if(!await has("Freeze day"))await trip(0,"day2");
    if(!await has("Escort"))await visit("Escort");
    if(process.env.GENGAR_STOP==="Escort")return;
    if(!await has("9-Tail Crest"))await trip(13,"summit");
    assert(await has("9-Tail Crest"));
    if(!await has("Murky escort"))await visit("Murky escort");
    if(process.env.GENGAR_STOP==="Murky escort")return;
    if(!(await state()).cleared.includes(40)){
      const scarves=()=>s.eval(()=>{
        const t=Game.player.realms.rescue;
        return (t.item9||0)+(t.storage[9]||0);
      });
      const before=await scarves();
      await trip(40,"curse");
      assert.equal(await scarves(),before+1);
      assert(!await has("Gardevoir"));
      assert.match((await state()).objective,/Gardevoir/);
    }
    if(!await has("Gardevoir"))await visit("Gardevoir");
    assert.equal(await s.eval(()=>RescueFriends.members(Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue).filter(n=>n==="Gardevoir").length),1);
    assert.equal(await s.eval(()=>RescueFriends.level(Game.player.realms.rescue,"Gardevoir")),5);
  }finally{
    await s.shot("last");await s.close();
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
