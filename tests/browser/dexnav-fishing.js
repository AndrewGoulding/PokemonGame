"use strict";
const T = require("./lib"), assert = require("node:assert/strict");
(async () => {
  const s = await T.start(p => {
    p.flags.fishingXp = Fishing.LEVELS[9];
    Player.markSeen(p,"Slowpoke");
  }, {map:"PalletTown",x:8,y:16,facing:"down"}, {out:"/tmp/dexnav"});
  try {
    await s.boot();
    assert(await s.eval(()=>Overworld.ahead().fishable));
    assert.deepEqual(await s.eval(()=>{
      const p=Game.player, xp=p.flags.fishingXp, rod=p.bag["fishing-rod"];
      const check=()=>DexNavScreen.search(p,DexNav.fishing(p).find(e=>e.species==="Slowpoke"));
      p.flags.fishingXp=0;
      const level=check();
      p.flags.fishingXp=xp;
      delete p.bag["fishing-rod"];
      const missing=check();
      p.bag["fishing-rod"]=rod;
      return [level,missing,check()];
    }),["Needs fishing level 10.","You need a Fishing Rod.",null]);
    await s.press("m"); await s.wait(400);
    await s.press("ArrowDown"); await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="dexnav");
    await s.shot("fishing");
    // Slowpoke is the final fishing entry, on the second page.
    const index = await s.eval(()=>DexNav.fishing(Game.player).findIndex(e=>e.species==="Slowpoke"));
    assert(index>=5);
    for (let i=0;i<index;i++) await s.press("ArrowRight");
    await s.press("r");
    assert.deepEqual(await s.eval(()=>Game.player.flags.dexNavRegistered),{species:"Slowpoke",group:3});
    await s.shot("registered-fish");
    await s.eval(()=>{
      window.casts=[];
      const draw=DexNavScreen.draw;
      DexNavScreen.draw=(g,p,x,y,cast)=>{
        if(cast)window.bubbleTile=cast;
        draw(g,p,x,y,cast);
      };
      Screen.read=async()=>{};
      FishingGameScreen.run=async (scene,g,info)=>{
        casts.push(info.species);
        g.over=casts.length===1 ? "escaped" : "landed";
        return g;
      };
    });
    await s.press("z");
    await s.page.waitForFunction(()=>casts.length===1 && Overworld.idle());
    assert.deepEqual(await s.eval(()=>window.bubbleTile),{x:8,y:17});
    assert.equal(await s.eval(()=>DexNav.level(Game.player,"Slowpoke")),0);
    assert(!await s.eval(()=>DexNav.active(Game.player)));
    await s.wait(500);
    await s.press("r");
    await s.page.waitForFunction(()=>BattleScreen._test.battle?.wild);
    assert.deepEqual(await s.eval(()=>casts),["Slowpoke","Slowpoke"]);
    assert.equal(await s.eval(()=>BattleScreen._test.battle.sides.p2.pokemon[0].species),"Slowpoke");
    assert.equal(await s.eval(()=>DexNav.level(Game.player,"Slowpoke")),1);
    assert(await s.eval(()=>Game.player.flags.fishingXp>Fishing.LEVELS[9]));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("DexNav menu cast, escape, registered cast and battle passed");
  } catch (err) {
    await s.shot("fish-failure");
    console.error(s.errors,await s.eval(()=>({casts:window.casts,menu:GbaMenus.showing,at:Overworld.position()})));
    throw err;
  } finally { await s.close(); }
})();
