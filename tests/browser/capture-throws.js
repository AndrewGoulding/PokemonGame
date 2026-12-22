// Play the automated lesson, then exercise the regional Safari projectiles.
const assert = require("node:assert/strict");
const T = require("./lib");
(async () => {
  const missing = new Set();
  const s = await T.start(p => { p.party = [Party.create("Mew", 50)]; }, { map:"PalletTown", x:10, y:10 }, {onMissing: path => missing.add(path)});
  try {
    await s.boot();
    const result = await s.eval(async () => {
      document.getElementById("field").classList.remove("hidden");
      const throws = [], projectiles = [];
      const play = BattleAnim.play;
      BattleAnim.play = async o => {
        const ok = await play(o);
        if (o.id === "BALL_THROW") throws.push(ok && !!o.hold?.release && !!document.querySelector(".battle-anim-screen"));
        return ok;
      };
      const animate = Element.prototype.animate;
      Element.prototype.animate = function(frames, opts) {
        if (this.classList.contains("safari-projectile")) {
          const end = frames.at(-1);
          if (parseFloat(end.left) < 50 || parseFloat(end.left) > 100 || !Number.isFinite(parseFloat(end.top)))
            throw Error("Invalid throw position");
          projectiles.push(this.classList[1]);
        }
        return animate.call(this,frames,opts);
      };
      Screen.setCharDelay(0);
      const mon = {species:"Weedle",name:"Weedle",hp:20,maxhp:20,level:5};
      await BattleScreen.oldManTutorial({mon,terrain:"grass"});
      if (document.querySelector(".battle-anim-screen")) throw Error("Tutorial left its ball on screen");
      // Make every encounter last exactly as long as the scripted choices.
      Safari.flees = () => false;
      Safari.attempt = () => ({caught:true,shakes:3});
      for (const [safari, actions] of [[{},["bait","rock","ball"]],[{hgss:true},["rock","run"]],[{hoenn:true},["pokeblock","run"]]]) {
        const replay = actions.map(type => ["p1",{type}]);
        await BattleScreen.run({wild:true, trainer:"player_character",terrain:"grass",safari:{balls:30,...safari},
          p1:{name:"Mia",team:[{species:"Mew",level:50,moves:["Splash"]}]},
          p2:{name:"Wild",team:[{...mon,moves:["Poison Sting"]}]},replay});
      }
      return {throws, projectiles, left:document.querySelectorAll(".safari-projectile,.battle-anim-screen").length};
    });
    console.log(result);
    assert.deepEqual(result,{throws:[true,true],projectiles:["bait","rock","mud","block"],left:0});
    assert.deepEqual([...missing].filter(path => path !== "/favicon.ico"), []);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  } finally { await s.close(); }
})();
