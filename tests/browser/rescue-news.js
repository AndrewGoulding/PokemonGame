"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  let step;
  const missing=[];
  // Start a step from the final staircase with eleven archived issues.
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue;
    Object.assign(t,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2,3],story:["awake","friends","Team Meanies"]});
    t.records.news=Array.from({length:11},(_,i)=>i);
    const m=RescueMissions.init(t);
    m.mail=[{zone:1,depth:2,type:0,client:16,target:16,item:55,prize:58,seed:123,reward:5}];
    Rescue.begin(t,0,351);Rescue.advance(t);
    const loc=Rescue.advance(t),f=Rescue.floor;
    const [delta,dir]=[[1,"Left"],[-1,"Right"],[56,"Up"],[-56,"Down"]].find(([d])=>
      f.tiles[f.goal+d]===1&&!f.objects[f.goal+d]);
    const k=f.goal+delta;
    p.location={...loc,x:k%56,y:Math.floor(k/56)};
    step="Arrow"+dir;
  },null,{storage:{"pokemon-sound":"off"},out:"/tmp/paper/news",onMissing:path=>missing.push(path)});
  const press=async(...keys)=>{for(const key of keys)await s.press(key);};
  const mode=kind=>s.page.waitForSelector('.rescue-opening[data-mode="'+kind+'"]',{timeout:8000});
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  const records=()=>s.eval(()=>Game.player.realms.rescue.records);
  try{
    await s.page.emulateMedia({reducedMotion:"no-preference"});
    await s.boot();await s.wait(1000);await s.shot("stairs");
    await s.press(step,165);
    let seen=false;
    for(let i=0;i<180;i++){
      if(await s.eval(()=>document.querySelector(".rescue-opening")?.dataset.mode==="delivery")){
        await s.page.waitForSelector('.rescue-opening[aria-label="Clunk!"]',{timeout:9000});
        await s.shot("delivery");seen=true;
        await s.page.waitForSelector(".rescue-opening",{state:"detached"});
        continue;
      }
      if(await s.eval(()=>Overworld.position().map===Rescue.base&&Overworld.idle()))break;
      await s.press("z",130);
    }
    assert(seen,"Pelipper delivery");
    assert.deepEqual((await records()).inbox,[11,12]);
    await s.shot("delivered");
    await s.eval(()=>Overworld.teleport({map:"RescueBase",x:15,y:17,facing:"up"}));
    await press("z");await mode("choice");assert.match(await label(),/3\/4/);await s.shot("mailbox");
    await press("z");await mode("missions");await s.shot("letters");
    assert.match(await label(),/#12.*\n.*#13/);
    await press("ArrowDown","z");await s.shot("actions");
    await press("z");await mode("newspaper");await s.shot("page1");
    assert.match(await label(),/Bulbasaur/);
    await press("z");await s.shot("page2");assert.match(await label(),/Treecko/);
    await press("z");await mode("missions");
    assert.deepEqual((await records()).inbox,[11,12]);
    assert.deepEqual((await records()).read,[11]);
    await press("z","ArrowUp","z");await mode("missions");
    assert.deepEqual((await records()).inbox,[12]);
    await press("x","x");await s.page.waitForFunction(()=>Overworld.idle());
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:90000});await s.boot();
    assert.deepEqual((await records()).inbox,[12]);
    assert.deepEqual((await records()).read,[11]);
    await press("z","ArrowUp","z");await mode("news-list");await s.shot("archive");
    await press("ArrowRight","ArrowDown","ArrowDown","ArrowDown","z");
    await mode("newspaper");assert.match(await label(),/Bulbasaur/);
    await press("x","x","x");await s.page.waitForFunction(()=>Overworld.idle());
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Stairs, overnight news, mixed mail, Read, Store, save/reload and archive passed.");
  }catch(e){console.error(await label(),await s.eval(()=>Overworld.position()),s.errors);throw e;}
  finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
