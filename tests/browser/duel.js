"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");p.realms.dp=300;p.money=1234;p.realms.exp=235;
  },{map:"RD_07",x:5,y:5,facing:"up"},{out:"/tmp/duel",onMissing:u=>missing.add(u)});
  try {
    await s.boot();
    const press=async(...keys)=>{for(const k of keys)await s.press(k,120);};
    const before=await s.player();
    assert.deepEqual(before.realms.trunk,{});
    await press("m","z");await s.shot("empty");
    const fresh=(await s.player()).realms;
    assert.deepEqual(fresh.trunk,{});
    assert(fresh.decks.every(d=>!d.main.length && !d.side.length));
    await press("z","ArrowLeft","z");await s.wait(500);
    await press("z",...Array(6).fill("z"),"z","ArrowRight");
    await s.wait(500);await s.shot("shop");
    await press("z","z");
    const bought=await s.player();
    assert.deepEqual(bought.realms.trunk,{});
    assert.equal(bought.realms.dp,0);
    assert.equal(bought.realms.packTokens,10);
    assert.equal(bought.realms.packs.darkhole,1);
    assert.equal(bought.money,before.money);
    assert.deepEqual(bought.bag,before.bag);
    await press("z","x","x","z");
    await s.wait(500);
    await press("m","z","z","ArrowDown","ArrowRight","z");
    await s.shot("inventory");
    await press("ArrowDown","z","z");
    await s.wait(2400);await s.shot("pack");
    const total=p=>Object.values(p.realms.trunk).reduce((a,b)=>a+b,0);
    const opened=await s.player();
    assert.equal(total(opened),total(bought)+9);
    assert.deepEqual(opened.realms.packs,{});
    await press("x");await s.wait(600);await s.shot("results");
    await press("z","x","z","ArrowLeft","z");
    await s.wait(400);
    await press("m");await s.shot("start");
    await press("ArrowDown","ArrowDown","z");
    await s.wait(500);await s.shot("catalog");
    await press("x");await s.wait(600);
    // Supply a legal deck only for the separate duel and level-up check.
    await s.eval(()=>{
      const r=Game.player.realms,deck=KameGame.classmate("DominoHigh_Person7").nos;
      DuelClub.gain(r,deck);
      r.decks[0].main=deck;
    });
    await press("z","z","ArrowUp","z","z");
    await s.wait(4000);await s.shot("field");
    await press("m","ArrowUp","z","ArrowDown","z","z");
    await s.wait(400);await s.shot("after");
    assert.equal((await s.player()).realms.exp,260);
    await s.wait(1300);await press("z");await s.wait(2200);await s.shot("level");
    await press("z");await s.wait(2500);await s.shot("unlock");
    assert(await s.eval(()=>document.querySelector("#overlay-full").classList.contains("hidden")));
    assert.deepEqual([...missing].filter(u=>u!=="/favicon.ico"),[]);
    assert.equal(s.errors.filter(e=>!e.includes("404")).length,0);
  } finally {
    console.log([...missing],s.errors.slice(0,5));await s.close();
  }
})();
