"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const E=RescueFloor,A=RescueAI;
// Expected tiles and final RNG states from running B24E 0x8083660 in Unicorn.
// The tile and leader accessors point to the same synthetic boards as below.
const cases=[
  [[422,799445724],[268,3728685304],[60,998255648]],
  [[795,1134826466],[569,1722166686],[514,2759103110]],
  [[548,2347003896],[963,3510479956],[177,2367044860]],
  [[-1,3057094187],[-1,3466905943],[-1,966562015]]
];
for(const [t,row] of cases.entries()){
  const f={tiles:[],rooms:[],objects:{},loot:{},traps:{}};
  for(let k=0;k<1792;k++){
    const x=k%56,y=Math.floor(k/56);
    f.rooms[k]=Number(t!==2&&k%7!==0);
    f.tiles[k]=t===0||t===1&&x>=6&&x<=14&&y>=6&&y<=14||t===2?f.rooms[k]?1:2:0;
    if(k%11===0)f.objects[k]="Kecleon";
    if(k%13===0)f.traps[k]=0;
  }
  for(const [i,seed] of [1,98765,123456789].entries()){
    const r={guardSeed:seed,board:{allies:[],foes:[]}};
    assert.deepEqual([E.guardTile(f,r,{x:10,y:10}),r.guardSeed],row[i]);
  }
}
const stats=RescueProgress.stats("Kecleon",90);
assert.deepEqual([stats.hp,stats.atk,stats.spAtk,stats.def,stats.spDef],[195,96,93,77,71]);
for(const speed of [-1,0,1])assert.equal(A.schedule([{guard:true,fx:{speed}}],1).length,2+speed);
const r={board:{foes:Array.from({length:15},()=>({name:"Kecleon"})),allies:[]},turns:5,guardTurn:5,thief:true};
assert(E.guardSpace({},r));
assert(!E.guardSpace({},r,{hp:1,name:"Kecleon"}));
r.board.foes[0].name="Onix";
assert(!E.guardSpace({},r));
E.reinforce({run:r},{params:{initial_enemy_density:0}},{});
assert.equal(r.guardTurn,6);
r.zone=21;r.turns++;
E.reinforce({run:r},{objects:{1:"Deoxys Attack"}},{});
assert.equal(r.guardTurn,7);
console.log("Guard placement, stats, body slots and exceptions passed");
