"use strict";
const assert = require("node:assert/strict");
global.window = global;
global.WORLD_TRAINERS = {};
global.WORLD_MAPS = {};
global.Overworld = {resume() {}};
require("../tools/lib/johto-phone.generated.js");
require("../ui/pokegear.js");
require("../ui/story-events.js");

async function battle(accept,win) {
  const id = "HGSS_TRAINER_YOUNGSTER_JOEY";
  const person = {trainer:{id}};
  const player = {flags:{},name:"GOLD"};
  const state = {phone:[]};
  const johto = {state:()=>state,flag:k=>k==="FLAG_GOT_POKEGEAR"};
  let questions=0, offers=0;
  const gear=Pokegear.create({
    player:()=>player,johto:()=>johto,map:()=>"Route30",beaten:k=>player.flags[k],
    say(){},fanfare(){},confirm(){questions++;return accept;}
  });
  const events=StoryEvents.create({
    gear,player,show(){},afterRocket(){},
    trainerBattle(){player.flags[id]=win;},
    trainerRematch(p){assert.equal(p,person);offers++;}
  });
  await events.story({type:"trainer",person});
  assert.equal(questions,Number(win));
  assert.equal(offers,Number(win&&!accept));
  assert.equal(gear.registered(10),win&&accept);
  if(win&&!accept) {
    assert.equal(await gear.talkTrainer(person),"asked");
    assert.equal(gear.rematchFor(id),id);
    assert(!gear.registered(10));
  }
}
(async()=>{
  await battle(false,true);
  await battle(true,true);
  await battle(false,false);
  console.log("Joey offers a rematch without registration. Acceptance and losses do not trigger it.");
})();
