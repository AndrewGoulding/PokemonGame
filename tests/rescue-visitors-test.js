"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const F=RescueFriends,R=RescueRecords;
const names=[...new Set(RescueLearnsets.species.slice(1,417).map(row=>row[0]))];
assert.equal(names.length,413);
assert.deepEqual(R.visitors,["Magikarp","Gyarados","Lapras","Aipom","Minun","Porygon2"]);
const s=Rescue.load({hero:"Pikachu",partner:"Squirtle",story:["Team formation"]});
assert(!R.invite(s,"Magikarp"));
s.cleared.push(17);
assert(!R.invite(s,"Magikarp"));
assert(!R.invite(s,"Mew"));
for(const a of F.areas){
  assert(names.filter(n=>F.home(n)===a).length<=a.capacity,a.name);
  RescueStory.give(s,a.name);
}
const full=Rescue.load(s),lake=F.home("Magikarp");
full.recruits=Array.from({length:lake.capacity},(_,i)=>"Gyarados #"+(i+2));
assert(!R.invite(full,"Magikarp"));
assert(!R.invite(full,"Gyarados"));
s.run={zone:1};
assert(!R.invite(s,"Lapras"));
delete s.run;
for(const n of R.visitors){
  assert(R.invite(s,n),n);
  assert(!R.invite(s,n));
  assert.equal(s.levels[n],1);
  assert(s.records.species.includes(n));
}
assert.equal(s.records.joined,6);
// A full collection fixture, with actual roster validation on load.
// Switch every species into the lead through team formation.
s.recruits.push(...names.filter(n=>!F.members(s).includes(n)));
const all=Rescue.load(JSON.parse(JSON.stringify(s)));
assert.deepEqual(new Set(F.members(all)),new Set(names));
assert.equal(R.lines(all)[15],RescueRecordData.log[15]);
assert.equal(R.lines(all)[14],"---------------");
// Alternate with a size-one teammate so two large species never exceed six stars.
for(const n of names.flatMap(n=>[n,"Pikachu"])){
  const old=F.leader(all);
  if(old!==n){
    assert(F.join(all,n),n);
    assert(F.makeLeader(all,n),n);
    assert(F.standBy(all,old));
  }
  R.floor(all);
}
const restored=Rescue.load(JSON.parse(JSON.stringify(all)));
assert.deepEqual(R.lines(restored).slice(14,16),RescueRecordData.log.slice(14,16));
// Both evolutions exist. Red Jirachi can offer Gyarados, but excludes Porygon2.
for(const [base,evolved] of [["Magikarp","Gyarados"],["Porygon","Porygon2"]]){
  const species=id=>RescueLearnsets.species[id][0];
  assert(RescueEvolutionData.some(([a,b])=>species(a)===base&&species(b)===evolved));
  const missing={...restored,recruits:restored.recruits.filter(n=>n!==evolved)};
  assert.equal(R.wishVisitor(missing),evolved==="Gyarados"?evolved:null);
}
console.log("Blue visitors, 413 roster members, leader changes and both Adventure Log entries passed.");
