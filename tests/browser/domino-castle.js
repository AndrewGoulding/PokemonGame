"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelSolomonHome:true,duelSolomonSoulTaken:true,duelKingdomArrived:true,duelFinalsSeen:true,
      duelKingdom:{chips:10,wins:{mako:true,phantom:true,bakura:true,weevil:true,mai:true,rex:true,panik:true,bonz:true,para:true,dox:true}}});
    DuelClub.prepare(p.realms);
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.decks[0].main=deck;
  },{map:"RD_40",x:7,y:8,facing:"up"},{out:"/tmp/castle"});
  const until=async fn=>{
    for(let i=0;i<90;i++){
      if(await s.eval(fn))return;
      if(s.errors.some(e=>e.includes("Error:")))break;
      await s.press("z",70);await s.wait(120);
    }
    throw Error(JSON.stringify(await s.eval(()=>[Overworld.position(),GbaMenus.showing,Overworld.debugPeople().people,document.body.innerText])));
  };
  const idle=()=>until(()=>Overworld.idle());
  const place=(map,x,y)=>s.eval(loc=>Overworld.teleport(loc),{map,x,y,facing:"up"});
  async function travel(dirs,map){
    await s.page.waitForSelector(".kingdom-map");
    for(const dir of dirs)await s.press("Arrow"+dir);
    await s.press("z");
    await s.page.waitForFunction(m=>Overworld.position().map===m,map,{timeout:7000});
    await idle();await s.shot(map);
  }
  async function challenge(name){
    await s.press("z");await until(()=>GbaMenus.showing==="yesno");
    await s.press("z");await idle();
    assert.equal(await s.eval(()=>matches.at(-1)),name);
  }
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);window.matches=[];window.cutaways=[];
      new MutationObserver(list=>{
        for(const m of list)for(const el of m.addedNodes)if(el.dataset?.duel)cutaways.push(el.dataset.duel);
      }).observe(document.querySelector(".screen"),{childList:true});
      DuelScreen.open=async({foe})=>{matches.push(foe.name);return {winner:window.lose?1:0};};
      CardShop.results=async()=>{};
    });
    async function checkCity(home){
      for(const [map,ids] of [["DH_02",[12,13,14,15].map(i=>"LOCALID_DOMINO_HIGH_"+i)],["SC_57",["rd_weevil","rd_rex"]],["SC_KC",["rd_kaiba"]],["SC_40",["rd_mokuba"]]]){
        await place(map,5,5);
        const actors=await s.eval(()=>Overworld.debugPeople().people.map(p=>p[0]));
        for(const id of ids)assert.equal(actors.includes(id),home,id);
      }
    }

    await s.walk("down",1);await travel(["Right"],"DK_Beach");
    assert.equal((await s.player()).flags.duelKingdom.chips,10);
    await checkCity(false);
    await place("DK_Beach",7,8);await s.walk("down",1);await travel(["Left","Up","Up"],"DK_Gate");
    await place("DK_Gate",7,5);await challenge("Seto Kaiba");
    await place("DK_Gate",7,8);await s.walk("down",1);await travel(["Right"],"DK_Hall");
    await place("DK_Hall",7,6);
    await s.eval(()=>{window.lose=true;});await challenge("Mai Valentine");
    assert.equal((await s.player()).location.map,"RD_40");
    assert.equal((await s.player()).flags.duelKingdom.stage,1);
    assert.equal((await s.player()).flags.duelKingdom.chips,10);
    await s.eval(()=>{window.lose=false;});await place("DK_Hall",7,6);
    for(const who of ["Mai Valentine","Bandit Keith","Joey"])await challenge(who);
    await place("DK_Hall",7,8);await s.walk("down",1);await travel(["Left"],"DK_Throne");
    await place("DK_Throne",7,6);await challenge("Maximillion Pegasus");
    assert.deepEqual(await s.eval(()=>cutaways),["friendship","creator","eye"]);
    assert((await s.player()).flags.duelKingdomCleared);
    assert.equal((await s.player()).location.map,"RD_07");
    assert(await s.eval(()=>Overworld.debugPeople().people.some(p=>p[3]==="rd_grandpa")));
    await checkCity(true);
    await place("SC_57",5,5);await challenge("Weevil Underwood");
    await place("SC_57",9,5);await challenge("Rex Raptor");
    assert.equal((await s.player()).flags.duelKingdom.chips,10);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert((await s.player()).flags.duelKingdomCleared);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Island travel, qualification, castle, rescue, arena practice and save passed.");
  }catch(e){await s.shot("failure");console.error(s.errors);throw e;}
  finally {await s.close();}
})();
