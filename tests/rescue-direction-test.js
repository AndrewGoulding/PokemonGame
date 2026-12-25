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
  for(const [key,answers,expected] of [[0,[1,0],"refuse"],[7,[0,0,1],"tickle"],[7,[1,1,1],"attack"],
    [4,[1],"stomach"],[4,[0,1],"stomach"],[4,[0,0,1],"stomach"],[4,[0,0,0],"brave"],
    [7,[0,0,0,0,0,0,1],"carryUs"],[7,[0,1,0,0,0,1],"guts"],
    [7,[0,1,0,1],"takeBack"],[7,[0,0,0,0,1],"takeBack"],
    ["legend",[1],"legendNo"],["retell",[0],"retellYes"],["retell",[1],"retellNo"],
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

// Renovation group 78 releases the partner, turns the hero and waits for
// the partner's return signal. Both 16-frame turns share the same clock.
{
  const stage=R.setup(s,"101/78"),[hero,partner]=stage.actors;
  hero.dir=4;partner.dir=4;partner.next[6]=1;
  const steps=D.beats.base[6][2];
  assert.deepEqual(steps,[["wait",10],["cue",6],["turn",2,8,1],["await",5]]);
  assert.equal([...R.perform(stage,hero,steps)].length,26);
  assert.deepEqual([hero.dir,partner.dir],[2,6]);
}

// Sector 1 enters only after Butterfree calls out. Check every waypoint
// of the B24E entrance, including the two segments after the first signal.
{
  const [set,owner,steps]=D.beats.awake[22],stage=R.setup(s,set);
  const butterfly=stage.actors[2];
  assert(!butterfly.active);
  const route=[];
  for(const frame of R.perform(stage,stage.actors[owner],steps))
    route.push([butterfly.x,butterfly.y]);
  assert(butterfly.active);
  assert.deepEqual([28,44,60,76,100,112,128,144].map(i=>route[i-1]),
    [[100,164],[116,164],[132,180],[148,180],[172,156],[184,156],[200,172],[216,172]]);
}
