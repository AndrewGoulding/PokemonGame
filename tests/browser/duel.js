"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");p.realms.dp=150;p.money=1234;p.realms.exp=235;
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
    await press("z",...Array(6).fill("z"),"ArrowUp");
    await s.shot("shop-options");
    await press("ArrowDown","z","z","ArrowRight");
    await s.wait(500);await s.shot("shop");
    const preview=()=>s.eval(()=>{
      const band=document.querySelector("#screen-band-paint.on");
      if(!band)return false;
      const g=band.getContext("2d");
      return new Set(new Uint32Array(g.getImageData(19,0,44,32).data.buffer)).size>10;
    });
    assert(await preview());
    await press("ArrowDown");await s.wait(400);await s.shot("next-pack");
    assert(await preview());
    await press("ArrowUp");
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
    await press("z","x");
    await s.eval(()=>{
      const lookup=KameGame.sources;
      window.sourceViews=[];
      KameGame.sources=no=>{window.sourceViews.push(no);return lookup(no);};
    });
    await press("z","ArrowDown","ArrowRight","ArrowRight","ArrowRight");
    await s.shot("sources-command");
    await press("z");await s.shot("trunk-sources");
    const views=()=>s.eval(()=>window.sourceViews);
    assert(opened.realms.trunk[(await views())[0]]);
    await press("x","z","ArrowLeft","z");
    await s.wait(400);
    await press("m");await s.shot("start");
    await press("ArrowDown","ArrowDown","z");
    await s.wait(500);await s.shot("catalog");
    await press("z","ArrowDown");await s.shot("catalog-menu");
    await press("z");await s.shot("catalog-sources");
    assert.equal((await views()).length,2);
    await press("x","z","z","x","x");await s.wait(600);
    // Supply a legal deck only for the separate duel and level-up check.
    await s.eval(()=>{
      const r=Game.player.realms,deck=KameGame.classmate("DominoHigh_Person7").nos;
      DuelClub.gain(r,deck);
      r.decks[0].main=deck;
      const create=DuelMonsters.create,detail=TrunkScreen.detail;
      DuelMonsters.create=opts=>{
        const duel=create(opts);
        duel.players[1].grave.push(DuelMonsters.newCard(3,1),DuelMonsters.newCard(5,1));
        return duel;
      };
      TrunkScreen.detail=(g,s,no,...args)=>{
        window.lastDetail=no;
        return detail(g,s,no,...args);
      };
    });
    await s.eval(()=>Overworld.teleport({map:"DH_02",x:10,y:4,facing:"up"}));
    await press("z");
    for(let i=0;i<24 && !await s.eval(()=>Overworld.idle());i++)await press("z");
    assert((await s.player()).flags.duelSchoolMet.yugi);
    await press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:8000});
    await press("z");
    await s.wait(4000);
    await press("z"); // Acknowledge the turn banner.
    await s.wait(500);await s.shot("field");
    assert(await s.eval(()=>document.querySelector("#screen-band-paint").classList.contains("on")));
    await press("ArrowUp","ArrowUp","ArrowUp","ArrowLeft","ArrowLeft","ArrowLeft","ArrowRight","z");
    await s.shot("graveyard");
    await press("ArrowDown","z","ArrowUp","ArrowDown");
    assert.equal(await s.eval(()=>window.lastDetail),3);
    await s.shot("detail");
    await press("x","ArrowUp","m");
    assert.equal(await s.eval(()=>window.lastDetail),5);
    await press("x","x");
    // From the opposing graveyard, move to our back row and then our deck.
    await press("ArrowDown","ArrowDown",...Array(6).fill("ArrowRight"));
    await press("z");await s.shot("concede");
    await press("x","z","z"); // Cancel, then explicitly keep playing.
    assert.equal((await s.player()).realms.exp,235);
    await press("z","ArrowDown","z","z");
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
