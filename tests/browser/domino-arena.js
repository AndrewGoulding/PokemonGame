"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelTournament:true,duelFinalsSeen:true});
    DuelClub.prepare(p.realms);
    Object.assign(p.realms,{dp:10000,exp:0,packTokens:0});
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);p.realms.decks[0].main=deck;
  },{map:"SC_Reception",x:14,y:7,facing:"up"},{out:"/tmp/arena-play"});
  async function until(fn){
    for(let i=0;i<30;i++){
      if(await s.eval(fn))return;
      await s.press("z",65);
    }
    throw Error(JSON.stringify([await s.text(),s.errors.filter(x=>!x.includes("404"))]).slice(-600));
  }
  const menu=()=>s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:5000});
  const choose=async i=>{await menu();while(i-->0)await s.press("ArrowDown");await s.press("z");};
  const idle=async()=>{await until(()=>Overworld.idle());await s.wait(450);};
  const talk=async()=>{await until(()=>GbaMenus.showing==="multichoice");};
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      window.matches=[];
      DuelScreen.open=async({foe,deck})=>{matches.push([foe.name,DuelClub.mainCount(foe.deck),DuelClub.mainCount(deck)]);return {winner:0};};
      CardShop.results=async()=>{};
    });
    await s.shot("desk");await s.press("z");await menu();await s.shot("locked");
    await choose(0);await idle();assert.equal(await s.eval(()=>matches.length),0);
    await s.eval(()=>{Game.player.flags.duelFaced=["rex","weevil","mai"];});
    await talk();await choose(0);
    await until(()=>GbaMenus.showing==="yesno");await s.press("z");
    for(let i=0;i<3;i++){await until(()=>GbaMenus.showing==="multichoice");await choose(0);}
    await idle();
    assert.equal(await s.eval(()=>Game.player.flags.duelArenaTitles),1);
    assert.equal(await s.eval(()=>new Set(matches.map(m=>m[0])).size),3);
    const balance=()=>s.eval(()=>{const {dp,exp,packTokens}=Game.player.realms;return [dp,exp,packTokens];});
    assert.deepEqual(await balance(),[17000,400,3]);
    for(const mode of ["Sealed","Draft"]){
      const before=await s.eval(()=>Game.player.realms.trunk);
      await talk();await choose(1);await choose(mode==="Draft"?0:1);await choose(0);
      await until(()=>GbaMenus.showing==="yesno");await s.press("z");
      if(mode==="Draft"){
        await s.wait(500);await s.shot("pick");
        for(let i=0;i<54;i++)await s.press("z",65);
      }
      await menu();
      const pool=await s.eval(()=>Game.player.flags.duelLimited.pools[0]);
      assert.equal(pool.length,54);
      for(const no of pool)before[no]=(before[no]||0)+1;
      assert.deepEqual(await s.eval(()=>Game.player.realms.trunk),before);
      await choose(0);await idle();
      assert.deepEqual(await s.eval(()=>Game.player.realms.trunk),before);
      assert.deepEqual(await s.eval(()=>matches.at(-1)),[mode+" rival",40,40]);
      assert(!await s.eval(()=>Game.player.flags.duelLimited));
      assert.deepEqual(await balance(),mode==="Sealed"?[15000,500,4]:[12500,650,5]);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){await s.shot("failure");console.error(s.errors.filter(e=>!e.includes("404")),e);process.exitCode=1;}
  finally{await s.close();}
})();
