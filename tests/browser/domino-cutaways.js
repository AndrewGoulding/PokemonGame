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
          glove:!!document.querySelector('canvas[aria-label="Man-Eating Plant"]'),
          mako:!!document.querySelector('canvas[aria-label="Kairyu-Shin"]'),
          advice:!!document.querySelector('canvas[aria-label="Tornado Wall"]'),
          cards:document.querySelectorAll(".duel-speech canvas").length}));
        if(state.idle)break;
        if(state.mako && !shots.has("mako")){
          shots.add("mako");
          assert(await s.eval(()=>Overworld.personPosition("sc_person_20")));
          assert(await s.eval(()=>Overworld.personPosition("rd_yugi")));
          await s.wait(260);await s.shot("mako");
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
    await challenge("DK_Arena146",4,6);
    assert.equal(await s.eval(()=>duels.at(-1)),"Kaiba");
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
    await challenge("DK_Woods",4,5);
    assert.deepEqual(await s.eval(()=>scenes),["disks"]);
    assert((await present()).includes("rd_mai"));
    await s.shot("return-chips");
    assert.equal((await s.player()).flags.duelKingdom.chips,9);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Beach and forest cutaways passed, including loss, retry and reload.");
  }catch(e){await s.shot("failure");throw e;}finally{await s.close();}
})();
