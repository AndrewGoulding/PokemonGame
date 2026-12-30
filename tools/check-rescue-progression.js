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
const expand=require("./lib/at4px");
let checked=0;
for(let id=1;id<=421;id++){
  const entry=0x300558+(id-1)*8,file=ptr(entry);
  assert.equal(rom.toString("ascii",file,file+7),"lvmp"+String(id).padStart(3,"0"));
  const raw=expand(rom,ptr(ptr(entry+4)+4),1200);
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

// Quiz draw loop, special menu value and cyclic, strictly greater tie scan.
const half=p=>rom.readUInt16LE(p);
assert.equal(half(0x3c87e),0x2808); // eight scored questions
assert.equal(half(0x3c8b6),0x2037); // RandomInt(55)
assert.equal(half(0x3c8c8),0xd0f5); // already marked, redraw
assert.equal(ptr(0x3c900),0xf2704);
assert.equal(half(0x3c8ee),0x2b36); // mark through question 54
assert.equal(half(0x3c930),0x2b63);
assert.equal(half(0x3c938),0x2037);
assert.equal(half(0x3c9da),0x200d);
assert.equal(half(0x3c9f0),0x250b);
assert.equal(half(0x3c9f4),0x2b0c);
assert.equal(half(0x3ca16),0xdd00);
const roster=ptr(0x3d0d4);
assert.equal(half(0x3d0be),0x2f09);
const types=id=>[...rom.subarray(0x357b98+72*id+19,0x357b98+72*id+21)].filter(Boolean);
const partners=Array.from({length:10},(_,i)=>half(roster+i*2));
const starters=new Set(Array.from({length:26},(_,i)=>half(0xf278e+2*i)));
assert.equal(starters.size,16);
for(const id of starters){
  const allowed=partners.filter(p=>!types(p).some(t=>types(id).includes(t)));
  assert.deepEqual(RescueQuiz.partners(RescueLearnsets.species[id][0]),allowed.map(p=>RescueLearnsets.species[p][0]));
}
console.log("Quiz draw, follow-up, tie branches and all 16 ordered partner lists matched.");

require("../data/rescue-scenes");
const command=p=>[rom[p],rom[p+1],rom.readInt16LE(p+2),rom.readInt32LE(p+4),rom.readInt32LE(p+8)];
for(const [key,pos] of Object.entries({Dugtrio:0x123278,"Team Meanies":0x123478,Caterpie:0x1234c8,
  "Punish bad Mankey":0x123f88,"Rescue party":0x123fd8,Underground:0x124038})){
  const [op,judge,,variable,count]=command(pos);
  assert.deepEqual([op,judge,variable,count],[0xb4,5,25,RescueDirection.checks[key]],key);
}
for(const [key,pos] of Object.entries({Pond:0x12291c,"Pond plan":0x12292c,Ekans:0x12293c,
  "Gengar missing":0x122a0c,"Freeze rumor":0x122a1c})){
  const [op,label,variable,episode,phase]=command(pos);
  assert.equal(op,0xb9);
  let target=pos+16;
  while(target<pos+256){
    const [code,,id]=command(target);
    if(code===0xf4&&id===label)break;
    target+=16;
  }
  assert(target<pos+256,key);
  assert.deepEqual(command(target+16),[0xa9,0,variable,episode,phase+1]);
  assert.deepEqual(RescueDirection.days[key],[episode,phase,phase+1]);
}
console.log("Six story counters and five next-day script branches matched.");

// 08001064 creates both team members via 0808CE74. These checks cover
// record creation only. Later scripts can change the playable level.
function callTarget(p){
  const hi=half(p),lo=half(p+2);
  assert.equal(hi&0xf800,0xf000);
  assert.equal(lo&0xf800,0xf800);
  return p+4+((hi<<21)>>9)+2*(lo&0x7ff);
}
for(const p of [0x1094,0x10aa,0x10da,0x10ee])assert.equal(callTarget(p),0x8ce74);
assert.equal(half(0x8ceaa),0x2501); // movs r5, #1
assert.equal(half(0x8ceac),0x70c5); // strb r5, [r0, #3]
console.log("Both starter records initialize at level 1 before later events.");

// First dungeon entry reads and sets the one-shot flag, then checks Tiny
// Woods (0) before copying the team into the dungeon.
assert.equal(callTarget(0x431be),0x980a4);
assert.deepEqual([0x980a8,0x980aa,0x980ac].map(half),[0x7810,0x2101,0x7011]);
assert.deepEqual([0x431c6,0x431d0,0x431d2].map(half),[0xd107,0x2800,0xd101]);
assert.equal(callTarget(0x431d4),0x43fd0);
assert.equal(callTarget(0x431d8),0x6890c);
assert.equal(half(0x43fdc),0x2002);
assert.equal(half(0x43fec),0x3101);
assert.equal(half(0x4410e),0x2805);
assert.equal(half(0x44112),0xe769);
assert.equal(callTarget(0x4401e),0x8e010); // growth row
assert.equal(half(0x44024),0x70e1); // team member level
assert.equal(half(0x44028),0x61e0); // cumulative EXP
assert.equal(callTarget(0x440b2),0x8e0ac); // moves learned at this level
assert.equal(callTarget(0x440de),0x92ad4);
require("../data/rescue-scripted");
for(const key of ["Starter (Player)","Partner"])assert.equal(RescueScripted.levels[key],half(0x4410e)&255);
console.log("Opening Tiny Woods entry applies levels 2 through 5 before dungeon team setup.");
