// node tools/check-rescue-progression.js /path/to/B24E.gba
// Read the lvmp directory directly, including species sharing the same block.
"use strict";
const assert=require("node:assert/strict");
const rom=require("node:fs").readFileSync(process.argv[2]);
assert.equal(require("node:crypto").createHash("sha256").update(rom).digest("hex"),
  "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68");
global.window=global;
require("../data/rescue-growth");
require("../data/rescue-learnsets");

const ptr=p=>rom.readUInt32LE(p)-0x8000000;
function expand(start){
  assert.equal(rom.toString("ascii",start,start+5),"AT4PX");
  const end=start+rom.readUInt16LE(start+5),codes=rom.subarray(start+7,start+16);
  assert.equal(rom.readUInt16LE(start+16),1200);
  const out=[];
  let p=start+18;
  while(p<end){
    const flags=rom[p++];
    for(let mask=128;mask&&p<end;mask>>=1){
      const v=rom[p++];
      if(flags&mask){out.push(v);continue;}
      const hi=v>>4,lo=v&15,k=codes.indexOf(hi);
      if(k<0){
        const distance=4096-(lo*256+rom[p++]);
        assert(distance<=out.length);
        for(let i=0;i<hi+3;i++)out.push(out[out.length-distance]);
      }else{
        // Four equal nibbles, or one differing by one from its neighbours.
        const base=lo+(k===1?1:k===5?-1:0);
        const n=Array(4).fill(base);
        if(k)n[(k-1)%4]+=k<=4?-1:1;
        out.push(n[0]*16+n[1],n[2]*16+n[3]);
      }
    }
  }
  assert.equal(out.length,1200);
  return Buffer.from(out);
}
let checked=0;
for(let id=1;id<=421;id++){
  const entry=0x300558+(id-1)*8,file=ptr(entry);
  assert.equal(rom.toString("ascii",file,file+7),"lvmp"+String(id).padStart(3,"0"));
  const raw=expand(ptr(ptr(entry+4)+4));
  const name=RescueLearnsets.species[id][0],curve=RescueGrowth[name];
  if(!curve)continue;
  let hp=rom.readUInt16LE(0x357b98+72*id+30);
  for(let i=0;i<100;i++){
    const offset=i*12,label=id+" "+name+" level "+(i+1);
    assert.equal(raw.readUInt32LE(offset),curve[1][i],label);
    const gains=[raw.readUInt16LE(offset+4),...raw.subarray(offset+6,offset+10)];
    assert.deepEqual(gains,curve[2][i],label);
    hp+=gains[0];
    if(name==="Chikorita"&&i===4)assert.equal(hp,30);
  }
  checked++;
}
assert.equal(checked,419);
console.log(checked,"growth curves matched at all 100 levels.");

// Each personality question references a prompt, answer menu and score rows.
// The alien follow-up is selected by menu value 99 rather than a row number.
require("../data/rescue-quiz");
require("../game/rescue-quiz");
assert.equal(RescueQuiz.questions.length,56);
let answers=0;
for(const [index,q] of RescueQuiz.questions.entries()){
  const row=ptr(0xf2624+4*index),menu=ptr(row+4),scores=ptr(row+8);
  assert.equal(q.id,index);
  assert.equal(q.group,rom[0xf2704+index]);
  for(const [i,answer] of q.answers.entries()){
    const start=scores+16*i;
    assert.equal(rom.readInt32LE(menu+8*i+4),index===9&&i===0?99:i);
    assert.deepEqual(answer.slice(1),[...rom.subarray(start,start+13)],"question "+index+" answer "+i);
    answers++;
  }
  assert.equal(rom.readInt32LE(menu+8*q.answers.length+4),-1);
}
assert.equal(answers,140);
for(let nature=0;nature<13;nature++)for(let gender=0;gender<2;gender++){
  const species=rom.readUInt16LE(0xf278e+4*nature+2*gender);
  const answer=["",...Array(13).fill(0)];
  answer[nature+1]=1;
  assert.equal(RescueQuiz.result([answer],gender,()=>0).name,RescueLearnsets.species[species][0]);
}
console.log("56 question group assignments, 140 answer scores and 26 starter results matched.");
