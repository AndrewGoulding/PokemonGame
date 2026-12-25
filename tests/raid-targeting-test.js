"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();

// A boss attack resolves against one defender even for moves that spread in doubles.
for(const move of ["Earthquake","Surf","Rock Slide"]){
  for(const bonus of [false,true]){
    const set=()=>({species:"Mew",level:80,moves:["Splash"]});
    const b=new Battle({seed:42,raid:5,wild:true,
      raidAllies:["A","B","C"].map(trainer=>({trainer,set:set()})),
      p1:{name:"Player",team:[set()]},
      p2:{name:"Boss",team:[{species:"Shuckle",level:40,moves:[move],raidHp:50}]}});
    b.start();
    const party=[b.sides.p1.active,...b.raidAllies],boss=b.sides.p2.active;
    const defender=party[bonus?3:1];
    b.raidTarget=()=>defender;
    if(bonus){
      b.random=()=>.1;
      b.raidAct(boss);
    }else{
      for(const side of ["p1","p2"])assert(b.choose(side,{type:"move",move:0}).ok);
    }
    assert.deepEqual(party.filter(m=>m.hp<m.maxhp).map(m=>m.ident),[defender.ident],move);
    assert.deepEqual(b.events.filter(e=>e[0]==="move"&&e[1]===boss.ident).map(e=>e[3]),[defender.ident]);
  }
}
console.log("Single-defender raid attacks passed for ordinary and bonus turns.");
