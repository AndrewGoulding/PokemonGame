"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const {readPng}=require("../tools/lib/png");
const items=KalosFashion.allItems();
const skirt=items.find(i=>i.category==="pants"&&/Skirt/.test(i.name));
for(const race of Object.keys(REALM_RACES)){
  const {rgba}=readPng("assets/characters/portraits_64x96/"+race+".png");
  const render=outfit=>KalosFashionArt.paint(new Uint8ClampedArray(rgba),64,96,outfit,"front",null,race);
  // Socks are visible below a short hem. Compare against the same skirt alone.
  const base=render({pants:skirt.id});
  for(const item of items){
    const socks=item.category==="socks";
    const outfit=socks?{pants:skirt.id,socks:item.id}:{[item.category]:item.id};
    const original=socks?base:rgba;
    assert(render(outfit).some((v,i)=>v!==original[i]),race+" missing "+item.id);
  }
}
console.log(items.length+" garments and accessories rendered on each playable race.");
