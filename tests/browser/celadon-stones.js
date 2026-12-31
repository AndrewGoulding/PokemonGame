"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.flags.gameClear=true;p.flags.celadonStore={tier:2,steps:0,pending:0,profits:0};},{map:"CeladonCity_DepartmentStore_4F",x:3,y:11,facing:"down"});
  try{
    await s.boot();
    await s.eval(()=>{
      const stock=Bag.martStock;
      Bag.martStock=items=>(window.offers=stock(items));
    });
    for(let i=0;i<30&&!await s.eval(()=>!!window.offers);i++)await s.press("z",80);
    const offers=await s.eval(()=>window.offers);
    assert(offers,JSON.stringify(s.errors));
    for(const stone of ["fire","water","leaf","thunder","moon","sun","shiny","dusk","dawn","ice"]){
      assert.equal(offers.find(o=>o.item===stone+"-stone")?.price,2100,stone);
    }
    assert(offers.some(o=>o.item==="poke-doll"));
    console.log("Celadon 4F offers all ten evolution stones and the Poké Doll.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
