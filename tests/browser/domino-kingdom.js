"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  // A pre-ceremony save already on the island.
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelSolomonSoulTaken:true,duelKingdomArrived:true});
    DuelClub.prepare(p.realms);
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.decks[0].main=deck;
  },{map:"RD_40",x:7,y:8,facing:"right"},{out:"/tmp/kingdom"});
  const until=async fn=>{
    for(let i=0;i<60;i++){
      if(await s.eval(fn))return;
      if(s.errors.some(e=>e.includes("Error:")))throw Error(s.errors.join("\n"));
      await s.press("z",70);
    }
    throw Error(JSON.stringify(await s.eval(()=>[Overworld.position(),Overworld.debugPeople().people,document.body.innerText])));
  };
  const idle=()=>until(()=>Overworld.idle());
  const chips=async n=>assert.equal((await s.player()).flags.duelKingdom.chips,n);
  async function challenge(result){
    const before=await s.eval(r=>{window.outcome=r;return matches.length;},result);
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:5000});
    await s.press("z");await idle();
    assert.equal(await s.eval(()=>matches.length),before+1,JSON.stringify(result));
  }
  try {
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      window.matches=[];
      DuelScreen.open=async ({foe})=>{matches.push(foe);return window.outcome;};
      CardShop.results=async()=>{};
    });
    await s.walk("right",4);
    await s.press("z");
    await until(()=>!!document.querySelector(".kingdom-live"));
    await s.wait(300);await s.shot("ceremony");
    await until(()=>document.querySelectorAll(".duel-speech canvas").length===3);
    await s.wait(300);await s.shot("moth");
    await until(()=>GbaMenus.showing==="yesno");
    await s.shot("wager");await s.press("x");await idle();await chips(2);
    assert.equal(await s.eval(()=>matches.length),0);
    await challenge({winner:-1});await chips(2);
    await challenge({winner:1,reason:"conceded"});await chips(1);
    await challenge({winner:1,reason:"lp"});await chips(0);
    await s.press("z");await idle();await chips(0);
    assert.equal(await s.eval(()=>matches.length),3);
    await s.walk("left",6);await s.press("z");
    await until(()=>GbaMenus.showing==="yesno");await s.press("z");await idle();await chips(2);
    await s.walk("right",6);await challenge({winner:0});await chips(3);
    assert((await s.player()).flags.duelKingdom.wins.weevil);
    await challenge({winner:1});await chips(3);
    assert.equal(await s.eval(()=>matches.length),5);
    assert(await s.eval(()=>matches.every(f=>f.name==="Weevil Underwood" && f.deck.length===40)));
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();await chips(3);
    assert((await s.player()).flags.duelKingdom.wins.weevil);
    for(const k of ["m","z","z","ArrowDown","ArrowRight","z"])await s.press(k);
    await s.shot("inventory");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Kingdom ceremony, Weevil wager, restart, practice and save passed.");
  } catch(e) {await s.shot("failure");console.error(s.errors);throw e;}
  finally {await s.close();}
})();
