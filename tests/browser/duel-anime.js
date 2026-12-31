"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    DuelClub.prepare(p.realms);
    const deck=KameGame.classmate("DominoHigh_Person1").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.decks[0].main=deck;
  },{map:"DH_02",x:10,y:4,facing:"up"});
  try{
    await s.boot();
    const count=p=>Object.values(p.realms.trunk).reduce((a,b)=>a+b,0);
    const before=count(await s.player());
    await s.eval(()=>{
      // Skip the match only. Use real rewards, result rendering and save/load.
      DuelScreen.open=async()=>({winner:0});
      const results=CardShop.results;
      CardShop.results=opts=>{
        window.rewardCards=opts.cards;
        return results(opts);
      };
      RealmScreen.open(document.querySelector("#overlay-full"),Game.player,"match",DuelClub.rivals[0]);
    });
    await s.page.waitForFunction(()=>window.rewardCards?.length>0);
    const {bonus,rows}=await s.eval(()=>({bonus:rewardCards.at(-1).no,rows:rewardCards.length}));
    assert(YUGIOH_CARDS.anime.includes(bonus));
    assert.equal(count(await s.player()),before+4);
    for(let i=1;i<rows;i++)await s.press("ArrowDown");
    await s.shot("anime-reward");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).realms.trunk[bonus],1);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Anime bonus, result screen and reload passed.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
