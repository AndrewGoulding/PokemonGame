"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"]});
  },{map:"RescueBase",x:17,y:15,facing:"down"},{out:"/tmp/rescue-rewards",storage:{"pokemon-sound":"off"},
    onMissing:path=>missing.push(path)});
  async function trip(mode,expected){
    // Place a mission client one step from the stairs or prepare the last
    // turn before fainting. Resolve the interaction and return with keys.
    const key=await s.eval(async mode=>{
      const t=Game.player.realms.rescue;
      const m=RescueMissions.init(t);
      if(mode==="pair"){
        m.points=45;t.teamName="Orbit";
        t.berries=RescueBag.size;t.storage[58]=RescueBag.maxStorage;
      }
      if(mode==="solo"){
        t.cleared.push(17);t.story.push("base","Team formation","Luminous Cave");
      }
      m.list=mode==="loss"?[]:[{zone:1,depth:2,type:mode==="solo"?0:1,client:mode==="solo"?10:16,target:mode==="solo"?10:290,
        item:55,prize:58,seed:123,reward:mode==="pair"?1:9,area:mode==="solo"?"Dragon Cave":undefined,active:true}];
      let loc=Rescue.begin(t,1,351),key=".";
      if(mode==="loss")Object.assign(t.run,{belly:1,hunger:9.5,hp:1});
      else{
        loc=Rescue.advance(t);
        const f=Rescue.floor;
        const [delta,dir]=[[1,"Right"],[-1,"Left"],[56,"Down"],[-56,"Up"]].find(([d])=>
          f.tiles[f.start+d]===1&&!f.objects[f.start+d]&&!Rescue.arrival.some(a=>a.k===f.start+d));
        f.client=t.run.clientTile=f.start+delta;
        key="Arrow"+dir;
      }
      await Overworld.teleport(loc);
      return key;
    },mode);
    await s.wait(400);await s.press(key,100);
    const seen=new Set(),pages=new Set();
    let saved=false;
    for(let i=0;i<280;i++){
      const p=await s.eval(()=>({map:Overworld.position().map,idle:Overworld.idle(),set:RescueDirector.set,
        text:document.getElementById("textbox").textContent,run:!!Game.player.realms.rescue.run}));
      if(await s.eval(()=>!!document.querySelector('.rescue-opening[data-mode="delivery"]'))){await s.wait(200);continue;}
      if(await s.eval(()=>!!document.querySelector(".rescue-opening"))){
        const prompt=async text=>s.page.waitForFunction(q=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes(q),text,{timeout:10000});
        const key=async k=>{await s.wait(200);await s.press(k);};
        assert.equal(p.set,"4/11");
        assert(![...pages].some(line=>/also received|rescue points/.test(line)));
        await prompt("Your Toolbox is full");await s.shot("overflow");
        await key("ArrowDown");await key("z");await prompt("throw away");
        await key("x");await prompt("Your Toolbox is full");await key("z");
        await prompt("Make room");await key("ArrowDown");await s.shot("select");
        await key("z");await prompt("Oran Berry");await s.shot("actions");
        await key("ArrowDown");await key("ArrowDown");await key("z");
        await s.page.waitForSelector('.rescue-opening[data-mode="dialogue"]');await s.shot("info");
        await key("z");await prompt("Oran Berry");await key("z");
        await prompt("storage to get");await s.shot("stored");await key("z");
        await s.page.waitForSelector(".rescue-opening",{state:"detached"});
        continue;
      }
      if(p.set==="104/3"&&!seen.has(p.set)){
        seen.add(p.set);await s.wait(750);await s.shot(mode+"-waking");
      }
      if(p.text.trim()){
        await s.eval(()=>Screen.printed());
        const line=await s.eval(()=>document.getElementById("textbox").textContent);
        if(!pages.has(line)){
          console.log(mode,p.set,line);
          if(p.set==="4/11"){
            await s.wait(150);
            assert.equal(await s.eval(()=>document.getElementById("textbox").style.opacity),"0",line);
            await s.shot(mode+"-reward-"+pages.size);
          }
        }
        pages.add(line);
        if(mode==="pair"&&!saved&&line.includes("save your")){
          await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
          await s.wait(260);await s.press("ArrowUp");await s.shot("save");saved=true;
        }
        if(p.set&&!seen.has(p.set)){
          seen.add(p.set);await s.shot(mode+"-"+p.set.replace("/","-"));
        }
      }
      if(!p.run&&p.idle&&p.map==="RescueBase"){
        assert.deepEqual([...seen],expected);
        const text=[...pages].join(" ").replace(/\s+/g," ");
        assert.match(text,/next morning/i);
        if(mode==="pair"){
          assert.match(text,/Here's your reward! 100 Poké!/);
          assert.match(text,/team also received the item Reviver Seed/);
          assert.match(text,/Orbit went up in rank from the Normal Rank to the Bronze Rank/);
          assert.match(text,/saved the game/);
        }
        if(mode==="solo")assert.match(text,/RED gained access to the Friend Area Dragon Cave/);
        if(mode!=="loss")assert.match(text,/Thank you for rescuing/);
        return;
      }
      await s.press("z",85);
    }
    throw Error("Did not return from "+mode);
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});await s.boot();
    await trip("pair",["4/11","101/6","104/3","101/7"]);
    await s.page.reload({timeout:120000});await s.boot();
    const resumed=new Set();
    for(let i=0;i<100;i++){
      const state=await s.eval(()=>({idle:Overworld.idle(),set:RescueDirector.set}));
      if(state.set)resumed.add(state.set);
      if(state.idle)break;
      await s.press("z",120);
    }
    assert(resumed.has("101/7")&&!resumed.has("4/11")&&!resumed.has("101/6"));
    assert(await s.eval(()=>Overworld.idle()&&Game.player.realms.rescue.rescues===1&&
      Game.player.realms.rescue.missions.points===50&&!Game.player.realms.rescue.ordinaryPending&&!Game.player.realms.rescue.missions.list.length));
    // Only one carried berry moved. Remove the Reviver Seed so the failure test can faint.
    assert(await s.eval(()=>{
      const t=Game.player.realms.rescue;
      return t.storage[55]===1&&t.berries===19&&t.storage[58]===999&&t.reviverSeeds===1&&RescueItems.consume(t,58);
    }));
    await trip("loss",["104/3","101/5"]);
    await trip("solo",["4/11","101/6-solo","104/3"]);
    assert.equal((await s.player()).realms.rescue.rescues,2);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    console.log("Ordinary paired and solo rescues and failed expedition passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
