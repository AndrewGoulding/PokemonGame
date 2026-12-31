"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Mudkip",partner:"Charmander"});
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{storage:{"pokemon-sound":"off"}});
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    const missing=[];
    await s.page.route("**/assets/audio/rescue/**",route=>{
      missing.push(route.request().url());
      return route.fulfill({status:404,body:""});
    });
    await s.boot();
    await s.eval(()=>GameAudio.setEnabled(true));
    for(const id of [17,128]){
      const file=await s.eval(id=>{
        GameAudio.music("rescue_"+id);
        return RescueSoundtrack.songs[id].file;
      },id);
      for(let i=0;i<40&&!missing.some(url=>url.endsWith(file));i++)await s.wait(100);
      assert(missing.some(url=>url.endsWith(file)),file);
      await s.page.waitForFunction(()=>!GameAudio.now());
    }
    await s.eval(()=>GameAudio.setEnabled(false));
    assert(!await s.eval(()=>GameAudio.enabled()));
    const result=await s.eval(async()=>{
      const team=Game.player.realms.rescue,lines=[];
      const pages=RescueStory.scene(team,0,true).slice(0,3);
      await RescueDirector.play(team,pages,text=>lines.push([text,RescueDirector.portrait?.name]));
      const token="W".repeat(64);
      const rows=RescueOpening.wrap(token,208);
      return {lines,active:RescueDirector.active,wrapped:rows.join("")===token&&rows.every(row=>RescueOpening.width(row)<=208)};
    });
    assert.deepEqual(result.lines.map(pair=>pair[1]),["Caterpie","Caterpie","Charmander"]);
    assert(result.wrapped&&!result.active);
    await s.eval(()=>{window.readPageTest=RescueOpening.say(["First","Second"]);});
    const button=s.page.locator('[data-btn="a"]');
    await button.click({delay:100});
    await s.page.waitForSelector('.rescue-opening[aria-label="Second"]');
    await s.page.locator('[data-btn="b"]').click({delay:100});
    await s.eval(()=>window.readPageTest);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Absent audio pack, mute, reduced-motion dialogue and long words passed.");
  }finally{await s.close();}
})();
