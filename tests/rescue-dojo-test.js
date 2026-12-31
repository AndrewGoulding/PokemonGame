"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const B=RescueBag;
const team=()=>Rescue.load({hero:"Pikachu",partner:"Squirtle",story:["friends"],training:2});
(async()=>{
  const plain=text=>text.replaceAll("#W","").replace(/\s+/g," ");
  assert.deepEqual(RescueDirection.dojoNotices.map(plain),RescueScenes.dojoClosed);
  assert.match(RescueDirection.dojoNotices[1],/#W\n/);
  const courses=Rescue.groups.at(-1)[1];
  assert.equal(courses.length,21);
  for(const zone of courses){
    const t=team();
    Rescue.begin(t,zone,1);
    for(let floor=1;floor<=Rescue.floorCount(zone);floor++){
      if(floor>1)Rescue.advance(t);
      const pages=RescueStory.encounter(t,true);
      if(floor<Rescue.floorCount(zone)){
        assert.equal(pages.length,0);
        continue;
      }
      assert.equal(pages.length,1,"Missing final opponent briefing in "+zone);
      assert.equal(pages[0].fieldText,"Defeat the opposing team to win!\nBe careful--your opponents are tough!");
      assert.equal(plain(pages[0].fieldText),pages[0].text);
      assert(Rescue.floor.guardSpawns.length>0);
      const saved=Rescue.load(JSON.parse(JSON.stringify(t)));
      assert.equal(saved.run.zone,zone);
      assert.equal(saved.run.depth,floor);
    }
  }
  const s=team(),p={realms:{rescue:s}},lines=[];
  const act=(name,...inputs)=>RescueScreen.event(p,name,{
    say:async pages=>lines.push(...[].concat(pages)),
    choose:async(prompt,x,y,items,opts)=>{
      assert(inputs.length,prompt);
      const answer=inputs.shift();
      return typeof answer==="function"?answer(items,opts):answer;
    },
    warp:async pos=>{p.location=pos;}
  });
  await act("Makuhita",(items)=>{
    assert.deepEqual(items,["Go Train","Info","Cancel"]);
    return 0;
  },(items,opts)=>{
    assert.deepEqual(items,[78,79,81,83,90,91].map(id=>Rescue.zones[id].name));
    assert(!opts.courses.some(Boolean));
    return -1;
  },-1);
  assert.equal(s.training,2);
  assert(!s.run);
  s.story.push("Team Meanies","Team formation");
  s.cleared.push(13,17,75);
  await act("Makuhita",0,(items,opts)=>{
    assert.equal(items.length,21);
    assert(opts.courses[0]&&!opts.courses[1]);
    return 1;
  });
  assert.equal(s.run.zone,76);
  await act("exhausted");
  assert.equal(p.location.map,Rescue.dojo);
  assert(lines.some(line=>line.includes("failed to reach")));
  assert(!s.cleared.includes(76));
  for(const full of [false,true]){
    const save=team();
    save.cleared.push(92);
    while(B.fits(save,73,1))RescueItems.receive(save,73);
    if(full)save.storage[73]=B.maxStorage;
    assert.deepEqual(RescueRecords.dojo(save),{doll:false,dest:full?"full":"storage"});
    assert.equal(save.storage[73],full?B.maxStorage:1);
    assert.equal(RescueRecords.dojo(Rescue.load(save)),null);
  }
  console.log("Dojo course unlocks, cancellation, failure and prize routing passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
