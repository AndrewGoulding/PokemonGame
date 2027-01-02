"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelSolomonHome:true,duelSolomonSoulTaken:true,duelKingdomArrived:true,
      duelKingdom:{chips:4,wins:{weevil:true,mai:true},visited:{DK_Beach:true}}});
    DuelClub.prepare(p.realms);
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.decks[0].main=deck;
  },{map:"DK_Beach",x:10,y:8,facing:"up"},{out:"/tmp/kingdom-scenes"});
  try{
    await s.boot();
    const observe=()=>s.eval(()=>{
      Screen.setCharDelay(1);
      window.duels=[];window.scenes=[];
      new MutationObserver(list=>{
        for(const m of list)for(const el of m.addedNodes)if(el.dataset?.duel)scenes.push(el.dataset.duel);
      }).observe(document.querySelector(".screen"),{childList:true});
      DuelScreen.open=async({foe})=>{duels.push(foe.name);return {winner:window.lose?1:0};};
      CardShop.results=async()=>{};
    });
    await observe();
    const shots=new Set();
    async function challenge(map,x,y){
      await s.eval(loc=>Overworld.teleport(loc),{map,x,y,facing:"up"});
      const before=await s.eval(()=>duels.length);
      await s.press("z");
      for(let i=0;i<190;i++){
        const state=await s.eval(()=>({idle:Overworld.idle(),scene:document.querySelector(".kingdom-duel")?.dataset.duel,
          disks:!!document.querySelector('canvas[aria-label="Rabid Horseman"]'),
          zombies:!!document.querySelector('canvas[aria-label="Shield & Sword"]'),
          panik:!!document.querySelector('canvas[aria-label="Castle of Dark Illusions"]'),
          glove:!!document.querySelector('canvas[aria-label="Man-Eating Plant"]'),
          mako:!!document.querySelector('canvas[aria-label="Kairyu-Shin"]'),
          advice:!!document.querySelector('canvas[aria-label="Tornado Wall"]'),
          cards:document.querySelectorAll(".duel-speech canvas").length}));
        if(state.idle)break;
        if(state.disks && !shots.has("disks")){
          assert.equal(await s.eval(()=>Overworld.position().map),"DK_DiskField");
          for(const id of ["rd_joey","rd_kaiba"])assert(await s.eval(id=>Overworld.personPosition(id),id));
          shots.add("disks");await s.shot("disks");
        }
        if(state.zombies && !shots.has("bonz")){
          assert(await s.eval(()=>Overworld.personPosition("rd_joey")));
          shots.add("bonz");await s.shot("bonz");
        }
        if(state.mako && !shots.has("mako")){
          shots.add("mako");
          assert(await s.eval(()=>Overworld.personPosition("sc_person_20")));
          assert(await s.eval(()=>Overworld.personPosition("rd_yugi")));
          await s.wait(260);await s.shot("mako");
        }
        if(state.panik && !shots.has("panik")){
          assert.equal(await s.eval(()=>Overworld.position().map),"DK_Clearing");
          for(const id of ["rd_mai","rd_person_030"])assert(await s.eval(id=>Overworld.personPosition(id),id));
          shots.add("panik");await s.wait(300);await s.shot("panik");
        }
        if(state.glove && !shots.has("glove")){
          assert.equal(await s.eval(()=>Overworld.position().map),"DK_Beach");
          for(const id of ["rd_yugi","rd_person_055","sc_person_20"])
            assert(await s.eval(id=>Overworld.personPosition(id),id));
          assert(!state.scene);
          shots.add("glove");await s.wait(300);await s.shot("glove");
        }
        if(state.advice)shots.add("advice");
        if(state.scene && state.cards && !shots.has(state.scene)){
          shots.add(state.scene);await s.wait(280);await s.shot(state.scene);
        }
        await s.press("z",70);
      }
      assert(await s.eval(()=>Overworld.idle()));
      assert.equal(await s.eval(()=>duels.length),before+1);
    }
    await s.eval(()=>{window.lose=true;});
    await challenge("DK_Beach",10,8);
    assert(shots.has("mako") && shots.has("advice"));
    assert((await s.player()).flags.duelKingdom.makoDuelSeen);
    assert(!shots.has("glove"));
    shots.clear();
    assert.deepEqual(await s.eval(()=>scenes),[]);
    await s.eval(()=>{window.lose=false;});
    await challenge("DK_Beach",10,8);
    assert(!shots.has("mako"));
    assert(shots.has("glove"));
    assert.deepEqual(await s.eval(()=>scenes),[]);
    for(const id of ["rd_yugi","rd_person_055"])assert(!await s.eval(id=>Overworld.personPosition(id),id));
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();await observe();
    await s.eval(()=>Overworld.teleport({map:"DK_Arena146",x:4,y:6,facing:"up"}));
    const gang=["rd_yugi","rd_joey","rd_tea","sc_person_49"];
    for(let i=0;i<150 && !await s.eval(()=>GbaMenus.showing==="yesno");i++){
      await s.press("z",80);
      if(!shots.has("arena146") && await s.eval(()=>!!document.querySelector('canvas[aria-label="Blue-Eyes White Dragon"]'))){
        for(const id of [...gang,"rd_kaiba"])assert(await s.eval(id=>Overworld.personPosition(id),id));
        shots.add("arena146");await s.wait(300);await s.shot("arena146");
      }
    }
    assert(shots.has("arena146"));
    assert.equal(await s.eval(()=>GbaMenus.showing),"yesno");
    await s.press("x");await s.page.waitForFunction(()=>Overworld.idle());
    for(const id of gang)assert(!await s.eval(id=>Overworld.personPosition(id),id));
    assert(await s.eval(()=>Overworld.debugPeople().people.some(p=>p[3]==="rd_rare_hunter")));
    assert.equal(await s.eval(()=>duels.length),0);
    assert.equal((await s.player()).flags.duelKingdom.chips,5);
    assert((await s.player()).flags.duelKingdom.phantomDuelSeen);
    await challenge("DK_Arena146",4,6);
    assert.equal(await s.eval(()=>duels.at(-1)),"Impostor");
    assert.equal((await s.player()).flags.duelKingdom.chips,6);
    await challenge("DK_Ridge",8,7);
    await s.eval(()=>Overworld.teleport({map:"DK_Woods",x:7,y:6,facing:"up"}));
    const present=()=>s.eval(()=>Overworld.debugPeople().people.map(p=>p[3]));
    const party=await present();
    for(const sprite of ["rd_yugi","rd_tea","rd_joey","sc_person_49"])assert(party.includes(sprite),sprite);
    assert(!party.includes("rd_mai"));
    await s.shot("camp");
    for(let i=0;i<6 && await s.eval(()=>Overworld.position().y<9);i++)await s.walk("down",1);
    await s.page.waitForSelector(".kingdom-map",{timeout:5000});
    await s.press("x");
    await s.page.waitForFunction(()=>Overworld.idle());
    await challenge("DK_Woods",11,6);
    assert(!(await present()).includes("rd_mai"));
    assert(shots.has("panik"));
    assert.equal(await s.eval(()=>Overworld.position().map),"DK_Woods");
    assert(!(await present()).includes("rd_person_030"));
    await s.eval(()=>Overworld.teleport({map:"DK_Woods",x:8,y:3,facing:"up"}));
    await s.walk("up",1);
    for(let i=0;i<150 && !await s.eval(()=>GbaMenus.showing==="yesno");i++){
      if(!shots.has("yugi-panik") && await s.eval(()=>!!document.querySelector('canvas[aria-label="Catapult Turtle"]'))){
        assert(await s.eval(()=>Overworld.personPosition("rd_yugi")));
        shots.add("yugi-panik");await s.shot("yugi-panik");
      }
      await s.press("z",80);
    }
    assert(shots.has("yugi-panik"));
    assert.equal(await s.eval(()=>GbaMenus.showing),"yesno");
    await s.press("x");await s.page.waitForFunction(()=>Overworld.idle());
    assert((await s.player()).flags.duelKingdom.panikDuelSeen);
    assert.equal((await s.player()).flags.duelKingdom.chips,8);
    assert(!(await present()).includes("rd_yugi"));
    assert((await present()).includes("rd_person_030"));
    await s.shot("clearing");
    for(let i=0;i<3 && await s.eval(()=>Overworld.position().map==="DK_Clearing" && Overworld.position().y<9);i++)await s.walk("down",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="DK_Woods" && Overworld.idle(),null,{timeout:6000});
    await challenge("DK_Clearing",4,5);
    assert.equal(await s.eval(()=>Overworld.position().map),"DK_Woods");
    assert(shots.has("disks"));
    assert((await present()).includes("rd_mai"));
    await s.shot("return-chips");
    assert.equal((await s.player()).flags.duelKingdom.chips,9);
    await challenge("DK_Cave",4,7);
    assert(shots.has("bonz"));
    assert((await s.player()).flags.duelKingdom.bonzDuelSeen);
    assert(!(await present()).includes("rd_person_023"));
    await s.eval(()=>Overworld.teleport({map:"DK_Cave",x:10,y:4,facing:"up"}));
    await s.walk("up",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="DK_Labyrinth",null,{timeout:7000});
    for(let i=0;i<55 && !await s.eval(()=>Overworld.idle());i++)await s.press("z",90);
    assert((await present()).includes("rd_person_023"));
    await s.shot("maze");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Beach and forest cutaways passed, including loss, retry and reload.");
  }catch(e){await s.shot("failure");throw e;}finally{await s.close();}
})();
