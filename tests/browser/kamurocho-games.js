"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const loc=(id,x,y)=>({map:"KamurochoVenue"+id,x,y,facing:"up"});
  const missing=[];
  const s=await T.start(p=>{p.realms.area="kamurocho";p.realms.yen=1900;},loc(9,11,7),{onMissing:url=>{if(url!=="/favicon.ico")missing.push(url);}});
  const phase=name=>s.page.waitForSelector('[data-phase="'+name+'"]',{timeout:name==="done"?35000:5000});
  try{
    await s.boot();
    for(const [id,x,y,game] of [[9,11,7,"ufo"],[8,7,7,"bowling"],[13,7,4,"karaoke"],[5,7,4,"disco"],[3,7,7,"batting"],[28,11,7,"ufo"]]){
      if(id!==9){await s.eval(pos=>Overworld.teleport(pos),loc(id,x,y));await s.wait(700);}
      const balance=(await s.player()).realms.yen;
      await s.press("z");await phase("lobby");
      assert.equal((await s.player()).realms.yen,balance);
      assert.equal(await s.eval(()=>document.querySelector("[data-activity]").dataset.activity),game);
      if(id===9)await s.shot("toys");
      if(id===13)await s.press("ArrowRight");
      await s.press("z");await phase("play");
      if(id===13)await s.wait(2700);
      if(id===9||id===8)await s.press("z");
      await s.shot(game);
      await s.press("m");await phase("paused");await s.press("m");await phase("play");
      if(id===3){
        // Finish the remaining pitches without swinging and save the result.
        await phase("done");
        await s.press("z");await phase("play");
      }
      const fee=await s.eval(game=>KamurochoGames.fees[game],game);
      assert.equal((await s.player()).realms.yen,balance-fee*(id===3?2:1));
      await s.press("x");await phase("confirm");
      await s.press("z");await phase("play");
      await s.press("x");await phase("confirm");
      await s.press("ArrowRight");await s.press("z");await s.wait(250);
      assert.equal(await s.eval(()=>document.querySelector("[data-activity]")===null),true);
      console.log(id,game);
    }
    assert.equal((await s.player()).realms.yen,0);
    await s.press("z");await phase("lobby");await s.press("z");await phase("lobby");await s.press("x");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).realms.arcade.best.batting,0);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){await s.shot("arcade-error");console.log(s.errors.slice(0,2));throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
