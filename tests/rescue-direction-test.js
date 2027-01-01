"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue-direction");
const S=RescueStory,D=RescueDirection,R=RescueDirector;
assert.match(D.groundSpeech[0][5],/safe\.\.\.#W\n/);
assert.match(D.groundSpeech.spirit[6],/Voices\.\.\.#W/);
const s=Rescue.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2]});
for(const [name,style] of Object.entries({Squirtle:1,Totodile:1,Charmander:2,Bulbasaur:2,Cyndaquil:2,Mudkip:2,Pikachu:2,Treecko:2,Torchic:3,Chikorita:3})){
  s.partner=name;
  assert.equal(S.talkKind(s),style);
  for(const [key,table] of Object.entries(D.dungeonVoices)){
    const lines=S.scene(s,key);
    for(const [i,variants] of Object.entries(table)){
      const expected=variants[style]?"@partner: "+variants[style]:RescueScenes[key][i];
      assert.equal(lines[i],expected.replaceAll("@partner",name).replaceAll("@hero","Pikachu"),key+" "+name);
    }
  }
  for(const key of ["Smeargle",53]){
    for(const {speech,text} of S.scene(s,key,true)){
      assert.equal(speech.replaceAll("#W","").replace(/\s+/g," "),text,name+" "+key);
    }
  }
  for(const key of Object.keys(RescueScenes)){
    const lines=S.scene(s,key,true);
    assert.deepEqual(lines.map(x=>x.text),S.scene(s,key));
    for(const page of lines)if(page.speech)
      assert.equal(page.speech.replaceAll("#W","").replace(/\s+/g," ").trim(),page.text,name+" "+key+" "+page.index);
    for(const line of lines)assert(!/[@#$~]|undefined/.test(line.text),key+" "+line.text);
  }
}
assert.match(S.scene(s,"oneSafe",false,["Absol"])[0],/Absol/);
assert.match(S.scene(s,"bothSafe",false,["Absol","Magnemite"])[0],/Absol and Magnemite/);
assert.deepEqual(S.scene(s,"voices",true).map(v=>v.card),[60,80,80,80,80]);
assert.match(R.setup(s,"101/78").image.src,/finished-Pikachu/);
assert.ok(R.setup(s,"101/78").yard.src.endsWith("maps/RescueBase.png"));
for(const [leader,sets] of [["Ho-Oh",["1/45"]],["Squirtle",["3/6","3/8","3/9","4/7","101/84","212/1","213/1","214/1","217/1","218/1","4/9","101/86","101/88","101/89","203/1","220/1","163/3","220/2","101/91"]]]){
  for(const set of sets)assert.equal(R.setup({...s,leader},set).actors.find(a=>a.leader).name,leader);
}
// The mailbox stays over the live base. Dungeon $m0 names the active leader.
assert(S.scene(s,"Relic mail",true).every(page=>!page.beat));
for(const key of ["part15","part25","part35","musicBox"]){
  const lines=S.scene({...s,leader:"Squirtle",playerName:"RED"},key);
  assert(lines.some(page=>page.startsWith("Squirtle obtained")),key);
}
// The Post Office reuses its station for each payout, changing the cast.
{
  const job={client:16,target:290,type:1};
  const pair=R.setup({...s,partner:"Squirtle"},"4/11",job);
  assert.deepEqual(pair.actors.map(a=>a.name),["Pikachu","Squirtle","Pidgey","Wurmple"]);
  const solo={...s,cleared:[17],story:["Team formation"],leader:"Squirtle"};
  assert.deepEqual(R.setup(solo,"4/11",{...job,type:0}).actors.map(a=>a.name),["Squirtle","Pidgey"]);
  for(const id of ["101/6-solo","104/3"])assert.equal(R.setup(solo,id).actors[0].name,"Squirtle");
}
{
  const stage=R.setup(s,"178/1"),hero=stage.actors[0];
  Array.from(R.perform(stage,null,D.transitions[stage.set][0]));
  assert(hero.sleep);
  Array.from(R.perform(stage,hero,D.beats.awake[5][2]));
  assert(!hero.sleep);
}
for(const [set,beat] of [["178/2",D.beats.woodsDefeat[1]],["101/18",D.beats[0][40]]]){
  const stage=R.setup(s,set),[hero,partner]=stage.actors;
  Array.from(R.perform(stage,null,D.transitions[set][0]));
  assert.equal(!!hero.sleep,set==="178/2");
  assert(partner.sleep);
  Array.from(R.perform(stage,hero,beat[2]));
  assert(!hero.sleep&&!partner.sleep);
}
{
  const stage=R.setup(s,"101/18"),bird=stage.actors.find(a=>a.name==="Pelipper");
  assert.equal(bird.height,48);
  Array.from(R.perform(stage,bird,bird.cues[7][0]));
  assert.deepEqual([bird.x,bird.y,bird.height],[252,280,8]);
  Array.from(R.perform(stage,bird,bird.cues[7][1]));
  assert.equal(bird.height,48);
}
for(const refusals of [0,1,2]){
  const stage=R.setup(s,"101/17");
  const play=([,owner,steps])=>{
    for(const frame of R.perform(stage,stage.actors[owner],steps))
      assert.equal(stage.actors.filter(a=>a.partner&&a.active).length,1);
  };
  const pair=()=>stage.actors.filter(a=>a.active).map(a=>[a.x,a.y,a.dir]);
  Array.from(R.perform(stage,null,D.transitions[stage.set][0]));
  play(D.beats[0][24]);
  assert.deepEqual(pair(),[[276,308,2],[300,308,6]]);
  for(let i=25;i<=35;i++)play(D.beats[0][i]);
  for(let i=0;i<refusals;i++)Object.values(D.beats.refuse).forEach(play);
  for(let i=36;i<=39;i++)play(D.beats[0][i]);
  assert.deepEqual(pair(),[[276,308,4],[276,284,0]]);
}
const visited=new Set();
for(const [key,beats] of Object.entries(D.beats)){
  let stage,frames=0;
  for(const [set,index,steps] of Object.values(beats)){
    if(stage?.set!==set){
      stage=R.setup(s,set);
      // Overlapping cues can finish the same reaction during the Meteor report.
      if(key==="Meteor report")stage.reactions=Array.from({length:7},()=>({length:60}));
      visited.add(set);
      assert(fs.existsSync(stage.image.src),stage.image.src);
      for(const a of stage.actors)assert(Rescue.stats[a.name]||DEX[a.name],set+" "+a.name);
    }
    for(const tick of R.perform(stage,stage.actors[index],steps))assert(++frames<10000,key);
    for(const a of stage.actors)assert(Number.isFinite(a.x+a.y+a.height),set);
  }
}
assert.equal(visited.size,Object.keys(D.sets).length);
for(const [zone,map,wing,attack,burst,receive] of [
  [34,212,171,78,76,12],[37,213,172,98,177,13],[35,214,173,83,368,16]
]){
  const stage=R.setup(s,map+"/1"),[leader,beast]=stage.actors;
  const effects=new Set(),start=beast.y,stone=stage.controllers.at(-1);
  for(const [page,[,owner,steps]] of Object.entries(D.beats[zone])){
    for(const tick of R.perform(stage,stage.actors[owner],steps)){
      assert(stage.frame<3000);
      for(const a of [beast,...stage.controllers])if(a.effect)effects.add(a.effect.id);
    }
    if(+page===0){assert.equal(beast.y,start-16);assert.equal(beast.pose,19);}
    if(+page===3)assert.equal(stone.effect.id,wing);
    if(+page===receive-1)assert.equal(stone.effect.id,wing+1);
    if(+page===receive)assert.equal(stone.effect,null);
  }
  for(const id of [wing,attack,burst,wing+1])assert(effects.has(id),zone+" effect "+id);
  assert.equal(leader.y,start+24);
}
for(const [zone,first,count] of [[34,2,4],[37,2,8],[35,4,8],[60,8,12]]){
  const lines=RescueScenes["encounter"+zone];
  assert.equal(lines.length,count);
  assert.equal(lines.findIndex(line=>!line.startsWith("???:")),first);
  assert.equal(RescueScenes["empty"+zone].length,2);
}
for(const key of ["Farewell","FarewellHoOh"]){
  const stage=R.setup(s,"1/45"),[visitor,leader]=stage.actors;
  assert(visitor.active&&leader.active);
  assert.equal(visitor.name,"Spinda");
  assert.equal(leader.y,visitor.y+24);
  const large=R.setup({...s,leader:"Ho-Oh"},"1/45");
  assert.equal(large.actors[1].y,visitor.y+40);
  const start=visitor.y;
  for(const [i,[,owner,steps]] of Object.entries(D.beats[key])){
    for(const _ of R.perform(stage,stage.actors[owner],steps))assert(stage.frame<3000);
    if(key==="FarewellHoOh"&&+i===11)assert.equal(visitor.pose,2);
  }
  const exit=D.exits[key][RescueScenes[key].length-1];
  for(const _ of R.perform(stage,leader,exit))assert(stage.frame<3000);
  assert.equal(visitor.y,start+9*16);
  assert.equal(leader.dir,0);
}
// All answers rejoin the same expedition report with the two explorers in view.
{
  const report=S.scene(s,"Western expedition",true);
  const index=report.findIndex(line=>line.question);
  const [options,branches]=report[index].question;
  assert.deepEqual(options,["Rayquaza.","Groudon.","Me."]);
  assert(report.some(line=>line.text==="Wynaut: Is that true?"));
  for(const branch of branches){
    const stage=R.setup(s,"1/46");
    for(const line of [...report.slice(0,index+1),...S.scene(s,branch,true),...report.slice(index+1)]){
      const [,owner,actions]=line.beat;
      for(const _ of R.perform(stage,stage.actors[owner],actions))assert(stage.frame<6000);
      if(line.text.startsWith("Blastoise: Urgh")){
        for(const actor of stage.actors.slice(-2))assert(Math.abs(actor.x-stage.camera.x)<80);
      }
    }
    assert(stage.actors[3].y>420,branch+" Bellsprout runs for help");
  }
}
for(const [key,count] of [["encounter23",7],["rematch23",6]]){
  assert.equal(RescueScenes[key].length,count);
  assert(RescueScenes[key].slice(0,2).every(line=>line.startsWith("???:")));
  assert(RescueScenes[key][2].startsWith("Mewtwo:"));
}
assert.equal(RescueScenes.empty23.length,2);
for(const [key,pages] of Object.entries(D.wishPages)){
  assert.deepEqual(pages.map(v=>v.replaceAll("#W","").replace(/\s+/g," ")),RescueScenes[key],key);
}
assert.match(D.wishPages.rescueMedicham[3],/#W\nPerhaps/);
assert.match(D.wishPages.wishAwake[3],/Ha!#W\nEyes wide open/);
for(let i=0;i<5;i++)assert(D.wishPages["wish"+i].some(page=>page.includes("#W")));
assert.equal(RescueScenes.rescueMedicham.length,6);
assert.match(RescueScenes.rescueMedicham[4],/come to rescue/);
assert.equal(RescueScenes["Pond plan"].length,14);
assert.match(RescueScenes["Pond plan"].at(-1),/^Ekans: .*I know nothing/);
assert.match(S.scene({...s,leader:"Squirtle"},"Save Medicham")[2],/^Squirtle read the SOS Mail/);
assert.match(RescueScenes["Save Medicham"][8],/reward is a secret/);
assert.match(RescueScenes["Wish Stone"][9],/reward for my rescue/);
assert.match(RescueScenes["Wish Stone"].at(-1),/you must try/);
assert(RescueScenes.encounter26.slice(0,5).every(line=>line.startsWith("???:")));
assert.match(RescueScenes.encounter26[5],/^Jirachi:/);
assert.equal(RescueScenes.wishSleep[0],RescueScenes.wishAwake[0]);
assert.equal(S.scene(s,"wishReceipt",false,["Energetic Forest"])[0],"Pikachu obtained the Friend Area Energetic Forest!");
assert.equal(RescueScenes.wishEnd.length,3);
assert.equal(RescueScenes.empty26.length,2);
assert.equal(RescueScenes.spindaArrival.length,6);
assert.equal(RescueScenes["Red Hill"].length,21);
assert(RescueScenes["Red Hill"].slice(5,8).every(line=>/^Xatu: [ .]+$/.test(line)));
// Xatu's shopping detour and the partner's joke surround Blastoise's arrival.
{
  const key="Meteor report",stage=R.setup(s,"101/81");
  const [hero,partner,xatu,blastoise]=stage.actors;
  const reactions=stage.reactions=Array.from({length:7},()=>({length:60}));
  const marks=[];
  for(const [i,[,owner,steps]] of Object.entries(D.beats[key])){
    for(const tick of R.perform(stage,stage.actors[owner],steps)){
      if(partner.mark===reactions[5]||blastoise.mark===reactions[6])marks.push(+i);
    }
    if(+i===3||+i===16)assert.equal(xatu.pose,9);
    if(+i===4||+i===17)assert.equal(xatu.pose,2);
    if(+i===8)assert.equal(blastoise.x,420);
    if(+i===9)assert.equal(blastoise.x,320);
    if(+i===39)assert.equal(partner.dir,6);
  }
  assert.equal(hero.x,260);
  assert.deepEqual([...new Set(marks)],[2,27,28]);
  for(const [name,variant] of [["Squirtle","our adventures"],["Torchic","interested in our achievements"],["Pikachu","intrigued by our achievements"]]){
    const pages=S.scene({...s,hero:"Charmander",partner:name},key);
    assert.equal(pages.length,41);
    assert(pages[2].includes(variant));
    assert.match(pages[5],/Shopping in Pokémon Square/);
    assert.match(pages[27],/cowardly/);
    assert.equal(pages[28],"Blastoise: What's that?!");
    assert.match(pages.at(-1),/gained access/);
  }
}
assert.equal(RescueScenes.encounter21.length,7);
assert.deepEqual(RescueScenes.encounter21.slice(0,2),["???: ............","???: Where... Where am I?"]);
assert.match(RescueScenes.encounter21[4],/^Deoxys: I am Deoxys/);
assert.equal(RescueScenes.empty21.length,2);
// Partner entry scripts set the starting offset before the first walk.
for(const [zone,y] of [[1,156],[2,196],[7,132]]){
  for(const key of ["entry"+zone,"return"+zone]){
    const [set,index,steps]=D.beats[key][0],stage=R.setup(s,set);
    for(const tick of R.perform(stage,stage.actors[index],steps)){}
    assert.deepEqual(stage.actors.slice(0,2).map(a=>a.y),[y,y],key);
  }
}
// The partner approaches from the south and stops facing the hero.
for(const zone of [1,2]){
  const [set,index,steps]=D.beats["failed"+zone][0],stage=R.setup(s,set);
  for(const tick of R.perform(stage,stage.actors[index],steps)){}
  assert.deepEqual(stage.actors.slice(0,2).map(a=>[a.x,a.y]),[[276,228],[276,260]]);
}
// Each answer takes a different number of cues before the same exit.
for(const branch of ["playAlong","feelFine"]){
  const stage=R.setup(s,"186/1");
  function play([set,index,steps]){
    assert.equal(set,stage.set);
    for(const tick of R.perform(stage,stage.actors[index],steps)){}
  }
  for(const line of S.scene(s,"entry4",true)){
    if(line.beat)play(line.beat);
    if(line.question)for(const reply of S.scene(s,branch,true))if(reply.beat)play(reply.beat);
  }
  play(D.beats.entry4.departure);
  assert.deepEqual(stage.actors.slice(0,2).map(a=>[a.x,a.y]),[[236,84],[224,76]],branch);
}
// B01P01A, group 68. The camera pans down before the light appears.
// Both actors must finish their approach before the END card.
{
  const [set,index,steps]=D.beats.reunion[0];
  const team=Rescue.load({hero:"Charmander",partner:"Squirtle",story:["base"]});
  const stage=R.setup(team,set),[hero,partner]=stage.actors,lights=new Set();
  assert.equal(stage.actors.length,13);
  assert.equal(stage.image.src,"assets/world/rescue/base/finished-Charmander.png");
  assert.equal(hero,stage.actors[index]);
  let together=false;
  for(const frame of R.perform(stage,hero,steps)){
    if(stage.light){
      assert(stage.camera.y>=340);
      assert.equal(hero.y,412,"The hero walked before the return effect finished");
      lights.add(stage.light.id);
    }
    if(hero.y===348&&partner.y===332&&!stage.fade.alpha)together=true;
    if(!stage.fade.reveal)assert(together,"Fade started before reunion");
  }
  assert(together);
  assert.deepEqual([...lights],[439,384,385,170,169,168,167]);
  assert.deepEqual([hero.x,hero.y,hero.dir,partner.x,partner.y,partner.dir],[276,348,4,276,332,0]);
  assert.equal(stage.fade.alpha,1);
  assert(!stage.light);
}
for(const [key,rows] of Object.entries(D.groundSpeech)){
  for(const [i,raw] of Object.entries(rows))
    assert.equal(raw.replaceAll("#W","").replace(/\s+/g," "),RescueScenes[key][i]);
}
for(const node of Object.values(D.trial))if(node.speech)assert.equal(node.speech.replaceAll("#W",""),node.prompt);
const memory=S.scene({...s,leader:"Squirtle",playerName:"RED"},40,true);
assert.match(memory[13].speech,/RED/);
assert.match(memory[42].speech,/Squirtle/);
// Follow the summit and both dais stations through the reveal. Effects
// are transient, so sample the actual frames rather than just the last pose.
for(const [key,set,expected] of [["9-Tail Crest","203/1",[]],["dais","220/1",[418]],["40","220/2",[418,419,420]]]){
  const stage=R.setup(s,set),effects=new Set();
  const [,gengar,guest,fox]=stage.actors;
  for(const frame of R.perform(stage,null,D.transitions[set][0])){ /* entrance */ }
  for(const [page,[station,index,steps]] of Object.entries(D.beats[key])){
    if(station!==set)break;
    for(const frame of R.perform(stage,stage.actors[index],steps)){
      for(const actor of [...stage.actors,...stage.controllers])if(actor.effect)effects.add(actor.effect.id);
    }
    if(key==="9-Tail Crest"){
      if(+page===0)assert(gengar.y<252);
      assert.equal(guest.active,+page>=2);
    }
    if(key==="dais"&&+page===0)assert(gengar.y<252);
    if(key==="40"){
      assert.equal(guest.active,+page>=23);
      if(+page===24)assert.deepEqual([guest.name,guest.pose,fox.name,fox.y],["Gardevoir",22,"Ninetales",196]);
    }
  }
  assert.deepEqual([...effects],expected);
}
assert.equal(S.scene(s,"freezeReturn").length,3);
for(const key of ["roomPrompt","roomReady","noRoom","stillFull"]){
  const [set,index]=D.beats[key][0];
  assert.equal(R.setup(s,set).actors[index].name,"Gardevoir");
}
assert.equal(D.fieldPages.rescueSmeargle.length,4);
for(const [i,line] of D.fieldPages.rescueSmeargle.entries())
  assert.equal(line.replaceAll("#W","").replace(/\s+/g," "),RescueScenes.rescueSmeargle[i]);
assert.match(D.fieldPages.rescueSmeargle[3],/rescue me\?#W\nAm I glad/);
assert.match(D.groundSpeech.flagOffer[1],/^Oh\?#W/);
assert.match(D.groundSpeech.flagRequest[0],/#W\n/);
assert.match(D.partnerSpeech.Smeargle[0][0][1],/#W\nCan you read/);
// The Smeargle at the flag replaces the original actor at the base.
{
  const stage=R.setup(s,"101/79");
  for(const [,owner,steps] of Object.values(D.beats[53])){
    for(const frame of R.perform(stage,stage.actors[owner],steps)){ /* play through */ }
  }
  const artists=stage.actors.filter(a=>a.kind===124&&a.active);
  assert.equal(artists.length,1);
  assert.deepEqual([artists[0].x,artists[0].y],[204,196]);
  assert.equal(stage.camera.x,203);
  assert.equal(stage.camera.y,199);
}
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
// Follow the B24E signals through the partner choices and the send-off.
{
  const team=Rescue.load({hero:"Mudkip",partner:"Charmander",cleared:[0,1,2,3,4,5,7],story:["Whiscash"]});
  function run(stage,steps){
    for(const frame of R.perform(stage,stage.actors[0],steps))assert(stage.frame<10000);
  }
  const thunder=R.setup(team,"190/1");
  assert.equal(S.scene(team,5)[0],"Zapdos: Gyaoooh!");
  assert(!thunder.actors.at(-1).active);
  for(let i=0;i<=10;i++)run(thunder,D.beats[5][i][2]);
  assert(thunder.actors.at(-1).active);
  assert.equal(thunder.actors[2].height,128);
  for(const branch of ["tickle","attack"]){
    const hill=R.setup(team,"192/2");
    for(let i=0;i<=D.wake;i++)run(hill,D.beats[7][i][2]);
    assert.match(S.scene(team,7)[D.wake],/what should we do/);
    for(const [,owner,steps] of Object.values(D.beats[branch]))run(hill,steps);
    assert.equal(hill.actors[2].next[7],6);
    assert.match(S.scene(team,branch).at(-2),/^Kwa+ah!/);
    run(hill,D.beats[7][D.wake+1][2]);
    assert.equal(hill.actors[1].next[6],24);
  }
  const yard=R.setup(team,"101/53");
  const pages=S.events(team,true).find(v=>v.key==="Fugitives").lines;
  for(const page of pages){
    if(page.beat?.[0]==="101/53")run(yard,page.beat[2]);
    if(page.key==="local101-53-2"){
      assert(!yard.actors[4].active);
      assert(Math.abs(yard.actors[0].y-yard.actors[1].y)<32);
      assert.equal(yard.actors[1].next[6],14);
    }
  }
  assert.equal(yard.actors[1].next[6],15);
  assert.equal(yard.fade.alpha,1);
  assert.equal(S.scene(team,9).filter(v=>/^Gya+ah!/.test(v)).length,4);
  const peak=R.setup(team,"203/2");
  for(let i=0;i<18;i++)run(peak,D.beats[13][i][2]);
  run(peak,D.exits[13][17]);
  assert.equal(peak.fade.alpha,1);
  assert.equal(peak.fade.frames,90);
}
global.requestAnimationFrame=fn=>fn(performance.now()+1e6);
(async()=>{
  {
    const team=Rescue.load({hero:"Pikachu",partner:"Squirtle"});
    assert(S.scene(team,0).some(line=>line.includes("Pikachu & Squirtle")));
    const spoken=[],answers=[1,0];
    let named=0;
    await R.play(team,S.scene(team,0,true),async text=>spoken.push(text),async()=>answers.shift(),async()=>{
      assert.equal(answers.length,0);
      assert.equal(++named,1);
      assert(!spoken.some(line=>line.includes("Pikachu & Squirtle")));
      team.teamName="North Star";
    });
    assert.equal(named,1);
    assert(spoken.some(line=>line.includes("North Star!")));
    const loaded=Rescue.load(JSON.parse(JSON.stringify(team)));
    assert.equal(loaded.teamName,"North Star");
    assert(S.scene(loaded,"Team Meanies").some(line=>line.includes("North Star")));
    assert.equal(Rescue.load({teamName:"  First\nLight!! "}).teamName,"FirstLight");
    for(const teamName of ["   ",{},42])assert.equal(Rescue.load({teamName}).teamName,undefined);
  }
  await R.sequence(s,async()=>{
    const speak=key=>R.play(s,S.scene(s,key,true),async()=>{});
    await speak("trial");
    const before=R.frame;
    assert.equal(R.set,"163/3");
    await speak("protect");
    assert.equal(R.set,"163/3");
    assert(R.frame>=before);
  });
  assert(!R.active);
  for(const [key,answers,expected] of [[0,[1,0],"refuse"],[7,[0,0,1],"tickle"],[7,[1,1,1],"attack"],
    [4,[1],"stomach"],[4,[0,1],"stomach"],[4,[0,0,1],"stomach"],[4,[0,0,0],"brave"],
    [7,[0,0,0,0,0,0,1],"carryUs"],[7,[0,1,0,0,0,1],"guts"],
    [7,[0,1,0,1],"takeBack"],[7,[0,0,0,0,1],"takeBack"],
    [28,[0],null],[28,[1,0],"reconsider"],[28,[1,1,1,1,0],"rareFriends"],
    ["swim",[0],"canSwim"],["swim",[1],"cannotSwim"],
    ["jobTip",[0],"knowJobs"],["jobTip",[1],"explainJobs"],
    ["skyReady",[1],"skyWait"],["skyReady",[0],"skyGo"],
    ["rankTalk",[0],"humble"],["rankTalk",[1],"claimGold"],["Alakazam",[1,0],"declineIsland"],
    ["legend",[1],"legendNo"],["retell",[0],"retellYes"],["retell",[1],"retellNo"],
    ["Gengar missing",[0],"joking"],["Gengar missing",[1],"notSeen"],
    ["Underground",[1,0],"refuseRescue"],["Underground",[0],null],
    ...[8,9,11,13].flatMap(id=>[["camp"+id,[1],"camp"+id+"Wait"],
      ["camp"+id,[0,0],"camp"+id+"Go"],["camp"+id,[0,1],"camp"+id+"Side"]]),
    ["Fugitives",[1,0,0,0],"teamDoubt"],["Fugitives",[0,1,1,1],"teamTired"],[11,[0,1],null],
    ["Lombre",[0],"seaStory"],["Lombre",[1],"declineLombre"],
    ["formation",[1,0],"formationNo"],[42,[1,1,0],"refuseDeal"],["handover",[0],"giveChestnut"],["handover",[1],"keepChestnut"],
    ["Escort",[1,1,0],"refuseFreeze"],["Murky escort",[1,1,0],"refuseMurky"]]){
    const spoken=[];
    await R.play(s,S.scene(s,key,true),async text=>spoken.push(text.replaceAll("#W","").replace(/\s+/g," ")),async()=>{
      assert(answers.length);
      return answers.shift();
    });
    assert.equal(answers.length,0);
    if(key===28){
      assert.equal(spoken.includes(S.scene(s,"reconsider")[0]),!!expected);
      assert.equal(spoken.filter(v=>v===S.scene(s,"rareFriends")[0]).length,expected==="rareFriends"?2:0);
      assert.match(spoken.at(-1),/Latios and Latias became team members/);
    }
    if(key==="Lombre"){
      const excluded=expected==="seaStory"?"declineLombre":"seaStory";
      assert(!spoken.includes(S.scene(s,excluded)[0]));
    }
    if(key==="handover")assert.equal(spoken.includes(S.scene(s,"giveChestnut")[0]),expected==="giveChestnut");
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
  // The station starts the camera before either turn.
  const camera=[];
  for(const frame of R.perform(stage,null,[]))camera.push(stage.camera.y);
  assert.deepEqual(camera,Array.from({length:32},(_,i)=>387-i));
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
  assert.deepEqual(route[23],[96,164]);
  assert.deepEqual([28,44,60,76,100,112,128,144].map(i=>route[i-1]),
    [[100,164],[116,164],[132,180],[148,180],[172,156],[184,156],[200,172],[216,172]]);
}

{
  const team=Rescue.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["friends"]});
  assert(S.squareTalk(team).some(([,key])=>key==="rankTalk"));
  team.cleared.push(13);
  assert(S.squareTalk(team).some(([name])=>name==="Kangaskhan"));
  S.give(team,"Underground");
  team.run={zone:16,depth:2};
  assert.deepEqual(S.encounter(team),S.scene(team,"cavernPit"));
  assert(S.squareTalk(team).some(([name])=>name==="Blastoise"));
  assert.deepEqual(S.encounter(JSON.parse(JSON.stringify(team))),[]);
  team.cleared.push(17);
  S.give(team,"Luminous Cave");
  assert(S.squareTalk(team).some(([name])=>name==="Granbull"));
  S.give(team,"Relic mail");
  assert(S.squareTalk(team).some(([,key])=>key.startsWith("square50-")));
  team.cleared.push(27);
  assert(!S.squareTalk(team).some(([,key])=>key.startsWith("square50-")));
}

// The partner in the Square is actor 7, addressed through partner slot 4.
{
  const stage=R.setup(s,"1/17"),[hero]=stage.actors;
  const beats=Object.values(D.beats[7]).filter(([set])=>set==="1/17");
  assert.equal(beats.length,19);
  for(const [,owner,steps] of beats.slice(0,1))Array.from(R.perform(stage,stage.actors[owner],steps));
  assert.equal(hero.dir,6);
  for(const [,owner,steps] of beats.slice(1,5))Array.from(R.perform(stage,stage.actors[owner],steps));
  assert.deepEqual([hero.x,hero.y],[468,300]);
  const glide=R.perform(stage,hero,[["glide",484,308,8,false]]);
  assert.equal(Array.from(glide).length,8);
  assert.deepEqual([hero.x,hero.y],[484,308]);
  const facing=hero.dir;
  Array.from(R.perform(stage,hero,[["walk",-12,0,256,true]]));
  assert.deepEqual([hero.x,hero.y,hero.dir],[472,308,facing]);
}

// Ground station transitions and the independent camera share one clock.
{
  const stage=R.setup(s,"172/1"),path=[];
  for(const frame of R.perform(stage,null,D.transitions["172/1"][0]))
    path.push([stage.camera.y,stage.fade.alpha]);
  assert.equal(path.length,254);
  assert.equal(path[29][1],0);
  assert.equal(path.at(-1)[0],156-225*76/256);
  const flash=R.setup(s,"1/32"),samples=[];
  for(const frame of R.perform(flash,flash.actors[0],D.beats.star[2][2]))
    samples.push(flash.fade?.alpha||0);
  assert.equal(samples.length,70);
  assert.equal(samples[24],1);
  assert.equal(samples[39],0);
  assert.equal(flash.fade.color,0xffffff);
  for(const key of D.panoramas){
    const stage=R.setup(s,key);
    assert(fs.existsSync(stage.image.src),key);
    for(const section of D.transitions[key]){
      let elapsed=0;
      for(const frame of R.perform(stage,null,section))assert(++elapsed<5000,key);
      assert(Number.isFinite(stage.camera.x+stage.camera.y));
    }
  }
}

// The sibling scenes run on the dungeon backgrounds before the Square.
for(const [key,set] of [["fallenLatios","217/1"],["rescueLatias","218/1"]]){
  const stage=R.setup(s,set),[lead,guest]=stage.actors,seen=new Set();
  const run=steps=>{
    for(const tick of R.perform(stage,lead,steps)){
      assert(stage.frame<2000);
      for(const c of stage.controllers)if(c.effect)seen.add(c.effect.id);
    }
  };
  for(const [,owner,steps] of Object.values(D.beats[key])){
    assert.equal(owner,0);
    run(steps);
  }
  run(D.exits[key][RescueScenes[key].length-1]);
  if(key==="rescueLatias"){
    assert.deepEqual([...seen].sort(),[160,161,164,165,166]);
    assert(lead.y<0&&guest.y<0);
    assert.equal(guest.next[7],2);
  }else{
    assert.equal(guest.next[7],3);
    assert.equal(lead.y,212);
  }
}
assert.equal(RescueScenes.encounter29.length,7);
assert.deepEqual(RescueScenes.retry29.slice(-2),RescueScenes.encounter29.slice(-2));
assert.equal(RescueScenes.retry29.length,5);
assert.deepEqual(D.latiosEffects[445],[32,1,26,false]);
assert.deepEqual(D.latiosEffects[323],D.wishEffects[323]);
assert.equal(D.latiosPages.encounter29.filter(page=>page.includes("#W")).length,2);
assert.equal(D.latiosPages.retry29.filter(page=>page.includes("#W")).length,1);
assert.deepEqual(D.latiosPages.retry29.slice(-2),D.latiosPages.encounter29.slice(-2));
assert.equal(RescueScenes.empty29.length,2);
{
  const stage=R.setup(s,"158/2"),[lead,ice,lightning,fire]=stage.actors,seen=new Set();
  for(const [,owner,steps] of Object.values(D.beats["Legendary Island"])){
    for(const tick of R.perform(stage,stage.actors[owner],steps)){
      assert(stage.frame<3000);
      for(const c of stage.controllers)if(c.effect)seen.add(c.effect.id);
    }
  }
  assert.deepEqual([...seen],[371,372,373]);
  assert.equal(stage.controllers[1].effect,null);
  assert.deepEqual([ice.x,lightning.x,fire.x,lead.x,lead.y],[240,280,192,240,148]);
}
for(const [zone,count] of [[6,5],[10,7],[12,6],[20,7]]){
  assert.equal(RescueScenes[(zone===20?"encounter":"rematch")+zone].length,count);
  assert.equal(RescueScenes["empty"+zone].length,2);
}
assert.match(RescueScenes.empty10[0],/appears to be no one/);
{
  const beats=D.beats["Kecleon robbery"];
  const night=R.setup(s,"101/83"),path=[],effects=new Set();
  for(let i=0;i<7;i++){
    const [,owner,steps]=beats[i];
    for(const tick of R.perform(night,night.actors[owner],steps)){
      path.push(night.actors[1].x);
      for(const c of night.controllers)if(c.effect)effects.add(c.effect.id);
    }
  }
  assert(path.includes(316)&&path.includes(196));
  assert(effects.has(99));
  assert(!night.actors[1].active);
  const square=R.setup(s,"1/47");
  for(const tick of R.perform(square,square.actors[0],beats[7][2])){}
  assert.deepEqual(square.actors.slice(0,2).map(a=>a.x),[392,424]);
}
for(const [zone,scene] of [[29,"fallenLatios"],[28,"rescueLatias"]]){
  const team=Rescue.load({hero:"Pikachu",partner:"Squirtle",cleared:[17,19]});
  const first=S.finish(team,zone,true,{},true);
  assert.equal(first[0].key,scene);
  assert.equal(first[RescueScenes[scene].length].key,zone);
  assert(!S.finish(team,zone,false,{},true).some(p=>p.key===scene));
}

// Secondary groups enter after the initial crowd has assembled.
for(const [key,set,cues] of [
  ["friends","1/10",{"Flamethrower":[89,88,90],"Not if I can":[91]}],
  ["13","1/23",{"Extra! Extra!":[55]}]
]){
  const stage=R.setup(s,set);
  function run(actor,commands){
    for(const frame of R.perform(stage,actor,commands))stage.frame++;
  }
  run(null,D.transitions[set][0]);
  for(const [i,[location,owner,commands]] of Object.entries(D.beats[key])){
    if(location!==set)continue;
    stage.focus=stage.actors[owner];
    run(stage.focus,commands);
    for(const [phrase,kinds] of Object.entries(cues)){
      if(!RescueScenes[key][i].includes(phrase))continue;
      for(const kind of kinds)assert(stage.actors.some(a=>a.kind===kind&&a.active),phrase);
      assert.equal(stage.camera.x,stage.actors.find(a=>a.kind===kinds[0]).x,phrase);
      delete cues[phrase];
    }
  }
  assert.deepEqual(cues,{});
}

// Entrances are keyed to sector changes, even if a Pokémon calls offstage first.
for(const [key,index,species,count] of [
  ["Dugtrio",12,"Dugtrio",1],[2,8,"Magnemite",2],[2,23,"Dugtrio",1],
  ["friends",17,"Magnemite",2],[3,27,s.partner,1],[3,30,"Jumpluff",1],[4,13,"Zapdos",1]
]){
  const [set,owner,steps]=D.beats[key][index],stage=R.setup(s,set);
  const cast=stage.actors.filter(a=>a.name===species);
  assert.equal(cast.length,count,set+" "+species);
  assert(cast.every(a=>!a.active));
  Array.from(R.perform(stage,stage.actors[owner],steps));
  assert(cast.every(a=>a.active),set+" "+species);
}
for(const partner of ["Squirtle","Pikachu","Torchic"]){
  const team={...s,partner};
  for(const [key,branches] of [[2,[null,"steelWhy"]],["steelWhy",["steelJoke","steelTwo"]],
    ["steelTwo",["steelShow","steelShow"]],["steelShow",["steelSorry","steelSorry"]]]){
    const choices=S.scene(team,key,true).filter(p=>p.question);
    assert.equal(choices.length,1,key+" "+partner);
    assert.deepEqual(choices[0].question[1],branches);
  }
}
console.log("Early story entrances and Mt. Steel recruitment choices passed.");
// Check the pre-meteor station and the final cue after the last message.
for(const [key,set,expected] of [[15,"206/1",[103]],["shockWaves","209/1",[]],[17,"209/2",[111,112,307,308]],["impact","209/3",[308]]]){
  const stage=R.setup(s,set),seen=new Set();
  function advance(actor,steps){
    for(const frame of R.perform(stage,actor,steps))
      for(const c of stage.controllers)if(c.effect)seen.add(c.effect.id);
  }
  advance(null,D.transitions[set][0]);
  for(const [station,index,steps] of Object.values(D.beats[key])){
    assert.equal(station,set);
    advance(stage.actors[index],steps);
  }
  const exit=D.exits[key]?.[RescueScenes[key].length-1];
  if(exit)advance(stage.actors[0],exit);
  assert.deepEqual([...seen],expected);
}
for(const partner of ["Squirtle","Charmander","Chikorita"]){
  const lines=S.scene({...s,partner},"shockWaves");
  assert.equal(lines.length,6);
  assert(lines[2].startsWith(partner+":"));
  assert.match(lines[4],/Rayquaza: These are shock waves/);
  assert.match(lines[5],/Look straight up, Rayquaza!/);
}
assert.match(RescueScenes[15][0],/^Grga/);
assert.match(RescueScenes.saved[15],/^Kwa/);
{
  const stage=R.setup(s,"1/28"),gengar=stage.actors.find(a=>a.name==="Gengar");
  for(const [i,[,owner,steps]] of Object.entries(D.beats.Underground)){
    for(const frame of R.perform(stage,stage.actors[owner],steps)){}
    if(+i===82)assert.equal(gengar.y,308);
    if(+i===83)assert.equal(gengar.y,172);
  }
}
console.log("Pokémon Square, Magma Cavern and Sky Tower finale passed.");

// The cave reveal uses Alakazam in slot 4 and Whiscash in slot 6.
{
  const team=Rescue.load({hero:"Pikachu",partner:"Squirtle",cleared:[17]});
  const lines=S.scene(team,"evolution");
  assert.match(lines[0],/Hi, Alakazam/);
  assert.match(lines[10],/^Whiscash: See/);
  assert.match(lines[13],/^Alakazam: Snubbull/);
  assert.equal(S.scene(team,"formation",true).at(-1).index,19);
  const stage=R.setup(team,"101/72");
  for(const sector of [1,1,2]){
    for(const frame of R.perform(stage,stage.actors[0],[["enter",sector]])){}
    assert.deepEqual(stage.actors.filter(a=>a.partner&&a.active).map(a=>a.sector),[sector]);
  }
  const yard=R.setup(team,"101/69");
  for(let i=13;i<=18;i++){
    for(const frame of R.perform(yard,yard.actors[0],D.beats.postgame[i][2])){}
  }
  for(const frame of R.perform(yard,yard.actors[0],D.exits.postgame[18])){}
  assert(yard.actors.every(a=>a.x>340&&a.y>320));
  assert.match(D.caveDialogue.evolved[0],/@species.*@target/);
}
// The field bosses keep their cartridge waits without changing page indices.
for(const zone of [34,37,35,60,23]){
  for(const variant of ["encounter","retry","rematch"]){
    const key=variant+zone;
    if(!RescueScenes[key])continue;
    const speech=D.fieldPages[key];
    assert(speech.some(line=>line.includes("#W")),key);
    assert.deepEqual(speech.map(line=>line.replaceAll("#W","").replace(/\s+/g," ")),RescueScenes[key],key);
  }
}
