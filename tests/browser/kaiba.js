"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelSolomonHome:true,duelKaibaCorp:true,duelKaibaAway:true});
    DuelClub.prepare(p.realms);
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.decks[0].main=deck;
  },{map:"SC_41",x:7,y:8,facing:"up"},{out:"/tmp/kaiba"});
  const at=()=>s.eval(()=>Overworld.position());
  async function walk(dir,axis,target){
    for(let i=0;i<15;i++){
      if((await at())[axis]===target)return;
      await s.press("Arrow"+dir[0].toUpperCase()+dir.slice(1),80);
      await s.page.waitForFunction(()=>Overworld.idle(),null,{timeout:6000});
    }
    throw Error(JSON.stringify(await at()));
  }
  async function cross(dir,map){
    for(let i=0;i<12 && (await at()).map!==map;i++){
      await s.press(dir,80);
      await s.page.waitForFunction(()=>Overworld.idle(),null,{timeout:6000});
    }
    assert.equal((await at()).map,map);
  }
  try{
    await s.boot();await s.shot("lobby");
    await s.eval(()=>{
      Screen.setCharDelay(1);
      DuelScreen.open=async ({foe})=>{window.opponent=foe.name;return {winner:0};};
      CardShop.results=async()=>{};
    });
    await walk("up","y",6);
    await cross("ArrowRight","SC_40");await walk("right","x",6);
    await walk("up","y",5);await s.shot("mokuba");
    for(let i=0;i<30 && !await s.eval(()=>window.opponent && Overworld.idle());i++)await s.press("z");
    assert.equal(await s.eval(()=>window.opponent),"Mokuba Kaiba");
    await walk("right","x",9);await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    await s.press("x");await s.page.waitForFunction(()=>Overworld.idle());
    await cross("ArrowLeft","SC_41");await walk("left","x",7);
    await s.press("ArrowUp",80);await s.press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_KC" && Overworld.idle(),null,{timeout:5000});
    await s.wait(340);await s.shot("arena");
    assert(await s.eval(()=>Overworld.personPosition("rd_kaiba")));
    await cross("ArrowDown","SC_41");
    assert.equal((await at()).map,"SC_41");
    await cross("ArrowDown","SC_22");
    await walk("down","y",8);await s.press("ArrowDown");
    await s.page.waitForSelector(".domino-map");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Kaiba Corporation lobby, Mokuba, computer, arena and city exit passed");
  }catch(e){console.log(await at(),s.errors.slice(-3));await s.shot("failure");throw e;}
  finally{await s.close();}
})();
