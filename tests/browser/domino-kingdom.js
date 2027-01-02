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
    const before=await s.eval(r=>{window.outcome=r;return window.beforeMatch=matches.length;},result);
    await s.press("z");
    await until(()=>matches.length>window.beforeMatch);
    await idle();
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
    await s.walk("down",1);
    await until(()=>document.querySelector("#textbox").textContent.includes("Welcome, duelists"));
    const gang=["rd_joey","rd_tea","sc_person_49","rd_yugi"];
    for(const id of gang)assert(await s.eval(id=>Overworld.personPosition(id),id));
    await s.wait(300);await s.shot("ceremony");
    await until(()=>!!document.querySelector(".kingdom-map"));
    assert.equal(await s.eval(()=>document.querySelectorAll(".dm-marker").length),3);
    await s.press("ArrowLeft");
    assert.equal(await s.eval(()=>document.querySelector(".dm-name").textContent),"Moth Glade");
    await s.press("z");
    await until(()=>document.querySelectorAll(".duel-speech canvas").length===2);
    for(const id of gang)assert(await s.eval(id=>Overworld.personPosition(id),id));
    await s.shot("moth");
    await until(()=>document.querySelector("#textbox").textContent.includes("Watch for Petit"));
    await until(()=>GbaMenus.showing==="yesno");
    for(const id of gang)assert(!await s.eval(id=>Overworld.personPosition(id),id));
    await s.shot("wager");await s.press("x");await idle();await chips(2);
    assert.equal((await s.player()).location.map,"DK_Glade");
    await s.walk("up",2);await s.walk("right",3);

    await challenge({winner:0});await chips(3);
    assert((await s.player()).flags.duelKingdom.wins.weevil);
    await s.press("z");
    await until(()=>document.querySelector("#textbox").textContent.includes("Weevil:"));
    await idle();
    assert.equal(await s.eval(()=>matches.length),1);
    await s.walk("left",2);
    for(let i=0;i<5 && await s.eval(()=>Overworld.position().y<9);i++)await s.walk("down",1);
    await s.page.waitForSelector(".kingdom-map");
    await s.press("ArrowUp");await s.press("z");
    await until(()=>document.querySelector("#textbox").textContent.includes("Harpie"));
    for(const id of gang)assert(await s.eval(id=>Overworld.personPosition(id),id));
    await s.shot("meadow");
    await until(()=>!!document.querySelector('canvas[aria-label="Elegant Egotist"]'));
    await until(()=>GbaMenus.showing==="yesno");
    for(const id of gang)assert(!await s.eval(id=>Overworld.personPosition(id),id));
    await s.press("x");await idle();
    assert.equal((await s.player()).location.map,"DK_Meadow");
    const faceMai=()=>s.eval(()=>Overworld.teleport({map:"DK_Meadow",x:9,y:5,facing:"right"}));
    await faceMai();
    await s.press("z");await until(()=>GbaMenus.showing==="yesno");await s.press("x");await idle();
    await challenge({winner:1,reason:"lp"});await chips(3);
    assert.equal((await s.player()).location.map,"RD_40");
    assert((await s.player()).flags.duelKingdom.wins.weevil);
    await faceMai();await challenge({winner:0});await chips(4);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();await chips(4);
    assert((await s.player()).flags.duelKingdom.wins.weevil);
    for(const k of ["m","z","z","ArrowDown","ArrowRight","z"])await s.press(k);
    await s.shot("inventory");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Kingdom ceremony, forest duel, meadow defeat, retry and save passed.");
  } catch(e) {await s.shot("failure");console.error(s.errors);throw e;}
  finally {await s.close();}
})();
