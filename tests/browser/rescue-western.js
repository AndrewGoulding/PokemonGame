"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
const out=process.env.WESTERN_OUT||require("node:path").join(__dirname,"out","western");
const file=name=>out+"/"+name+".json";
function prepare(source){
  // Start at the Rainbow Wing route's summit checkpoint on a return trip.
  const raw=JSON.parse(source),t=raw.realms.rescue;
  assert.equal(t.run.zone,60);
  assert.equal(t.run.depth,40);
  t.cleared.push(60);
  t.story.push("Rainbow Peak","Cryptic Cave","Farewell");
  for(const k of Object.keys(t))if(/^item[0-9]/.test(k))delete t[k];
  t.tms=[];t.reviverSeeds=14;t.berries=0;t.item84=6;
  t.bag=Array.from({length:20},(_,i)=>[i<14?58:84,1]);
  return JSON.stringify(raw);
}
// For a shorter repeatable run, enter B98F from the report or first-clear save.
// Keep the real clear and recruitment flags. Cross the B99F stairs in-game.
function checkpoint(source,mode){
  const rematch=mode==="Mewtwo",empty=mode==="recruited";
  T.loadHeadless();
  const player=Player.load(JSON.parse(source)).player,t=player.realms.rescue;
  assert.equal(RescueStory.lock(t,23),"");
  assert.equal(t.cleared.includes(23),rematch||empty);
  assert.equal(t.story.includes("Mewtwo"),empty);
  if(rematch)RescueStory.give(t,"Sky Blue Plains");
  if(mode==="treasure"){
    RescueItems.consume(t,58);
    RescueItems.consume(t,58);
    RescueItems.receive(t,123);
  }
  Rescue.begin(t,23,1);
  t.run.depth=mode==="treasure"?58:97;
  player.location=Rescue.advance(t);
  return Player.serialize(player);
}
async function main(){
  const resume=process.argv[3],missing=[];
  const source=fs.readFileSync(resume?file(resume==="treasure"?"report":resume):process.argv[2]||require("node:path").join(__dirname,"out/wing/Ho-Oh40.json"),"utf8");
  const rematch=resume==="Mewtwo",empty=resume==="recruited",late=["report","treasure"].includes(resume)||rematch||empty;
  const saveData=late?checkpoint(source,resume):resume?source:prepare(source);
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:saveData,
    onMissing:path=>{if(path!=="/favicon.ico")missing.push(path);}
  });
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map,x,y}=Overworld.position();
    return {map,x,y,menu:GbaMenus.showing,idle:Overworld.idle(),zone:t.run?.zone,depth:t.run?.depth,
      story:t.story,cleared:t.cleared,seeds:t.reviverSeeds,objective:RescueStory.objective(t)};
  });
  async function save(name){
    if(name==="Mewtwo"&&rematch)name="recruited";
    const p=await state();
    console.log(name,p.map,p.x,p.y,p.seeds,p.story.slice(-3),p.objective);
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {dungeon,enter,walk,advance,idle}=controls(s,state,save,true);
  try{
    const seen=new Set(),press=s.press;
    if(process.env.WESTERN_SCENES){
      s.press=async(...args)=>{
        const [menu,text]=await s.eval(()=>[GbaMenus.showing,document.getElementById("textbox").textContent]);
        async function capture(key){
          if(seen.has(key))return;
          seen.add(key);await s.shot(key);console.log(key,text);
        }
        if(resume==="Ho-Oh"&&menu==="multichoice"&&!seen.has("debate")){
          await s.wait(300);await capture("debate");
          for(let i=0;i<Number(process.env.WESTERN_ANSWER||0);i++)await press("ArrowDown",150);
        }
        if(text.startsWith("???:"))await capture("voice");
        if(text.startsWith("Mewtwo:"))await capture("reveal");
        if(text.startsWith("Blastoise:"))await capture("return");
        if(text.includes("no one here"))await capture("empty");
        return press(...args);
      };
    }else await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1200);
    if(resume==="treasure"){
      await dungeon(23,"treasure",58,60);
      const t=(await s.player()).realms.rescue;
      assert.equal(t.item123||0,0);
      assert.equal(t.item47,1);
      assert.deepEqual(missing,[]);
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
      return;
    }
    if(resume==="pond"){
      // Clear Tiny Woods between meetings so the regular day change runs.
      const route=controls(s,state,save);
      for(const key of ["Pond plan","Ekans","Save Medicham"]){
        await walk("Right","x",14);
        await walk("Down","y",33,"MysteryDungeon");
        await walk("Right","x",33);
        await walk("Down","y",20);
        await walk("Left","x",8);
        await walk("Left","x",7,"RescueBase");
        await walk("Left","x",17);
        await route.enter(0,"day-"+key);
        await walk("Down","y",22);
        await walk("Right","x",26,"MysteryDungeon");
        await walk("Right","x",33);
        if(key==="Save Medicham"){
          assert.match((await state()).objective,/bulletin board/);
          await walk("Right","x",52,"PelipperPostOffice");
          await walk("Right","x",18);
          await walk("Up","y",19);
          const index=await s.eval(()=>RescueStory.at(Game.player.realms.rescue,"bulletin").findIndex(e=>e.key==="Save Medicham"));
          assert(index>=0);
          await s.press("z");
          await s.page.waitForSelector('.rescue-opening[data-mode="choice"]');
          await s.press("z");
          await s.page.waitForSelector('.rescue-opening[data-mode="missions"]');
          await s.wait(300);
          for(let i=0;i<index;i++)await s.press("ArrowDown");
        }else{
          assert.match((await state()).objective,/west bank/);
          await walk("Up","y",8,"WhiscashPond");
          await walk("Up","y",20);
          await walk("Left","x",9);
          await s.press("ArrowUp",80);
        }
        await s.press("z");
        await advance(p=>idle(p)&&p.story.includes(key),450);
        await save(key);
      }
      assert.match((await state()).objective,/Wish Cave B20F/);
      assert.equal(await s.eval(()=>RescueStory.lock(Game.player.realms.rescue,26)),"");
      assert.deepEqual(missing,[]);
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
      return;
    }
    if(!resume||resume==="Ho-Oh"){
      if(!resume)await dungeon(60,"Ho-Oh",39);
      assert((await state()).story.includes("Ho-Oh"));
      assert.match((await state()).objective,/Charizard/);
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",33);
      await walk("Up","y",16);
      await walk("Right","x",35);
      await s.press("ArrowUp",80);
      while(!(await state()).story.includes("Western expedition")){
        const key=await s.eval(()=>RescueStory.at(Game.player.realms.rescue,"visitor")[0]?.key);
        assert(key);
        await s.press("z");await s.wait(500);await s.shot(key);
        await advance(p=>idle(p)&&p.story.includes(key),900);
      }
      await walk("Down","y",20);
      await walk("Left","x",8);
      await walk("Left","x",7,"RescueBase");
      await walk("Left","x",17);
      await save("report");
      if(resume==="Ho-Oh"){
        if(process.env.WESTERN_SCENES)assert(seen.has("debate")&&seen.has("return"));
        assert.equal(await s.eval(()=>RescueStory.lock(Game.player.realms.rescue,23)),"");
        assert.deepEqual(missing,[]);
        assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
        return;
      }
    }
    if(late)await dungeon(23,empty?"empty":"Mewtwo",97);
    else if(resume?.startsWith("Mewtwo"))await dungeon(23,"Mewtwo",Number(resume.slice(6))-1);
    else await enter(23,"Mewtwo");
    const t=await s.eval(()=>Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue);
    if(process.env.WESTERN_SCENES)assert(empty?seen.has("empty"):seen.has("voice")&&seen.has("reveal"));
    assert(t.cleared.includes(23));
    assert.equal(t.story.includes("Mewtwo"),rematch||empty);
    if(empty){
      assert.equal(t.levels.Mewtwo,40);
      assert.equal(t.story.filter(k=>k==="Mewtwo").length,1);
    }else if(rematch){
      assert.equal(t.levels.Mewtwo,40);
      assert.match((await state()).objective,/Whiscash Pond/);
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",33);
      await walk("Up","y",8,"WhiscashPond");
      await walk("Up","y",20);
      await walk("Left","x",9);
      await s.press("ArrowUp",80);
      await s.press("z");
      await advance(p=>idle(p)&&p.story.includes("Pond"),450);
      assert.match((await state()).objective,/tomorrow/);
      await save("pond");
    }else assert.match((await state()).objective,/recruit Mewtwo/);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
