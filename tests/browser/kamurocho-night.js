"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Object.assign(p.realms,{area:"kamurocho",debtCollected:true,metNishiki:true,pinkStreetFight:true,yen:572});
  },{map:"Kamurocho",x:59,y:66,facing:"up"});
  try{
    await s.boot();
    // Keep the real door events, actor movements and map transitions. Collect
    // the dialogue instead of needing a key press for each wrapped page.
    await s.eval(()=>{
      window.pages=[];
      Screen.read=async line=>pages.push(line);
      GbaMenus.blackScreen=async(canvas,line)=>pages.push(line);
    });
    const waitFor=fn=>s.page.waitForFunction(fn,null,{timeout:60000});
    await s.press("z");
    await waitFor(()=>document.querySelector('[data-activity="karaoke"][data-phase="lobby"]'));
    await s.eval(()=>{
      const decode=KaraokeLibrary.decode;
      KaraokeLibrary.decode=song=>{window.storySong=song.id;return decode(song);};
    });
    await s.press("z");
    await waitFor(()=>document.querySelector('[data-phase="play"]'));
    assert.equal(await s.eval(()=>window.storySong),"judgement-kiryu");
    await s.press("m");
    await waitFor(()=>document.querySelector('[data-phase="paused"]'));
    await s.press("m");await s.press("x");
    await waitFor(()=>document.querySelector('[data-phase="confirm"]'));
    await s.press("ArrowRight");await s.press("z");
    await waitFor(()=>Game.player.realms.heroineKaraoke);
    assert.match(await s.eval(()=>pages.join(" ")),/Madoka the Hostess.*Kazama-san.*karaoke so seriously.*Passerby.*concert/s);
    assert.equal((await s.player()).location.map,"Kamurocho");
    await s.wait(500);
    await s.eval(async()=>Overworld.teleport({...KAMUROCHO.venues.KamurochoVenue34.outside,facing:"up"}));
    await s.wait(500);
    await s.press("z");
    await waitFor(()=>pages.includes("Find A Payphone"));
    assert.match(await s.eval(()=>pages.join(" ")),/6:50 AM.*Taichi Kurihara.*Please… No more.*pager.*Kuze.*Dojima Family HQ/s);
    assert.deepEqual(await s.eval(()=>UltimaxParty.companions(Game.player.realms)),["kiryu"]);
    assert.equal((await s.player()).realms.yen,572);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal(await s.eval(()=>KamurochoStory.nightObjective(Game.player.realms).title),"Find A Payphone");
    assert.deepEqual(await s.eval(()=>Overworld.position()),await s.eval(()=>KAMUROCHO.venues.KamurochoVenue34.outside));
    await s.press("ArrowUp",45);await s.press("z");
    await waitFor(()=>Game.player.location.map==="KamurochoVenue34");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Heroine, Tengokuken, payphone objective, save and return visit passed.");
  }catch(e){
    console.error(s.errors,await s.eval(()=>[Overworld.position(),window.pages?.slice(-2)]));
    throw e;
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
