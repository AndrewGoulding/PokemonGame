"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelInvited:true,duelSolomonTaken:true,duelKaibaCorp:true});
    DuelClub.prepare(p.realms);
    Object.assign(p.flags,{duelSolomonHome:true,duelTournament:true,duelFinalsSeen:true,duelSolomonSoulTaken:true});
  },{map:"RD_06",x:13,y:6,facing:"right"},{out:"/tmp/voyage"});
  const until=async fn=>{
    for(let i=0;i<130;i++){
      if(s.errors.some(e=>e.includes("Error:"))) throw Error(s.errors.join("\n"));
      if(await s.eval(fn))return;
      await s.press("z",70);
    }
    throw Error(JSON.stringify(await s.eval(()=>[Overworld.position(),document.body.innerText,Overworld.debugPeople().people])));
  };
  const map=()=>s.page.waitForSelector(".domino-map",{timeout:10000});
  const idle=()=>s.page.waitForFunction(()=>Overworld.idle(),null,{timeout:10000});
  try {
    await s.boot();
    await s.eval(()=>Screen.setCharDelay(1));
    const visit=async()=>{
      await s.walk("right",1);await map();await s.press("ArrowDown");
      assert.equal(await s.eval(()=>document.querySelector(".dm-name").textContent),"Domino Docks");
      await s.wait(300);await s.shot("docks");await s.press("z");
    };
    await s.eval(()=>{Game.player.flags.duelSolomonSoulTaken=false;});
    await s.walk("right",1);await map();
    assert.equal(await s.eval(()=>document.querySelectorAll(".dm-marker").length),4);
    await s.press("x");await idle();
    await s.eval(()=>{Game.player.flags.duelSolomonSoulTaken=true;});
    const before=(await s.player()).realms.decks;
    await visit();
    await s.page.waitForFunction(()=>Overworld.position().map==="RD_24");
    await until(()=>!!Overworld.personPosition("rd_tea"));
    assert.deepEqual(await s.eval(()=>["rd_yugi","rd_joey","rd_tea","sc_person_49"].map(id=>{
      const {x,y}=Overworld.personPosition(id);return [x,y];
    })),[[3,5],[4,5],[5,5],[6,5]]);
    await s.wait(450);await s.shot("boarding");
    await until(()=>document.querySelector("#textbox").textContent.includes("count"));
    await until(()=>document.querySelector("#textbox").textContent.includes("rooting"));
    await until(()=>!!document.querySelector('canvas[aria-label="Time Wizard"]'));
    await until(()=>Overworld.position().map==="RD_Ship" && Overworld.idle());
    const move=async(dir,axis,n)=>{
      for(let i=0;i<12 && await s.eval(([a,t])=>Overworld.position()[a]!==t,[axis,n]);i++)await s.walk(dir,1);
      assert.equal((await s.eval(()=>Overworld.position()))[axis],n);
    };
    await s.shot("deck");
    await move("left","x",2);await move("up","y",6);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();await s.eval(()=>Screen.setCharDelay(1));
    await s.press("z");
    await until(()=>!!document.querySelector('canvas[aria-label="Harpie Lady"]'));
    for(const who of ["rd_mai","rd_rex","rd_yugi","rd_joey","rd_tea","sc_person_49"])
      assert(await s.eval(id=>Overworld.personPosition(id),who));
    await s.wait(300);await s.shot("cabin");
    await until(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("Five cards"));
    await s.wait(500);await s.shot("weevil");
    assert.equal(await s.eval(()=>document.querySelectorAll(".duel-speech canvas").length),5);
    await until(()=>document.querySelector("#textbox").textContent.includes("life ring"));
    await s.shot("rescue");
    await until(()=>document.querySelector("#textbox").textContent.includes("I got two"));
    assert.equal(await s.eval(()=>Overworld.personPosition("rd_joey").y),4);
    await until(()=>Game.player.flags.duelShipReady && Overworld.idle());
    assert(!(await s.player()).flags.duelKingdomArrived);
    await move("down","y",8);await move("right","x",7);await s.walk("down",1);
    await until(()=>Game.player.flags.duelKingdomArrived && Overworld.idle());
    assert.deepEqual((await s.player()).realms.decks,before);
    assert.equal((await s.player()).flags.duelKingdom.chips,2);
    await s.eval(()=>{Game.player.flags.duelKingdom.chips=3;Game.player.flags.duelKingdom.wins.weevil=true;});
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.equal((await s.player()).location.map,"RD_40");
    await s.walk("down",1);await s.page.waitForSelector(".kingdom-map");
    await s.shot("island");
    await s.press("ArrowDown");await s.press("z");await s.page.waitForSelector(".domino-map:not(.kingdom-map)");
    await s.press("ArrowLeft");await s.press("z");await idle();
    assert.equal((await s.player()).location.map,"RD_06");
    await visit();await idle();
    assert.equal((await s.player()).location.map,"RD_40");
    assert.equal((await s.player()).flags.duelKingdom.chips,3);
    console.log("Voyage, saved arrival and repeat crossings passed");
  }catch(e){await s.shot("failure");console.error(s.errors,e);process.exitCode=1;}
  finally {await s.close();}
})();
