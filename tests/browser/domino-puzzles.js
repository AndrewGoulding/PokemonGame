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
    await s.wait(700);await press();
    for(let i=0;i<10&&await s.eval(()=>document.querySelector("#overlay-full").classList.contains("hidden"));i++)await press("z",350);
    await grid();
    assert((await s.player()).flags.duelPuzzles.begin_03);
    await press("x");await menu();await press("x");await menu();await press("x");
    await wait(()=>Overworld.idle());
    const after=(await s.player()).realms;
    assert.equal(after.dp,before.dp+1000);
    assert.equal(after.exp,(before.exp||0)+100);
    for(const key of ["trunk","decks"])assert.deepEqual(after[key],before[key]);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert((await s.player()).flags.duelPuzzles.begin_03);
    // Intermediate 10 needs two nonadjacent tributes, followed by Gust
    // after Gearfried destroys the dagger and it returns to our hand.
    await s.eval(()=>{
      const create=DuelPuzzles.create;
      DuelPuzzles.create=(p,o)=>{
        const human=o.controllers[0];
        o.controllers[0]={choose(d,r){
          window.promptType=r.type;
          window.options=r.options.map(x=>x.label);
          return human.choose(d,r);
        }};
        return window.puzzleDuel=create(p,o);
      };
    });
    await press();await menu();
    for(let i=0;i<3;i++)await press("ArrowDown");
    await press();await menu();
    await press("ArrowDown");await press();await grid();
    // First Duel Academy puzzle in this tier follows 20 earlier boards.
    for(let i=0;i<4;i++)await press("ArrowDown");
    await press();await wait(()=>window.promptType==="main");
    assert.deepEqual(await s.eval(()=>puzzleDuel.players.map(p=>p.lp)),[100,5400]);
    await press("m");await press("ArrowUp");await press();await menu();
    await press("ArrowDown");await press();await grid();
    await s.eval(()=>window.promptType=null);
    await press("ArrowLeft");await s.shot("intermediate");
    await press();await wait(()=>window.promptType==="main");
    assert.deepEqual(await s.eval(()=>puzzleDuel.players.map(p=>p.lp)),[100,7750]);
    await press("m");await press("ArrowUp");await press();await menu();
    await press("ArrowDown");await press();await grid();
    await s.eval(()=>window.promptType=null);
    for(let i=0;i<6;i++)await press("ArrowLeft");
    await press();await wait(()=>window.promptType==="main");
    assert.deepEqual(await s.eval(()=>puzzleDuel.monsters(1).map(z=>z.card.token?.name)),Array(3).fill("Sheep Token"));
    await press("m");await press("ArrowUp");await press();await menu();
    await press("ArrowDown");await press();await grid();await press("x");await menu();
    await press();await grid();
    await s.eval(()=>window.promptType=null);
    await press("ArrowDown");await press("ArrowDown");await press("ArrowLeft");
    await press();await wait(()=>window.promptType==="main");
    await press();await press();await wait(()=>window.promptType==="zones");
    await press();await press("ArrowRight");await press("ArrowRight");await press();
    await wait(()=>window.promptType==="main" && puzzleDuel.players[0].grave.length===2);
    await press("ArrowDown");await press("ArrowDown");
    for(let i=0;i<3;i++)await press("ArrowLeft");
    await press("ArrowRight");await press();await press();
    await wait(()=>window.promptType==="zones" && options.includes("Gearfried the Iron Knight"));
    await press();
    await wait(()=>window.promptType==="yesno");await press();
    await wait(()=>window.promptType==="respond" && options.includes("Gust"));await press();
    await wait(()=>window.promptType==="zones" && options.includes("Spell Absorption"));
    await press();
    await wait(()=>window.promptType==="main" && puzzleDuel.players[1].grave.length===1);
    assert.equal(await s.eval(()=>puzzleDuel.name(puzzleDuel.players[1].grave[0])),"Spell Absorption");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Computer, Duel Academy, Ultimate Masters, Sheep Tokens, puzzle grid, restart, one-turn clear, inventory, save, multi-tribute and Gust response passed.");
  }catch(e){await s.shot("failure");console.error(s.errors,await s.eval(()=>[window.promptType,window.options]));throw e;}
  finally{await s.close();}
})();
