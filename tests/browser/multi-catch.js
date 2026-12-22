const assert = require("node:assert/strict");
const T = require("./lib");
(async () => {
  const s = await T.start(p => {
    p.party = [Party.create("Mew",50)];
    Player.addItem(p,"master-ball",2);
    for (const n of ["Rattata","Pidgey"]) Player.markCaught(p,n);
  }, {map:"Route1",x:10,y:6});
  try {
    await s.boot();
    const result = await s.eval(async () => {
      Screen.setCharDelay(0);
      GbaMenus.battleAction = async () => ({action:"bag",cursor:1});
      BagScreen.open = async () => ({id:"master-ball",pocket:"Poké Balls"});
      const keys = GbaMenus.keys;
      let selected = false;
      GbaMenus.keys = async cb => {
        if (selected) return keys(cb);
        selected = true;
        cb("down");
        return cb("a");
      };
      await Game.hordeBattle(["Pidgey","Rattata"],5);
      return {
        team:Game.player.party.slice(1).map(m=>[m.species,m.ball,m.hp>0,m.met.map,m.met.level]),
        balls:Player.itemCount(Game.player,"master-ball"),
        selected
      };
    });
    console.log(result);
    assert.deepEqual(result,{team:["Rattata","Pidgey"].map(n=>[n,"master-ball",true,"Route1",5]),balls:0,selected:true});
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  } finally { await s.close(); }
})();
