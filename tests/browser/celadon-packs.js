"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.celadonStore={tier:6,steps:0,profits:0,pending:0};
    p.money=160000;
  },{map:"CeladonCity_DepartmentStore_1F",x:6,y:12,facing:"up"});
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
      for(let i=0;i<32;i++){
        if(await s.eval(fn))return;
        await s.press("z",100);
      }
      assert.fail(JSON.stringify([await s.eval(()=>window.choices),s.errors.slice(-3)]));
    };
    await until(()=>window.choices?.includes("Investments"));
    await s.press("ArrowDown");
    await until(()=>window.choices?.includes("Back"));
    await s.shot("card-investment");
    await until(()=>Game.player.flags.celadonStore.tier===7);
    await until(()=>window.choices.includes("Investments"));
    await s.press("x",400);
    await s.eval(()=>{window.choices=[];Overworld.teleport({map:"CeladonCity_DepartmentStore_2F",x:3,y:8,facing:"left"});});
    await s.wait(900);
    await until(()=>window.choices.includes("Pokémon Cards"));
    await s.press("ArrowDown");
    await until(()=>window.choices.some(x=>x.startsWith("Jungle")));
    await s.press("ArrowDown");
    await until(()=>document.querySelector("#overlay-full").dataset.printing?.startsWith("base2-"));
    await s.shot("card-pulls");
    const p=await s.player();
    assert.equal(p.money,9000);
    assert.equal(Object.keys(p.flags.pokemonCards).length,11);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.deepEqual((await s.player()).flags.pokemonCards,p.flags.pokemonCards);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Celadon investment, 2F counter, pack results and reload passed.");
  }catch(e){await s.shot("card-shop-error");throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
