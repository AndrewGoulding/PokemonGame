"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelKaibaCorp:true,duelSolomonHome:true});
    p.realms.dp=6234;
  },{map:"SC_22",x:5,y:6,facing:"up"},{out:"/tmp/domino-puzzles"});
  const press=k=>s.press(k||"z",100);
  const wait=fn=>s.page.waitForFunction(fn,null,{timeout:9000});
  const menu=()=>wait(()=>GbaMenus.showing==="multichoice");
  const grid=()=>wait(()=>!document.querySelector("#overlay-full").classList.contains("hidden")&&!GbaMenus.showing);
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      const create=DuelPuzzles.create;
      window.attempts=[];
      DuelPuzzles.create=(p,o)=>{
        const d=create(p,o);
        attempts.push(d);
        return d;
      };
    });
    const before=(await s.player()).realms;
    await press();await menu();
    for(let i=0;i<3;i++)await press("ArrowDown");
    await press();await menu();await press();await grid();
    await press("ArrowRight");await press("ArrowRight");await s.wait(400);await s.shot("grid");
    await press();await wait(()=>attempts.length===1);
    await s.wait(400);await s.shot("opening");
    assert.deepEqual(await s.eval(()=>attempts[0].players.map(p=>p.lp)),[200,1800]);
    await press("m");await press("ArrowUp");await press();await menu();
    await press();await wait(()=>attempts.length===2);
    // Use both healing spells on ourselves before playing the two burn spells.
    for(let i=0;i<4;i++){
      await press();await press();
      await s.wait(950);
      if(i<2)await press();
      await s.wait(850);
    }
    await wait(()=>attempts[1].over?.winner===0);
    await s.wait(700);await press();await grid();
    assert((await s.player()).flags.duelPuzzles.begin_03);
    await press("x");await menu();await press("x");await menu();await press("x");
    await wait(()=>Overworld.idle());
    const after=(await s.player()).realms;
    for(const key of ["dp","trunk","decks"])assert.deepEqual(after[key],before[key]);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert((await s.player()).flags.duelPuzzles.begin_03);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Computer, puzzle grid, restart, one-turn clear, inventory and save passed.");
  }catch(e){await s.shot("failure");console.error(s.errors);throw e;}
  finally{await s.close();}
})();
