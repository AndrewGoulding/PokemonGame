"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
for(const n of RescueFriends.species){
  const p=RescueBattle.profiles[n];
  assert(p.hp>0&&p.types.length&&p.abilities.length,n);
  if(Rescue.stats[n])assert.deepEqual([p.hp,p.atk],Rescue.stats[n].slice(0,2),n);
}
const limits=[15,18,15,17,22,17,18,15,13,17,18,17,18,18,17,17];
for(const [i,hero] of RescueQuiz.names.entries()){
  const s=Rescue.load({hero});
  Rescue.begin(s);
  assert.equal(s.run.pp,limits[i],hero);
  s.run.pp--;
  assert.equal(Rescue.load(s).run.pp,limits[i]-1);
  s.run.pp=999;
  assert.equal(Rescue.load(s).run.pp,limits[i]);
}
(async()=>{
  const player=Player.create("RED"),s=player.realms.rescue;
  s.story.push("friends");
  player.location=Rescue.visit(s,RescueFriends.home("Magnemite"));
  let lines;
  await RescueScreen.event(player,"resident:Magnemite",{
    choose:async(q,x,y,options)=>options.indexOf("Check"),
    say:async pages=>{lines=pages.join(" ");}});
  for(const part of ["Electric / Steel","Magnet Pull / Sturdy","Lv. 7","HP 43","Sp. Def 20"])assert(lines.includes(part));
  console.log("413 profiles, 16 starter PP limits, save recovery and resident summary passed.");
})();
