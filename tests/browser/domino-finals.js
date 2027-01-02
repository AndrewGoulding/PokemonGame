"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelInvited:true,duelSolomonTaken:true,duelKaibaCorp:true});
    DuelClub.prepare(p.realms);
    KameGame.welcome(p.realms);
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.decks[0].main=deck;
  },{map:"RD_06",x:13,y:6,facing:"right"},{out:"/tmp/finals"});
  const until=async (fn,arg)=>{
    for(let i=0;i<130;i++){
      if(s.errors.some(e=>e.includes("Error:"))) throw Error(s.errors.join("\n"));
      if(await s.eval(fn,arg))return;
      await s.press("z",70);
    }
    throw Error(JSON.stringify(await s.eval(()=>[Overworld.position(),document.body.innerText,Overworld.debugPeople().people])));
  };
  const map=()=>s.page.waitForSelector(".domino-map",{timeout:10000});
  const idle=()=>s.page.waitForFunction(()=>Overworld.idle(),null,{timeout:10000});
  const exitCorp=async()=>{
    for(let i=0;i<7 && await s.eval(()=>Overworld.position().map==="SC_41");i++)await s.walk("down",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_22" && Overworld.idle());
    for(let i=0;i<15 && !await s.eval(()=>!!document.querySelector(".domino-map")?.offsetWidth);i++)await s.walk("left",1);
    await map();
  };
  try {
    await s.boot();
    await s.eval(()=>Screen.setCharDelay(1));
    await s.walk("right",1);await map();await s.press("ArrowRight");await s.press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_22");
    await idle();await s.shot("exterior");
    for(let i=0;i<14 && await s.eval(()=>Overworld.position().x<12);i++)await s.walk("right",1);
    await s.walk("up",1);await s.walk("right",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_41" && Overworld.idle());
    await s.eval(()=>Overworld.teleport({map:"SC_40",x:6,y:5,facing:"up"}));
    assert(!await s.eval(()=>Overworld.personPosition("rd_mokuba")));
    await s.eval(()=>Overworld.teleport({map:"SC_41",x:7,y:5,facing:"up"}));
    await s.press("z");
    await until(()=>document.querySelector("#textbox").textContent.includes("tearing"));
    assert(await s.eval(()=>Overworld.personPosition("rd_grandpa") && Overworld.personPosition("rd_kaiba")));
    await s.shot("fourth-dragon");
    await until(()=>document.querySelector("#textbox").textContent.includes("Hands in"));
    assert.equal((await s.eval(()=>Overworld.position())).map,"SC_KC");
    assert.equal(await s.eval(()=>Overworld.personPosition("sc_person_49").x),7);
    await s.shot("friends");
    await until(()=>document.querySelector("#textbox").textContent.includes("grandpa"));
    assert.equal(await s.eval(()=>Overworld.position().map),"SC_KC");
    await s.shot("duel-hall");
    for(const id of ["rd_joey","rd_tea","sc_person_49","rd_yugi","rd_kaiba"])
      assert(await s.eval(id=>Overworld.personPosition(id),id));
    await until(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("obliterate"));
    await s.wait(550);await s.shot("exodia");
    await s.press("z");await s.page.waitForFunction(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("I lost"));
    await s.press("z");
    await until(()=>Game.player.flags.duelSolomonHome && Overworld.idle());
    assert.equal((await s.player()).location.map,"SC_KC");
    assert.equal(await s.eval(()=>Overworld.personPosition("rd_kaiba").x),11);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    await s.eval(()=>Screen.setCharDelay(1));
    await s.eval(()=>Overworld.teleport({map:"SC_KC",x:11,y:5,facing:"up"}));
    await s.press("z");
    await until(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("How did he beat me?"));
    await until(()=>Overworld.idle());
    await s.eval(()=>Overworld.teleport({map:"SC_KC",x:7,y:8,facing:"down"}));
    await s.walk("down",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_41" && Overworld.idle());
    assert(!(await s.player()).flags.duelKaibaStunned);
    await s.eval(()=>Overworld.teleport({map:"SC_40",x:6,y:5,facing:"up"}));
    assert(await s.eval(()=>Overworld.personPosition("rd_mokuba")));
    await s.eval(()=>Overworld.teleport({map:"SC_41",x:7,y:8,facing:"down"}));
    await exitCorp();await s.press("ArrowLeft");await s.press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="RD_06" && Overworld.idle());
    await s.walk("right",1);await map();await s.press("ArrowRight");await s.press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_22" && Overworld.idle());
    await s.eval(()=>Screen.setCharDelay(1));
    assert(!(await s.player()).flags.duelTournament);
    await s.eval(()=>{
      DuelScreen.open=async({foe})=>{window.kaiba=foe;return {winner:0,reason:"lp"};};
      return Overworld.teleport({map:"SC_KC",x:11,y:5,facing:"up"});
    });
    await s.press("z");
    await until(()=>Game.player.flags.duelKaibaDefeated && Overworld.idle());
    assert(!(await s.player()).flags.duelTournament);
    assert.equal(await s.eval(()=>DuelClub.mainCount(kaiba.deck)),40);
    assert.equal(await s.eval(()=>kaiba.name),"Seto Kaiba");
    await s.eval(()=>Overworld.teleport({map:"SC_41",x:7,y:8,facing:"down"}));
    await exitCorp();
    assert.equal(await s.eval(()=>document.querySelectorAll(".dm-marker").length),3);
    await s.press("ArrowLeft");await s.press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="RD_06" && Overworld.idle());
    await s.eval(()=>Overworld.teleport({map:"RD_06",x:8,y:5,facing:"up"}));
    await s.walk("up",1);
    for(const speaker of ["Joey","Téa","Tristan","Yugi"]){
      await until(name=>document.querySelector("#textbox").textContent.includes(name+":"),speaker);
      if(speaker==="Joey"){
        for(const id of ["rd_joey","rd_tea","sc_person_49","rd_yugi"])
          assert(await s.eval(id=>Overworld.personPosition(id),id));
        await s.eval(()=>Screen.printed());await s.shot("shop-friends");
      }
      assert(!(await s.player()).flags.duelTournament);
    }
    await until(()=>Game.player.flags.duelTournament && Overworld.idle());
    assert(!await s.eval(()=>Overworld.personPosition("rd_yugi")));
    await s.eval(()=>Overworld.teleport({map:"RD_06",x:13,y:6,facing:"right"}));
    await s.walk("right",1);await map();await s.press("ArrowUp");await s.wait(400);await s.shot("arena-map");
    assert.equal(await s.eval(()=>document.querySelector(".dm-name").textContent),"Tournament Arena");
    await s.press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_Reception"&&Overworld.idle());
    assert(!(await s.player()).flags.duelFinalsSeen);
    await s.shot("reception");
    for(let i=0;i<11&&await s.eval(()=>Overworld.position().map==="SC_Reception");i++)await s.walk("up",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_57");
    await until(()=>document.querySelector('#textbox').textContent.includes("Vortex"));
    await until(()=>document.querySelectorAll(".duel-speech canvas").length===2);
    assert.deepEqual(await s.eval(()=>Array.from(document.querySelectorAll(".duel-speech canvas"),c=>c.getAttribute("aria-label"))),
      ["Basic Insect","Insect Armor with Laser Cannon"]);
    assert.equal(await s.eval(()=>Overworld.position().y),2);
    for(const id of ["rd_joey","rd_tea","sc_person_49","rd_yugi"])
      assert.equal(await s.eval(id=>Overworld.personPosition(id).y,id),2);
    await s.wait(500);await s.shot("final");
    await until(()=>document.querySelector("#textbox").textContent.includes("Pegasus:"));
    await s.shot("trophy");
    await until(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("Come back to Kame Game"));
    await s.shot("invitation");
    await until(()=>Game.player.flags.duelFinalsSeen && Overworld.idle());
    for(const id of ["rd_rex","rd_weevil"])assert(!await s.eval(id=>Overworld.personPosition(id),id));
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    await s.walk("down",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_Reception"&&Overworld.idle());
    for(let i=0;i<11&&!await s.eval(()=>!!document.querySelector(".domino-map")?.offsetWidth);i++)await s.walk("down",1);
    await map();await s.press("ArrowRight");await s.press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="SC_22" && Overworld.idle());
    await s.eval(()=>Overworld.teleport({map:"SC_KC",x:7,y:8,facing:"up"}));
    assert(await s.eval(()=>Overworld.debugPeople().people.some(p=>p[3]==="rd_kaiba")));
    await s.eval(()=>Overworld.teleport({map:"RD_07",x:5,y:5,facing:"up"}));await idle();
    assert(await s.eval(()=>Overworld.debugPeople().people.some(p=>p[3]==="rd_grandpa")));
    const enterShop=async()=>{
      await s.eval(()=>Overworld.teleport({map:"RD_06",x:8,y:5,facing:"up"}));
      await s.walk("up",1);
      await s.page.waitForFunction(()=>Overworld.position().map==="RD_07");
    };
    await s.eval(()=>Screen.setCharDelay(1));
    await enterShop();
    await until(()=>Overworld.position().map==="RD_KameTV" && document.querySelector("#textbox").textContent.includes("Here goes"));
    assert(await s.eval(()=>Overworld.personPosition("rd_grandpa")&&Overworld.personPosition("rd_yugi")));
    await s.shot("back-room");
    await until(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("Summoned Skull, attack"));
    await s.wait(450);await s.shot("videotape");
    await until(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("You lose"));
    await until(()=>!!document.querySelector(".tape-soul"));
    await s.wait(450);await s.shot("soul");
    await until(()=>Game.player.flags.duelSolomonSoulTaken && Overworld.idle());
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    await enterShop();await idle();
    assert((await s.player()).flags.duelSolomonSoulTaken);
    assert.deepEqual(await s.eval(()=>Overworld.debugPeople().people.map(p=>p[3])),["rd_person_080"]);
    console.log("Kaiba, finals, invitation, Pegasus duel and saved shop state passed");
  }catch(e){await s.shot("failure");console.error(s.errors,e);process.exitCode=1;}
  finally {await s.close();}
})();
