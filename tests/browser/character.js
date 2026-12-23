"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.flags.starter="Charmander";
    p.realms.yen=12890;p.realms.dp=3642;
  },{map:"PalletTown_TimeMachine",x:3,y:17,facing:"up"},{onMissing:src=>{if(src!=="/favicon.ico")missing.push(src);}});
  const press=async(...keys)=>{for(const key of keys)await s.press(key,65);};
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:10000});
  const visit=(map,x,y,facing,area)=>s.eval(async loc=>{
    Game.player.realms.area=loc.area;
    await Overworld.teleport(loc);
  },{map,x,y,facing,area});
  const at=async map=>{
    await s.page.waitForFunction(m=>Overworld.position().map===m,map,{timeout:8000});await s.wait(1000);
  };
  try{
    await s.boot();
    await s.eval(async()=>{
      for(const race of Object.keys(REALM_RACES))for(const body of ["male","female"]){
        const p={look:"custom",race,body};
        for(const path of ["world/sprites/player_custom","sprites/trainers/back/player_character","sprites/trainers/front/player_character"]){
          const src="assets/"+path+".png";
          const url=await CharacterStyle.url(src,p);
          if(!url.startsWith("data:image/png"))throw Error(race+" "+body+" "+path);
        }
      }
    });
    await press("z");await s.page.waitForSelector("#textbox.more",{timeout:9000});await press("z");
    await menu("multichoice");await press("ArrowDown","z");
    await s.page.waitForSelector("[data-creator]",{timeout:7000});
    await press("ArrowRight","ArrowRight","ArrowRight","ArrowDown","ArrowRight");
    await s.shot("creator");await press("z","z");await s.wait(600);
    const p=await s.player();
    assert.equal(p.race,"zora");assert.equal(p.body,"female");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await visit("Kamurocho",27,92,"left","kamurocho");
    await s.shot("serena-door");await press("z");await at("Serena");await s.shot("serena-bar");
    await press("ArrowDown","z");await at("Kamurocho");
    async function venue(id){
      const {inside,outside}=await s.eval(id=>Object.values(KAMUROCHO.venues).find(v=>v.id===id),id);
      const face={left:"right",right:"left",up:"down",down:"up"}[outside.facing];
      await visit("Kamurocho",outside.x,outside.y,face,"kamurocho");
      await press("z");await at(inside.map);await s.shot("venue-"+id);
      await press("ArrowDown","z");await at(outside.map);
      assert.deepEqual(await s.eval(()=>Overworld.position()),outside);
    }
    await venue(9);
    await visit("Kamurocho",52,53,"left","kamurocho");
    assert(!(await s.player()).realms.debtCollected);
    await s.walk("left",1);
    await s.page.waitForSelector("#textbox.more",{timeout:8000});
    await s.shot("empty-lot");
    for(let i=0;i<480 && !(await s.eval(()=>Game.player.realms.debtCollected));i++){
      assert.notEqual(await s.eval(()=>GbaMenus.showing),"multichoice");
      await s.press("z",35);
    }
    await s.wait(1300);
    const joined=await s.player();
    assert(joined.realms.debtCollected);
    assert.equal(joined.realms.yen,12890);
    assert(await s.eval(()=>Overworld.follower.shown()));
    await s.shot("lot-joined");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert((await s.player()).realms.debtCollected);
    await s.walk("left",1);await s.walk("left",1);
    assert.equal((await s.player()).location.x,53);
    await s.shot("lot-follow");
    await s.press("ArrowRight",35);await press("z");
    await s.page.waitForSelector("#textbox.more",{timeout:6000});
    await s.shot("lot-talk");await press("z");await s.page.waitForSelector("#textbox.empty",{state:"attached",timeout:5000});await s.wait(500);
    await venue(21);
    await s.eval(()=>{
      const start=GbaMenus.startMenu;
      GbaMenus.startMenu=(canvas,opts)=>{
        window.menuItems=opts.items.map(i=>i.label);
        window.initialCursor=opts.cursor;
        return start(canvas,opts);
      };
    });
    for(const [area,label,value] of [["kamurocho","YEN","12890"],["duel","DP","3642"]]){
      if(area==="duel")await visit("DH_00",8,6,"up",area);
      await s.eval(()=>{
        window.labels=[];
        const fn=GbaMenus.Surface;
        GbaMenus.Surface=(...args)=>{
          const layer=fn(...args),draw=layer.text;
          layer.text=(str,...params)=>{window.labels.push(str);return draw(str,...params);};
          return layer;
        };
      });
      await press("m");await menu("start");await s.wait(500);
      await s.shot(area+"-menu");
      const moves=await s.eval(()=>(menuItems.indexOf("Trainer Card")-initialCursor+menuItems.length)%menuItems.length);
      for(let i=0;i<moves;i++){
        await press("ArrowDown");
      }
      await press("z");await s.page.waitForFunction(v=>labels.includes(v),value,{timeout:6000});
      assert(await s.eval(v=>labels.includes(v),label));
      await s.shot(area+"-card");await press("x");await s.wait(500);
      if(await s.eval(()=>GbaMenus.showing==="start"))await press("x");
    }
    await visit("RealmHub",8,6,"up","hub");
    await press("m");await menu("start");await s.wait(500);await s.shot("hub-party");
    // Scroll to Party independently of the optional Pokégear and regional entries.
    const partyMoves=await s.eval(()=>(menuItems.indexOf("Party")-initialCursor+menuItems.length)%menuItems.length);
    for(let i=0;i<partyMoves;i++)await press("ArrowDown");
    await press("z");await s.page.waitForSelector(".um-team",{timeout:8000});
    assert.match(await s.page.locator(".um-team").innerText(),/Zora/);
    assert.match(await s.page.locator(".um-team").innerText(),/Kiryu/);
    await press("x");
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Time Machine, Serena and local trainer cards passed");
  }catch(e){await s.shot("character-error");console.error(s.errors,await s.eval(()=>Overworld.position()));throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
