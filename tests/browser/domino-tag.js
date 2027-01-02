"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelSolomonHome:true,duelSolomonSoulTaken:true,duelKingdomArrived:true,duelFinalsSeen:true,
      duelKingdom:{chips:10,wins:{weevil:true,mai:true,mako:true,phantom:true,rex:true,bakura:true,panik:true,bonz:true},met:{para:true,dox:true}}});
    DuelClub.prepare(p.realms);
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.decks[0].main=deck;
  },{map:"DK_Labyrinth",x:5,y:4,facing:"up"},{out:"/tmp/tag"});
  const until=async fn=>{
    for(let i=0;i<90;i++){
      if(await s.eval(fn))return;
      if(s.errors.some(e=>e.includes("Error:")))break;
      await s.press("z",70);
    }
    throw Error(JSON.stringify(await s.eval(()=>[Overworld.position(),GbaMenus.showing,Overworld.debugPeople().people,document.body.innerText])));
  };
  const idle=()=>until(()=>Overworld.idle());
  const place=(map,x,y)=>s.eval(loc=>Overworld.teleport(loc),{map,x,y,facing:"up"});
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);window.matches=[];
      DuelScreen.open=async({foe,tag})=>{
        matches.push([foe,...tag].map(seat=>[seat.name,DuelClub.mainCount(seat.deck)]));
        return {winner:0};
      };
      CardShop.results=async()=>{};
    });
    async function choose(){
      await s.press("z");
      if(!await s.eval(()=>Game.player.flags.duelKingdom.scenes?.labyrinth))await until(()=>GbaMenus.showing==="yesno");
      else await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:7000});
      await s.press("z");
      await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:7000});
    }
    await s.shot("labyrinth");
    await choose();
    await s.press("x");await idle();
    assert.equal(await s.eval(()=>matches.length),0);
    await choose();
    await s.press("ArrowDown");await s.press("ArrowDown");await s.press("z");
    await idle();
    assert.deepEqual(await s.eval(()=>matches[0]),[["Para",40],["Yugi",40],["Dox",40]]);
    assert(await s.eval(()=>Game.player.flags.duelKingdom.wins.para && Game.player.flags.duelKingdom.wins.dox));
    await place("DK_Labyrinth",9,4);
    await s.press("z");await idle();
    assert.equal(await s.eval(()=>matches.length),1);
    assert.equal(await s.eval(()=>Game.player.flags.duelKingdom.chips),10);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.close();}
})();
