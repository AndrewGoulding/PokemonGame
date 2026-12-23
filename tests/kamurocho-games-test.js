"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/karaoke-songs");
require("../game/kamurocho-games");
const {create,tally,restore}=KamurochoGames;
assert.deepEqual(tally([[10],[10],[6,3]]),[26,45,54]);
assert.deepEqual(tally([[6,4],[3]]),[13,null]);
assert.equal(tally([...Array(9).fill([5,5]),[5,5,5]]).at(-1),150);
const bowl=create("bowling");
for(let i=0;i<12;i++){
  const t=i*3;
  bowl.update(t,"a");bowl.update(t+.71,"a");bowl.update(t+2.5);
  assert.equal(bowl.done===true,i===11);
}
assert.equal(bowl.score,300);
const split=create("bowling");
for(let i=0;i<5;i++)split.update(0,"left");
split.update(0,"a");split.update(.7,"a");split.update(2.5);
assert(split.pins.length>0&&split.pins.length<10);
assert.equal(split.frames[0][0],10-split.pins.length);

// Final-frame bonus balls after a strike must share a rack unless it clears.
function finalFrame(first,second){
  const r=create("bowling");
  r.frames=[...Array.from({length:9},()=>[0,0]),[]];
  let t=0;
  for(const power of [first,second]){
    r.update(t,"a");r.update(t+power/1.35,"a");r.update(t+2.5);
    t+=3;
  }
  return r;
}
const open=finalFrame(0,0);
assert(open.done);assert.equal(open.score,0);
const spare=finalFrame(0,1);
assert(!spare.done);assert.equal(spare.pins.length,10);
const bonus=finalFrame(1,.41);
assert(!bonus.done);assert(bonus.pins.length>0&&bonus.pins.length<10);
bonus.update(6,"a");bonus.update(6.74,"a");bonus.update(8.5);
assert(bonus.done);assert.equal(bonus.score,bonus.frames.at(-1).reduce((a,b)=>a+b));

const crane=create("ufo",()=>.5);
for(let i=0;i<3;i++){
  const p=crane.toys[0],x=i*4+(p.x-16)/208/.64,y=x+(p.y-37)/96/.83;
  crane.update(x,"a");crane.update(y,"a");crane.update((i+1)*4);
}
assert(crane.done);assert.equal(crane.score,3);
const miss=create("ufo");
miss.update(0,"a");miss.update(0,"a");miss.update(2);
assert.equal(miss.score,0);assert.equal(miss.tries,2);
const bat=create("batting");
for(let i=0;i<10;i++){
  bat.update(bat.plate-(i%2)*.25,"a");bat.update(bat.plate+1.1);
}
assert(bat.done);assert.equal(bat.score,5);
const {disco,difficulties,danceChart,rhythm}=KamurochoGames;
assert.equal(disco.length,5);
for(const song of disco){
  let count=0;
  for(const [level,name] of difficulties.entries()){
    const chart=danceChart(song,level,song.end+5);
    assert(chart.prompts.length>count);
    count=chart.prompts.length;
    const round=rhythm(song,chart);
    let last=0;
    for(const p of chart.prompts){
      const dx=p.tile%3-round.tile%3,dy=Math.floor(p.tile/3)-Math.floor(round.tile/3);
      assert(Math.abs(dx)+Math.abs(dy)<=Math.min(2,p.beat-last));
      last=p.beat;
      for(let i=0;i<Math.abs(dx);i++)round.update(p.t-.3,dx>0?"right":"left");
      for(let i=0;i<Math.abs(dy);i++)round.update(p.t-.2,dy>0?"down":"up");
      round.update(p.t,p.button);
    }
    round.update(chart.length);
    assert(round.done);assert.equal(round.score,100);assert(round.feverUntil>0);
    const key=song.id+"-"+name;
    assert.equal(restore({best:{[key]:90}}).best[key],90);
    const silent=rhythm(song,danceChart(song,level,chart.length));
    silent.update(chart.length);assert.equal(silent.score,0);assert(silent.done);
  }
}
assert.equal(restore({best:{disco:83}}).best.disco,83);
for(const id of ["nights","champion","blues"]){
  assert.throws(()=>create(id),/Unknown arcade game/);
  assert.equal(restore({best:{[id]:90}}).best[id],90);
}

// A regular two-beat-per-second click track with leading silence.
const samples=new Float32Array(12000);
for(let i=1000;i<samples.length;i+=500)samples.fill(.7,i,i+40);
const chart=KamurochoGames.recordingChart(samples,1000);
assert.equal(chart.spb,.5);
assert(chart.prompts.every(p=>Math.abs(p.t*2-Math.round(p.t*2))<.01));
const singing=KamurochoGames.rhythm(KARAOKE_RECORDINGS.find(s=>s.id==="judgement-kiryu"),chart);
const [first,second,third]=chart.prompts;
singing.update(first.t+.15,first.button);
singing.update(second.t,second.button==="a"?"up":"a");
singing.update(third.t+.3);
assert.deepEqual([first.hit,second.hit,third.hit],[1,0,0]);assert.equal(singing.combo,0);
const save=restore({best:{bowling:300,nights:90,batting:12,unknown:5},shelf:{Mochi:5,Pip:-1}});
assert.deepEqual(save.best,{bowling:300,nights:90});assert.equal(save.shelf.Mochi,5);assert.equal(save.shelf.Pip,0);
assert.throws(()=>KamurochoGames.recordingChart(new Float32Array(4000),1000));
assert.equal(restore({best:{"judgement-kiryu":89}}).best["judgement-kiryu"],89);
console.log("All five minigames, song charts, scoring and record validation passed.");
