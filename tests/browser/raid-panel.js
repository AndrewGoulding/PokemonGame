"use strict";
const assert = require("node:assert/strict"), T = require("./lib");
(async () => {
  const s = await T.start(p => {
    p.party = [Party.create("Mew", 60, {moves:["Glare"]})];
    Player.markCaught(p,"Shuckle");
  }, {map:"PalletTown", x:10, y:10}, {out:"/tmp/raid-panel",
    storage: {"pokemon-options":JSON.stringify({textSpeed:2, battleScene:0, sound:2})}});
  try {
    await s.boot();
    await s.eval(() => {
      const run = BattleScreen.run;
      BattleScreen.run = cfg => {
        cfg.seed = 42;
        cfg.levelCap = 100;
        Object.assign(cfg.p2.team[0], {moves:["Splash"], item:"cheriberry"});
        cfg.p1.team[0].moves = ["Glare"];
        return run(cfg);
      };
      Game.raidBattle("Shuckle",40,5,[]);
    });
    let applied = false, cured = false;
    for (let i=0; i<150 && !cured; i++) {
      const panel = await s.eval(async () => {
        const c = document.querySelector("canvas.raid-panel:not(.hidden)");
        if (!c) return;
        const matches = async (file,sx,sy,x,y,w,h) => {
          const img = new Image();
          img.src = "assets/battle-interface/"+file+".png";
          await img.decode();
          const g = document.createElement("canvas").getContext("2d");
          g.drawImage(img,sx,sy,w,h,0,0,w,h);
          const source = g.getImageData(0,0,w,h).data;
          const actual = c.getContext("2d").getImageData(x,y,w,h).data;
          return source.some(v=>v) && source.every((v,j)=>source[j|3]!==255 || actual[j]===v);
        };
        return {tera:await matches("tera-indicators",72,0,159,0,8,16),
          par:await matches("status-icons",0,48,131,7,24,8),status:BattleScreen._test.view.p2.status};
      });
      if (panel?.par && panel.status==="par" && !applied) {
        assert(panel.tera);
        await s.shot("paralyzed");
        applied=true;
      }
      if (applied && panel && !panel.status && !panel.par) {
        assert(panel.tera);
        await s.shot("cured");
        cured=true;
      }
      if (!cured) await s.press("z",80);
    }
    assert(applied && cured, JSON.stringify([applied,cured,await s.eval(()=>BattleScreen._test.battle?.events?.slice(-10)),s.errors.slice(-2)]));
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")),[]);
    console.log("Fire Tera symbol and boss paralysis badge before and after Cheri Berry passed.");
  } finally {await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
