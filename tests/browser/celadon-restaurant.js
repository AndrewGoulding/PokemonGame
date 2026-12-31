"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.money=110000;
    p.flags.gameClear=true;
  },{map:"CeladonCity_Restaurant",x:12,y:6,facing:"down"});
  try{
    // Keep the wandering chef at his starting tile for this interaction.
    await s.eval(()=>WORLD_MAPS.CeladonCity_Restaurant.people[0].movement="face_up");
    await s.boot();
    const board=s.page.locator('canvas[aria-label="Celadon restaurant shift"]');
    for(let i=0;i<60&&!await board.count();i++)await s.press("z",75);
    assert(await board.count(),await s.text());
    assert.equal((await s.player()).money,10000);
    await s.wait(500);
    await s.shot("celadon-service");
    for(const key of ["z","ArrowUp","ArrowUp","z"])await s.press(key);
    const rect=await board.boundingBox();
    for(const y of [245,74])await s.page.mouse.click(rect.x+rect.width/6,rect.y+rect.height*(y+64)/384);
    await s.press("x");
    assert(await board.count());
    await s.press("x");
    await s.press("z");
    assert(await board.count());
    await s.press("x");
    await s.press("z");
    await s.wait(500);
    assert.equal((await s.player()).money,10900);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();
    await s.eval(()=>WORLD_MAPS.CeladonCity_Restaurant.people[0].movement="face_up");
    await s.boot();
    assert.equal((await s.player()).flags.celadonRestaurant.best,2);
    assert.equal((await s.player()).flags.celadonRestaurant.controlsSeen,true);
    // Even a first shift with no completed orders should count.
    await s.eval(()=>Game.player.flags.celadonRestaurant.best=0);
    for(let i=0;i<30&&!await board.count();i++){
      await s.press("z",75);
      assert.doesNotMatch(await s.text(),/Serve for 60|D-pad|Serve before/);
    }
    assert(await board.count(),await s.text());
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Chef purchase, keyboard and touch targets, tips and reload passed.");
  }catch(e){await s.shot("celadon-error");console.log(s.errors,await s.text());throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
