"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const {names,sample,result,stats,hero}=RescueQuiz;
assert.equal(names.length,16);
for(let i=0;i<100;i++){
  const questions=sample();
  assert.equal(new Set(questions).size,8);
  for(const [, ...answers] of questions)for(const answer of answers){
    for(const gender of [0,1])assert(names.includes(result([answer],gender).name));
  }
}
assert.equal(result([["","Hardy","Hasty"]],0).name,"Charmander");
assert.equal(result([["","Hardy","Hasty"]],1).name,"Pikachu");
assert.equal(hero(Rescue.load({hero:"invalid"})),"Bulbasaur");
for(const name of names){
  const s=Rescue.load({hero:name});
  Rescue.begin(s);
  const [hp,attack,move]=stats(s);
  assert.equal(s.run.hp,hp);
  assert(move);
  assert.equal(Rescue.strike(s,"Exeggcute",12,false),12-7-attack);
  assert.deepEqual(Rescue.load(s),s);
}
// Drive the choices without drawing the browser menu.
global.Image=class {};
require("../ui/rescue");
(async()=>{
  const s={hero:"Pikachu"};
  assert.equal(await RescueScreen.quiz(s,async()=>-1),false);
  assert.equal(s.hero,"Pikachu");
  let match;
  assert(await RescueScreen.quiz(s,async(q,x,y,choices)=>{
    if(choices[1]==="Pick another")match=choices[0].slice(5);
    return 0;
  }));
  assert.equal(s.hero,match);
  let backedOut=false;
  assert(await RescueScreen.quiz(s,async(q,x,y,choices)=>{
    if(choices[1]==="Pick another")return 1;
    if(choices===names){
      if(backedOut)return 15;
      backedOut=true;return -1;
    }
    return 0;
  }));
  assert.equal(s.hero,"Skitty");
  console.log("Personality results, all 16 starters, cancel, accept and override passed.");
})();
