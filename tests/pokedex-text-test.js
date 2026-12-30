"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/gba-menus");
const s=GbaMenus.Surface();
const numbers=new Set(Object.values(DEX).map(d=>d.id).filter(id=>id<10000));
assert.equal(numbers.size,1025);
for(const id of numbers){
  const t=POKEDEX_TEXT[id];
  assert(t?.category&&t.description?.trim(),"Missing entry "+id);
  if(id<=386)continue;
  assert(s.textWidth(t.category+" Pokémon","small")<=128,id+" category");
  const lines=t.description.split("\n");
  assert(lines.length<=3&&lines.every(line=>s.textWidth(line)<=220),id+" description");
}
assert.equal(POKEDEX_TEXT[700].category,"Intertwining");
assert.equal(POKEDEX_TEXT[979].category,"Rage Monkey");
const p=Player.create("RED");
Player.markCaught(p,"Marowak-Alola");
assert.equal(Player.dexNumber("Marowak-Alola"),105);
assert.equal(Player.dexCount(p,"caught",true),1);
Player.markCaught(p,"Marowak");
assert.equal(Player.dexCount(p,"caught"),1);
assert.equal(Player.dexNumber("Deoxys-Attack"),386);
console.log("1,025 entries, late-generation text widths and alternate form counts passed.");
