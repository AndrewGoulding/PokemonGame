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
    const battle = s.eval(async () => {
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
    const text=s.page.locator("#textbox");
    await s.page.waitForSelector("#textbox.more",{timeout:15000});
    const first=await text.textContent();
    assert(first.trim());
    await s.wait(2000);
    assert.equal(await text.textContent(),first);
    assert(await s.eval(()=>document.querySelector("#textbox").classList.contains("more")));
    let done=false, prompts=0;
    battle.then(()=>{done=true;},()=>{done=true;});
    for(let i=0;i<300&&!done;i++){
      if(await s.eval(()=>document.querySelector("#textbox").textContent.includes("nickname") &&
          !document.querySelector("#overlay").classList.contains("hidden"))){
        prompts++;
        if(prompts===1){
          await s.press("ArrowUp");
          await s.press("z");
          await s.page.waitForFunction(() => NamingScreen.active?.state.ready);
          for(const key of ["z","ArrowRight","z","Enter","z"]) await s.press(key);
          await s.page.waitForFunction(() => !document.querySelector(".pokemon-naming"));
        }else await s.press("z");
      }else if(await s.eval(()=>!!document.querySelector("#textbox.more")))await s.press("z",50);
      else await s.wait(100);
    }
    assert(done,"Battle did not finish after advancing the text");
    const result=await battle;
    assert.equal(prompts,2);
    const party=(await s.player()).party;
    assert.equal(party[1].nickname,"AB");
    assert(!party[2].nickname);
    console.log(result);
    assert.deepEqual(result,{team:["Rattata","Pidgey"].map(n=>[n,"master-ball",true,"Route1",5]),balls:0,selected:true});
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  } finally { await s.close(); }
})();
