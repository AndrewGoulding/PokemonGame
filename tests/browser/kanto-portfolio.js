"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
async function check(map,x,y,facing="up",pc=false){
  const s=await T.start(p=>{
    p.money=Player.MAX_MONEY;
    Object.assign(p.flags,{gameClear:true,TRAINER_BOSS_GIOVANNI_2:true,museumTicket:true,ssAnneDeparted:true,barterXp:Barter.LEVELS[90]});
    if(pc){
      CeladonRestaurant.buy(p);
      for(const b of CeladonBusinesses.properties){
        assert(CeladonBusinesses.buy(p,b));
        p.flags[b.flag].pending=999999999;
      }
    }
  },{map,x,y,facing});
  try{
    await s.boot();
    await s.eval(()=>{
      for(const key of ["listMenu","multichoice"]){
        const menu=GbaMenus[key];
        GbaMenus[key]=(canvas,opts)=>{
          window.choices=opts.items;
          window.menuCount=(window.menuCount||0)+1;
          return menu(canvas,opts);
        };
      }
    });
    const until=async fn=>{
      for(let i=0;i<45;i++){
        if(await s.eval(fn))return;
        await s.press("z",100);
        await s.wait(120);
      }
      assert.fail(JSON.stringify([map,s.errors,await s.eval(()=>window.choices)]));
    };
    if(pc){
      await until(()=>window.choices?.includes("Business Portfolio"));
      const count=await s.eval(()=>choices.indexOf("Business Portfolio"));
      for(let i=0;i<count;i++)await s.press("ArrowDown");
      await until(()=>window.choices?.includes("S.S. Anne"));
      await s.shot("kanto-portfolio");
      assert.equal(await s.eval(()=>choices.length),8);
    }else{
      await until(()=>window.choices?.includes("Investments"));
      await s.shot(map+"-business");
      if(map==="VermilionCity"){
        const before=await s.eval(()=>{
          const p=Game.player;
          p.flags.ssAnneBusiness.steps=999;
          CeladonBusinesses.step(p);
          window.menuCount=0;
          return {money:p.money,ready:p.flags.ssAnneBusiness.pending,xp:Barter.xp(p)};
        });
        await until(()=>window.menuCount>0);
        const p=await s.player();
        assert.equal(p.money,before.money+before.ready);
        assert.equal(p.flags.barterXp,before.xp+Math.floor(before.ready/100));
        await s.presses("ArrowDown",3);
        await until(()=>window.choices.includes("Board ship"));
        await until(()=>Overworld.position().map==="SSAnne_Exterior");
        await s.wait(1200);
        await s.shot("ss-anne-return");
        // The gangway is a directional warp activated by walking off the last tile.
        await s.walk("down",10);
        await s.wait(1600);
        assert.equal(await s.eval(()=>Overworld.position().map),"SSAnne_1F_Corridor");
      }
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log(map,"passed");
  }finally{await s.close();}
}
(async()=>{
  await check("ViridianCity_PokemonCenter_1F",11,2,"up",true);
  await check("CeladonCity_Hotel",5,6);
  await check("SilphCo_1F",3,9);
  await check("PewterCity_Museum_1F",14,5,"right");
  await check("VermilionCity",31,31);
})().catch(e=>{console.error(e);process.exitCode=1;});
