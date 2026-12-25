"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue-direction");
const S=RescueStory,D=RescueDirection,R=RescueDirector;
const s=Rescue.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2]});
for(const [name,style] of Object.entries({Squirtle:1,Totodile:1,Charmander:2,Torchic:3,Chikorita:3})){
  s.partner=name;
  assert.equal(S.talkKind(s),style);
  for(const key of Object.keys(RescueScenes)){
    const lines=S.scene(s,key,true);
    assert.deepEqual(lines.map(x=>x.text),S.scene(s,key));
    for(const line of lines)assert(!/[@#$~]|undefined/.test(line.text),key+" "+line.text);
  }
}
assert.match(S.scene(s,"oneSafe",false,["Absol"])[0],/Absol/);
assert.match(S.scene(s,"bothSafe",false,["Absol","Magnemite"])[0],/Absol and Magnemite/);
assert.deepEqual(S.scene(s,"voices",true).map(v=>v.card),[60,80,80,80,80]);
assert.match(R.setup(s,"101/78").image.src,/finished-Pikachu/);
const visited=new Set();
for(const [key,beats] of Object.entries(D.beats)){
  let stage,frames=0;
  for(const [set,index,steps] of Object.values(beats)){
    if(stage?.set!==set){
      stage=R.setup(s,set);
      visited.add(set);
      assert(fs.existsSync(stage.image.src),stage.image.src);
      for(const a of stage.actors)assert(Rescue.stats[a.name]||DEX[a.name],set+" "+a.name);
    }
    for(const tick of R.perform(stage,stage.actors[index],steps))assert(++frames<10000,key);
    for(const a of stage.actors)assert(Number.isFinite(a.x+a.y+a.height),set);
  }
}
assert.equal(visited.size,Object.keys(D.sets).length);
const graph=D.trial,seen=new Set(),queue=[2];
while(queue.length){
  const label=queue.pop();
  if(seen.has(label))continue;
  seen.add(label);
  const node=graph[label];
  if(node.choices){
    assert.equal(node.choices.length,2);
    for(const [text,target] of node.choices){assert(text);queue.push(target);}
  }else if(label!==10)queue.push(node.jump);
}
assert.equal(seen.size,Object.keys(graph).length);
assert.equal(graph[8].jump,2);
assert.equal(graph[33].jump,29);
assert.equal(graph[10].key,"verdict");
for(const [key,flag] of Object.entries({Pond:"Pond day","Pond plan":"Plan day",Ekans:"Ekans day",
  "Gengar missing":"Gengar day","Freeze rumor":"Freeze day"})){
  S.give(s,key);
  S.credit(s);S.credit(s);
  assert(!S.has(s,flag));
  S.nextDay(s);S.nextDay(s);
  assert.equal(s.story.filter(k=>k===flag).length,1);
  assert(S.has(Rescue.load(JSON.parse(JSON.stringify(s))),flag));
}
S.advance(s,"friends");
assert.equal(s.jobs[2],0);
for(let i=0;i<7;i++)S.credit(s);
S.advance(s,"Team Meanies");
assert.equal(s.jobs[2],3);
assert(!S.events(s).some(e=>e.key==="Caterpie"));
S.credit(s);S.credit(s);
assert(S.events(s).some(e=>e.key==="Caterpie"));
global.requestAnimationFrame=fn=>fn(performance.now()+1e6);
(async()=>{
  for(const [key,answers,expected] of [[0,[1,0],"refuse"],[7,[0],"tickle"],[7,[1],"attack"],
    ["Gengar missing",[0],"joking"],["Gengar missing",[1],"notSeen"],
    ["Underground",[1,0],"refuseRescue"],["Underground",[0],null],
    ["Fugitives",[1,0],null],[11,[0,1],null],
    ["formation",[1,0],"formationNo"],[42,[1,1,0],"refuseDeal"],["handover",[1],"keepChestnut"],
    ["Escort",[1,0],"refuseFreeze"],["Murky escort",[1,0],"refuseMurky"]]){
    const spoken=[];
    await R.play(s,S.scene(s,key,true),async text=>spoken.push(text),async()=>{
      assert(answers.length);
      return answers.shift();
    });
    assert.equal(answers.length,0);
    if(key==="Underground"&&!expected)assert(!spoken.includes(S.scene(s,"refuseRescue")[0]));
    if(expected)for(const line of S.scene(s,expected))assert(spoken.includes(line),line);
    assert(!R.active);
  }
  console.log("Scene cues, partner voices, trial graph, dialogue choices and story clocks passed.");
})();
