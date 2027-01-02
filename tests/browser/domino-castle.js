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
  const shots=new Set();
  const until=async fn=>{
    for(let i=0;i<350;i++){
      const scene=await s.eval(()=>{
        const map=Overworld.position().map;
        if(document.querySelector(".kingdom-duel"))return "overlay";
        if(document.querySelector(".castle-bracket"))return "round-"+document.querySelector(".castle-bracket").dataset.round;
        if(map==="DK_Study"&&Overworld.personPosition("sc_yami_bakura")?.x===6&&Overworld.personPosition("rd_person_031"))return "theft";
        if(!document.querySelector(".duel-speech"))return;
        if(map==="DK_Study"&&Overworld.personPosition("rd_person_055"))return "rescue";
        if(map==="DK_Study"&&Overworld.personPosition("rd_yugi"))return "shadi";
        if(map==="DK_Gate"&&Overworld.personPosition("rd_kaiba")&&Overworld.personPosition("rd_joey"))return "steps";
        if(map==="DK_Gate"&&Overworld.personPosition("rd_mai")&&Overworld.personPosition("rd_tea"))return "friendship";
        if(map==="DK_Hall"&&Overworld.personPosition("rd_kaiba")&&Overworld.personPosition("rd_person_031"))return "creator";
        if(map==="DK_Study"&&Overworld.personPosition("sc_yami_bakura")&&Overworld.personPosition("rd_person_031"))return Overworld.personPosition("rd_tea")?"night":"eye";
        if(map==="DK_Hall"&&Overworld.personPosition("dk_keith"))return "keith";
      });
      assert.notEqual(scene,"overlay");
      if(scene&&!shots.has(scene)){
        shots.add(scene);
        await s.wait(scene.startsWith("round-")||scene==="theft"?1050:350);await s.shot(scene);
      }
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
      Screen.setCharDelay(1);window.matches=[];window.rounds=[];
      new MutationObserver(list=>{
        for(const m of list)for(const el of m.addedNodes)if(el.dataset?.round)rounds.push([+el.dataset.round,el.dataset.winner]);
      }).observe(document.querySelector(".screen"),{childList:true});
      DuelScreen.open=async({foe})=>{matches.push(foe.name);return {winner:window.lose?1:0};};
      CardShop.results=async()=>{};
    });
    async function checkCity(home){
      for(const [map,ids] of [["DH_02",[12,13,14,15].map(i=>"LOCALID_DOMINO_HIGH_"+i)],["SC_KC",["rd_kaiba"]],["SC_40",["rd_mokuba"]]]){
        await place(map,5,5);
        const actors=await s.eval(()=>Overworld.debugPeople().people.map(p=>p[0]));
        for(const id of ids)assert.equal(actors.includes(id),home,id);
      }
    }

    await s.walk("down",1);await travel(["Right"],"DK_Beach");
    assert.equal((await s.player()).flags.duelKingdom.chips,10);
    await checkCity(false);
    await place("DK_Beach",7,8);await s.walk("down",1);await travel(["Left","Left","Left","Up"],"DK_Gate");
    await place("DK_Gate",7,5);await challenge("Seto Kaiba");
    await place("DK_Gate",7,8);await s.walk("down",1);await travel(["Right","Up"],"DK_Hall");
    await place("DK_Hall",7,6);
    await s.eval(()=>{window.lose=true;});await challenge("Mai Valentine");
    assert.equal((await s.player()).location.map,"RD_40");
    assert.equal((await s.player()).flags.duelKingdom.stage,1);
    assert.equal((await s.player()).flags.duelKingdom.chips,10);
    await s.eval(()=>{window.lose=false;});await place("DK_Hall",7,6);
    for(const who of ["Mai Valentine","Bandit Keith","Joey"])await challenge(who);
    await place("DK_Hall",7,8);await s.walk("down",1);await travel(["Left"],"DK_Throne");
    await place("DK_Throne",7,6);await challenge("Maximillion Pegasus");
    for(const id of ["friendship","creator","eye","keith","theft","shadi","steps","rescue","night"])assert(shots.has(id),id);
    assert.deepEqual(await s.eval(()=>rounds),[[1,"Mai"],[1,"RED"],[2,"RED"],[3,"RED"]]);
    assert(!await s.eval(()=>!!document.querySelector(".castle-bracket")));
    assert((await s.player()).flags.duelKingdomCleared);
    assert.equal((await s.player()).location.map,"RD_07");
    assert(await s.eval(()=>Overworld.debugPeople().people.some(p=>p[3]==="rd_grandpa")));
    await checkCity(true);
    assert.deepEqual(Object.keys((await s.player()).flags.duelKingdom.scenes).sort(),["joey","keith","mai","night","steps"]);
    for(const [x,name] of [[6,"Weevil Underwood"],[12,"Rex Raptor"]]){
      await place("SC_Reception",x,9);
      await s.shot("reception");
      await challenge(name);
    }
    await place("SC_57",5,5);
    assert(await s.eval(()=>!Overworld.personPosition("rd_rex") && !Overworld.personPosition("rd_weevil")));
    assert.equal((await s.player()).flags.duelKingdom.chips,10);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert((await s.player()).flags.duelKingdomCleared);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Island travel, qualification, castle, rescue, arena departure and save passed.");
  }catch(e){await s.shot("failure");console.error(s.errors);throw e;}
  finally {await s.close();}
})();
