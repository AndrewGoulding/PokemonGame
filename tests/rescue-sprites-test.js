"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/rescue-dungeons");
require("../data/rescue-learnsets");
require("../assets/world/rescue/actors/moves");
const sets=new Map();
global.RescueSprites={register(id,rects,tracks,png){
  const image=Buffer.from(png,"base64");
  assert.equal(image.toString("ascii",1,4),"PNG");
  for(const [x,y,w,h] of rects){
    assert(w>0&&h>0&&x>=0&&y>=0&&x+w<=image.readUInt32BE(16)&&y+h<=image.readUInt32BE(20));
  }
  if(typeof id==="number")assert(tracks.length>=13);
  for(const directions of tracks){
    assert.equal(directions.length,typeof id==="number"?8:1);
    for(const frames of directions){
      assert(frames.length>0&&frames.length%5===0);
      for(let i=0;i<frames.length;i+=5)assert(frames[i]>0&&rects[frames[i+1]]);
    }
  }
  sets.set(id,tracks);
}};
for(let i=1;i<=423;i++)require("../assets/world/rescue/actors/"+i);
for(let i=0;i<139;i++)require("../assets/world/rescue/actors/fx"+i);
assert.equal(sets.size,562);
require("../data/rescue-scenes");
for(const [file,index,duration] of Object.values(RescueDirection.reunionEffects)){
  const [track]=sets.get("fx"+file)[index];
  assert.equal(track.reduce((frames,value,i)=>frames+(i%5===0?value:0),0),duration);
}
assert.equal(RescuePoseMoves.length,RescueLearnsets.moves.length);
for(const [base,overrides,...effects] of RescuePoseMoves){
  for(const action of [base,...Object.values(overrides)])assert(action<=12||action===98||action===99);
  for(const [file,anim,directional] of effects.filter(Boolean))
    assert(sets.get("fx"+file)[anim+(directional?7:0)]);
}
let count=0;
for(const zone of Object.values(RescueData.zones)){
  for(const [,pool,bosses=[],guest] of zone.floors){
    count++;
    for(const [id] of [...(RescueData.pools[pool]||[]),...bosses])assert(sets.has(id),zone.name+" "+id);
    if(guest)assert(sets.has(guest));
  }
}
console.log("Validated 423 AX sets, 139 effect sets and",count,"floor records.");
