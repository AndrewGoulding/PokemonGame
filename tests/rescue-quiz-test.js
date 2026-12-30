"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
assert.equal(RESCUE_PORTRAITS,"data:image/png;base64,"+require("node:fs").readFileSync("assets/world/rescue/portraits.png").toString("base64"));
const {names,sample,result,stats,hero}=RescueQuiz;
assert.equal(names.length,16);
for(let i=0;i<100;i++){
  const questions=sample();
  assert.equal(new Set(questions.map(q=>q.group)).size,8);
  assert(!questions.some(q=>q.id===55));
  for(const {answers} of questions)for(const answer of answers){
    for(const gender of [0,1])assert(names.includes(result([answer],gender).name));
  }
}
const bank=RescueQuiz.questions;
assert.equal(bank.length,56);
// Draws from a previously selected group still consume random numbers.
const draws=[9,8,11,54,52,0,4,12,16,20,24];
assert.deepEqual(sample(()=>draws.shift()/55+0.001).map(q=>q.id),[9,54,0,4,12,16,20,24]);
assert.equal(draws.length,0);
for(let start=0;start<13;start++){
  const tied=["",...Array(13).fill(1)];
  const single=["",...Array(13).fill(0)];
  single[start+1]=1;
  assert.equal(result([tied],0,()=>start/13).nature,result([single],0).nature);
}
for(const name of names){
  const partners=RescueQuiz.partners(name);
  const s=Rescue.load({hero:name,partner:name,starterLevel:5});
  assert.equal(s.partner,partners[0]);
  assert.deepEqual(RescueFriends.party(s).map(n=>RescueProgress.level(s,n)),[5,5]);
}
assert.equal(bank.flatMap(q=>q.answers).length,140);
for(const [i,q] of bank.entries()){
  assert.equal(q.id,i);
  assert.equal(q.group,i===55?2:Math.floor(i/4));
  for(const a of q.answers){
    assert.equal(a.length,14);
    assert.deepEqual(result([a],0).scores,a.slice(1));
  }
}
assert.equal(result([bank[0].answers[0]],0).name,"Charmander");
assert.equal(result([bank[0].answers[0]],1).name,"Pikachu");
assert.equal(result([bank[9].answers[0],bank[55].answers[1]],0).scores[2],4);
assert.equal(result([bank[55].answers[0]],0,()=>9/13).nature,"Relaxed");
assert.equal(result([bank[55].answers[0]],0,()=>12/13).nature,"Sassy");
assert.equal(hero(Rescue.load({hero:"invalid"})),"Bulbasaur");
for(const name of names){
  const s=Rescue.load({hero:name});
  Rescue.begin(s);
  const [hp,attack,move]=stats(s);
  assert.equal(s.run.hp,hp);
  assert(move);
  const starter=RescueCombat.unit(name,1);
  assert.equal(starter.atk,attack);
  const target=RescueCombat.unit("Exeggcute",1);
  assert(RescueCombat.hit(starter,target,null,{},()=>0.5).damage>=1);
  assert.deepEqual(Rescue.load(s),s);
}
// Drive the choices without drawing the browser menu.
global.Image=class {};
require("../ui/rescue");
(async()=>{
  const s={hero:"Pikachu"};
  assert.equal(await RescueScreen.quiz(s,async()=>-1),false);
  assert.equal(s.hero,"Pikachu");
  RescueQuiz.sample=()=>[bank[9],bank[0],bank[4],bank[12],bank[16],bank[20],bank[24],bank[28]];
  for(const choice of [0,1,2]){
    let extra=0;
    assert(await RescueScreen.quiz(s,async(q,x,y,choices)=>{
      if(q.includes(bank[9].text))return choice;
      if(q===bank[55].text){extra++;return 1;}
      if(q==="Are you a boy or a girl?")assert.deepEqual(choices,["Girl.","Boy."]);
      return 0;
    }));
    assert.equal(extra,choice===0?1:0);
    assert(RescueQuiz.partners(s.hero).includes(s.partner));
  }
  RescueQuiz.sample=sample;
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

// The menu is a directed graph. Every selectable key must remain reachable
// from "a" without moving onto the three blank entries in the first column.
{
  const {intro,keys,glyphs,planes,palettes,prompts,revealImage}=RescueOpeningData;
  assert.equal(intro.length,6);
  assert.equal(intro[0],"Welcome!");
  assert.equal(prompts[2],"What is your partner's nickname?");
  assert.equal(revealImage,"data:image/png;base64,"+require("node:fs").readFileSync("assets/world/rescue/scenes/starter-reveal.png").toString("base64"));
  assert.equal(palettes.length,63);
  assert.equal(planes.length,2);
  for(const runs of planes){
    assert.equal(runs.reduce((n,v)=>n+(v>>4),0),480*384);
    assert(runs.every(v=>(v&15)>0));
  }
  const seen=new Set([6]);
  for(const id of seen){
    assert(id>=3&&id<84);
    for(const next of keys[id].slice(0,4))seen.add(next);
    if(id>=6)assert(glyphs[keys[id][6]]);
  }
  assert.equal(seen.size,81);
  for(const c of ["A","i","W","é"])assert.equal(glyphs[c][0],RescueDirection.nameWidths[c]);
}
