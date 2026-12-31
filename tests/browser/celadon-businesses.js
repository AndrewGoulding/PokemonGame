"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
async function check(map,x,y,key){
  const s=await T.start(p=>{
    p.money=500000;
    p.flags.gameClear=true;
    p.flags.barterXp=Mining.LEVELS[29];
    if(!key){
      p.flags.gotCoinCase=true;
      p.flags.coins=100;
      p.flags.celadonGameCorner={steps:0,pending:0,profits:0,roulette:true,blackjack:true};
    }
  },{map,x,y,facing:"up"});
  try{
    await s.boot();
    await s.eval(()=>{
      const menu=GbaMenus.multichoice;
      GbaMenus.multichoice=(canvas,opts)=>{
        window.choices=opts.items;
        return menu(canvas,opts);
      };
    });
    const until=async fn=>{
      for(let i=0;i<45;i++){
        if(await s.eval(fn))return;
        await s.press("z",90);
      }
      assert.fail(JSON.stringify([map,s.errors,await s.eval(()=>window.choices)]));
    };
    assert(!await s.eval(()=>WORLD_MAPS.SaffronCity_Mart.people.some(n=>n.localId==="LOCALID_SAFFRON_BALL_CLERK")));
    if(!key){
      await s.shot("celadon-roulette");
      assert(await s.eval(()=>Overworld.people().some(n=>n.def.script==="Game_EventScript_BlackjackDealer")));
      assert(!await s.eval(()=>Overworld.people().some(n=>n.def.script==="Game_EventScript_PokerDealer")));
      await until(()=>Game.player.flags.coins!==100);
      assert([90,110].includes((await s.player()).flags.coins));
    }else{
      await until(()=>window.choices?.includes("Investments"));
      await s.press("ArrowDown");
      await until(()=>window.choices?.includes("Back"));
      await s.shot(key+"-investments");
      await until(()=>Game.player.flags.celadonStore?.tier===1||Game.player.flags.celadonGameCorner?.mahjong);
      assert.equal((await s.player()).money,key==="celadonStore"?275000:300000);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log(map,"passed");
  }finally{await s.close();}
}
(async()=>{
  await check("CeladonCity_DepartmentStore_1F",6,12,"celadonStore");
  await check("CeladonCity_GameCorner",4,4,"celadonGameCorner");
  await check("CeladonCity_GameCorner_CardRoom",4,10);
})().catch(e=>{console.error(e);process.exitCode=1;});
