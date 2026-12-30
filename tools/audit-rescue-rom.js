// Usage: node tools/audit-rescue-rom.js /path/to/B24E.gba
// Read-only. Compare decoded records with the cartridge, then measure which
// generator the game actually uses for each playable floor at preseed 1.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const rom = fs.readFileSync(process.argv[2]);
assert.equal(crypto.createHash("sha256").update(rom).digest("hex"),
  "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68");
require("../tests/browser/lib").loadHeadless();
// Compare the packed input to the supplied file independently of the compiler.
// Layout records are the final 1,764 rows in the read-only table bundle.
assert.equal(typeof RescueFloorBuilder, "function");
const layoutRows = Buffer.from(RescueFloorTables, "base64").subarray(-1764*28);
for (let id=0;id<1764;id++){
  const offset=0x4a9f74+id*28;
  assert.deepEqual(layoutRows.subarray(id*28,id*28+28),rom.subarray(offset,offset+28),"Layout input "+id);
}
console.log("All 1,764 native layout inputs matched B24E.");
const word = i => rom.readUInt16LE(i);
const namingText=i=>rom.toString("ascii",i,rom.indexOf(0,i));
assert.equal(namingText(0xdb61c),"What is your team~27s name?");
assert.equal(namingText(0xdb688),"Is the name #C5$m0#R OK?");
assert.equal(namingText(0xdb6bc),"Please enter a name.");
assert.equal(word(0x16160),0x2200+RescueStory.teamNameLimit);
const addr = i => rom.readUInt32LE(i) - 0x08000000;
// B24E ability checks in the status cleanup routine. Decode the ability
// immediate, actor offset and condition code from the Thumb instructions.
{
  const C=RescueCombat;
  for(const [pc,offset,id,name] of [
    [0x6abb6,0xac,4,"Paralyzed"],[0x6abd6,0xbc,2,"Confused"],
    [0x6abf6,0xac,1,"Burned"],[0x6ac16,0xbc,7,"Infatuated"],
    [0x6ac74,0xb0,1,"Frozen"]
  ]){
    assert.equal(word(pc)>>8,0x21);
    assert.equal(word(pc+14),0x3000+offset);
    assert.equal(word(pc+18),0x2800+id);
    const u=C.unit("Rattata",20);
    u.abilities=[];
    assert(C.inflict(u,"Sleep")&&C.inflict(u,name));
    u.abilities=[RescueCombatData.abilities[rom[pc]]];
    C.reconcile(u);
    assert.deepEqual(C.statuses(u.fx),["Sleep"],u.abilities[0]);
  }
  assert.equal(word(0x6ac5e),0x30a8);
  assert.equal(word(0x6aca2),0x30ac);
  for(const [name,pc] of [["Sleep",0x6ac36],["Sleep",0x6ac44],["Poisoned",0x6ac94],["Badly poisoned",0x6ac94]]){
    const u=C.unit("Rattata",20);
    u.abilities=[RescueCombatData.abilities[rom[pc]]];
    assert(!C.inflict(u,name));
  }
  for(const [name,table] of [["Frozen",0xf4e2c],["Paralyzed",0xf4e50],["Confused",0xf4e4c],["Infatuated",0xf4f00]]){
    const lo=word(table),hi=word(table+2);
    for(let i=lo;i<hi;i++){
      const u=C.unit("Rattata",20);
      assert(C.inflict(u,name,null,n=>{assert.equal(n,hi-lo);return i-lo;}));
      assert.equal(C.turns(u.fx,name),i);
    }
  }
  assert.equal(word(0x75c34),0x1044); // Early Bird, arithmetic shift right by one
  assert.equal(word(0x841da),0x2405); // Natural Cure, movs r4, #5
  for(const pc of [0x763d6,0x765b6,0x76786,0x778e6])assert.equal(word(pc),0x2e07);
  assert.equal(word(0xf4e0c),50);
  for(const pc of [0x6e8f8,0x6ea50,0x744a2,0x79f54]){
    // Decode the two halves of Thumb BL, including the signed high offset.
    const target=pc+4+((word(pc)<<21)>>9)+(word(pc+2)&0x7ff)*2;
    assert.equal(target,0x70a58);
  }
  console.log("Status fields, ability checks and duration ranges matched B24E.");
}
// B24E ChooseAIMove and 24.8 move modifiers, including exact band boundaries.
assert.deepEqual(RescueAI.regularWeights,Array.from({length:5},(_,i)=>word(0xf4e22+2*i)));
{
  const a={max:100,fx:{status:"Burned"}},b={fx:{}};
  for(const [i,name] of ["Solarbeam","Sky Attack","Razor Wind","Focus Punch","Skull Bash",
      "Fly","Bounce","Dive","Dig","Facade"].entries())
    assert.equal(RescueCombat.moveMultiplier(a,b,name),rom.readInt32LE(0xf4f48+4*i)/256,name);
  for(const [name,table] of [["Reversal",0xf51a4],["Flail",0xf51a4],["Water Spout",0xf51b4],["Eruption",0xf51c4]]){
    for(a.hp=1;a.hp<=100;a.hp++){
      const value=rom.readInt32LE(table+4*Math.floor((a.hp-1)/25));
      assert.equal(RescueCombat.moveMultiplier(a,b,name)*256,value,name+" HP "+a.hp);
    }
  }
  const user=RescueCombat.unit("Charmander",20),target=RescueCombat.unit("Rattata",20);
  user.max=100;user.hp=26;
  const calc=()=>RescueCombat.beforeVariance(user,target,{power:8,type:"Fire"},false);
  const base=calc();
  user.hp=25;
  assert.equal(calc(),base*rom.readUInt32LE(0x106f10)/65536);
  console.log("Matched 5 regular attack weights and 410 move multiplier checks.");
}
// B24E CalcDamage. Read the literal pool and exercise the live stage calculation
// for both teams, independently of the bundled combat fixtures.
{
  const read=i=>rom.readUInt32LE(i);
  const atk=addr(0x6edb0),def=addr(0x6edb8);
  const min=read(addr(0x6f0a4)+4)/65536,max=read(addr(0x6f0a0)+4)/65536;
  const a=RescueCombat.unit("Bulbasaur",40),b=RescueCombat.unit("Pidgey",8);
  a.atk=77;b.def=13;
  const move={type:"Normal",power:7};
  const mul=(x,y)=>Math.floor((x*y+32768)/65536);
  for(const side of [0,1])for(let i=0;i<21;i++)for(let j=0;j<21;j++){
    a.side=side;a.fx.atk=i-10;b.fx.def=j-10;
    const attack=((a.atk+move.power)*read(atk+i*4))>>8;
    const defense=(b.def*read(def+j*4))>>8;
    const bonus=side?Math.round(a.atk*65536/3):a.level*read(0x6ef1c);
    const x=(attack-defense)*8192+bonus;
    const value=(mul(mul(x,x),read(0x6f09c))+2*x)/65536-defense+10;
    assert.equal(RescueCombat.beforeVariance(a,b,move,false),Math.max(min,Math.min(max,value)));
  }
  // Zero terrain, leader flag, then the integer argument to Belly subtraction.
  assert.equal(word(0x6a664),0x2900);
  assert.equal(word(0x6a66a),0x79f8);
  assert.equal(word(0x6a67c),0x2205);
  assert.match(RescueCombatData.items[9].description,/move and attack through walls/);
  const hunger=addr(0x7435c),links=addr(0x74364);
  for(const [item,index] of [[23,0],[31,9],[0,10],[10,11]]){
    const s=Rescue.load();
    Rescue.begin(s,1);
    if(item){s["item"+item]=1;assert(RescueBag.give(s,RescueFriends.leader(s),item));}
    for(const n of [2,3,4]){
      Object.assign(s.run,{hunger:0,belly:100,linkedUses:n});
      RescueCombat.turn(s);
      assert.equal(s.run.hunger,Math.floor(mul(6554,read(hunger+8*index+4))*1000/65536)/100);
      assert.equal(s.run.belly,100-read(links+4*n));
    }
  }
  console.log("882 damage stage combinations, held-item hunger and link costs matched.");
}
// Static ROM oracle for the live scheduler, accuracy stages and damage path.
// Use BigInt here so this reference does not depend on JS Number rounding.
{
  const C=RescueCombat,read=i=>rom.readUInt32LE(i);
  const actors=Array.from({length:5},(_,stage)=>({stage,fx:{speed:stage-1}}));
  for(let t=0;t<6;t++){
    const actual=RescueAI.schedule(actors,t);
    for(let phase=0;phase<4;phase++){
      const expected=actors.filter(a=>word(0xf6860+2*(25*a.stage+t*4+phase)));
      assert.deepEqual(actual.filter(x=>x.slot===4-phase).map(x=>x.actor),expected);
    }
  }
  const a=C.unit("Charmander",40),b=C.unit("Rattata",20);
  a.abilities=[];b.abilities=[];
  for(let i=0;i<21;i++)for(let j=0;j<21;j++){
    a.fx.accuracy=i-10;b.fx.evasion=j-10;
    const first=83*read(0xf50f4+4*i)>>8;
    assert.equal(C.accuracyFor(a,b,{},83),first*read(0xf5148+4*j)>>8);
  }
  a.fx={};b.fx={};
  for(let i=0;i<5;i++)
    assert.equal(C.moveMultiplier(a,b,"Rollout",null,i)*256,read(0x106a58+i*4));
  const types="None Normal Fire Water Grass Electric Ice Fighting Poison Ground Flying Psychic Bug Rock Ghost Dragon Dark Steel".split(" ");
  const factors=[0x106f40,0x106f48,0x106f08,0x106f50].map(read);
  const mul=(x,y)=>(x*y+32768n)>>16n;
  const raw=BigInt(Math.round(C.baseDamage(77,7,13,40)*65536));
  a.atk=a.spAtk=77;b.def=b.spDef=13;
  let count=0;
  for(const type of types.slice(1))for(const target of types.slice(1)){
    const row=types.indexOf(type)*18+types.indexOf(target);
    const ghost=target==="Ghost"&&["Normal","Fighting"].includes(type);
    const factor=BigInt(factors[ghost?0:word(0xf522c+2*row)]);
    a.types=[type];b.types=[target];
    const move={type,power:7,multiplier:51/256};
    for(const critical of [false,true])for(const screen of [false,true]){
      b.fx.reflect=b.fx.screen=screen;
      let scale=mul(factor,BigInt(read(0x106f18)));
      if(type!=="Normal")scale=mul(scale,BigInt(read(0x106f68)));
      if(screen)scale=mul(scale,BigInt(read(0x106f20)));
      if(critical)scale=mul(scale,BigInt(read(0x106f18)));
      const expected=mul(mul(raw,scale),BigInt(read(0xf51b8))*256n);
      assert.equal(C.beforeVariance(a,b,move,critical,"cloudy")*65536,Number(expected),type+" vs "+target);
      for(const v of [0xe000,0xffff,0x10000,0x11fff]){
        assert.equal(C.damage(a,b,move,critical,"cloudy",v/65536),Number((mul(expected,BigInt(v))+32768n)>>16n));
        count++;
      }
    }
  }
  for(const [i,status] of ["Burned","Poisoned","Badly poisoned"].entries()){
    const u=C.unit("Rattata",20,100,{status});
    u.max=100;
    C.tick(u,{},()=>0.5);
    assert.equal(u.fx.ailmentClock,word(0xf4f32+i*2));
    assert.equal(100-u.hp,word(i===2?0xf4fc8:0xf4f70+i*2));
  }
  console.log(count+" damage comparisons, 441 accuracy pairs, residual damage and all 120 speed slots matched B24E.");
}
// HP argument in r1 before each B24E SetupBossFightHP call. Most callers
// shift an immediate, while the beasts and Deoxys also use literal loads.
for(const [zone,pc,depth] of [
  [6,0x8758c],[10,0x87aca],[12,0x882a8],[16,0x88a38],[18,0x894b8],
  [23,0x89aa2],[34,0x89d62],[37,0x8a088],[35,0x8a418],[60,0x8a7e0],
  [29,0x8aba4],[27,0x8b2c6,15],[27,0x8b2d6,25],[27,0x8b2e6,35],
  [26,0x8b4dc],[20,0x8bf60],[19,0x8c292],[21,0x8c5ae]
]){
  const mov=word(pc),shift=word(pc+2);
  let hp;
  if((mov>>>8)===0x49)hp=rom.readUInt32LE(((pc+4)&~3)+4*(mov&255));
  else{
    assert.equal(mov>>>8,0x21);
    assert.equal(shift&0xf83f,9);
    hp=(mov&255)<<((shift>>>6)&31);
  }
  const f=Rescue.generate(1,depth||Rescue.zones[zone].floors.length,zone);
  assert.equal(f.bossHP,hp,f.target);
}
console.log("Campaign and postgame legendary boss HP matched.");
const records = RescueRecordData;
function recordString(ref) {
  const start = addr(ref);
  return rom.toString("latin1", start, rom.indexOf(0, start)).replaceAll("~27", "'");
}
assert.deepEqual(records.log, Array.from({length:32}, (_,i)=>recordString(0x10b04c+4*i)));
assert.deepEqual(records.wishes, Array.from({length:5}, (_,i)=>recordString(0x10579c+8*i)));
assert.deepEqual(records.strength, [...rom.subarray(0x1074fc,0x107504)]);
assert.deepEqual(records.money, Array.from({length:100}, (_,i)=>rom.readUInt32LE(0x10a3f0+4*i)));
assert.deepEqual(records.offsets, Array.from({length:25}, (_,i)=>[rom.readInt16LE(0xf4468+4*i),rom.readInt16LE(0xf446a+4*i)]));
console.log("Adventure Log and wish tables matched.");
const D = RescueVerified;
const root = 0x4cb834;
const [zones, layouts, loot, wild, traps] = [0, 4, 8, 12, 16].map(offset => addr(root + offset));
assert.equal(D.pins.length, 64);
D.pins.forEach((pin, i) => assert.deepEqual(pin, [word(0xd3f14 + 4*i), word(0xd3f16 + 4*i)], "pin " + i));

// The supplied floor rows omit the reserved byte at 9 and floor number at 17.
const offsets = [0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,18,19,20,21,22];
assert.equal(D.floors.length, 64);
assert.equal(D.floors.flat().length, 1767);
D.floors.forEach((zone, z) => zone.forEach((row, j) => {
  const start = addr(zones + 4*z) + 16*(j+1);
  const refs = Array.from({length:7}, (_, i) => word(start + 2*i));
  const label = "zone " + z + " floor " + (j+1);
  assert.deepEqual([row[27], row[26], ...row.slice(21,26)], refs, label + " references");
  assert.deepEqual(row.slice(0,21), offsets.map(i => rom[layouts + 28*refs[0] + i]), label + " parameters");
}));
// Tile movement, trap dispatch, and explosion patterns in the US cartridge.
assert.deepEqual(RescueAIData.movement,Array.from({length:424},(_,i)=>rom[0x357b98+72*i+21]));
assert.equal(word(0x7ff68),0x2f0e); // Hidden trap roll fails on 0..14.
assert.equal(word(0x7ff2c),0x211c); // Trap Scarf
assert.equal(word(0x80630),0x2003);
assert.equal(word(0x80638),0x1cb4); // Add two to the Summon Trap count.
assert.equal(word(0x8063a),0x2008);
assert.deepEqual([0x805a8,0x80160,0x801c4].map(i=>word(addr(i))),[5,10,20]);
assert.equal(word(0x7df82),0x2115); // Damp
assert.equal(word(0x7dfbe),0x2804); // Rain
assert.equal(word(0x7e080),0x2010); // Indestructible terrain
assert.equal(word(0x7e1f0),0x2102); // Fire
const blastTable=addr(0xb4e8)+rom.readUInt32LE(0x7e19c)-rom.readUInt32LE(0xb4e4);
assert.deepEqual(RescueFloor.blastDamage,[0,1,2].map(i=>rom.readUInt32LE(blastTable+i*4)));
for(const radius of [1,2]){
  assert.equal(word(radius===1?0x803e6:0x80406),0x2300+radius);
  const base=addr(addr(0x7e18c)+4*radius),cells=new Set();
  for(let i=0;i<=(2*radius+1)**2;i++){
    const x=rom.readInt16LE(base+4*i),y=rom.readInt16LE(base+4*i+2);
    if(x===99)break;
    assert(Math.abs(x)<=radius&&Math.abs(y)<=radius);
    cells.add(x+","+y);
  }
  assert.equal(cells.size,(2*radius+1)**2);
}
// Weather setters write minimum durations. The first maximum wins a tie.
assert.equal(word(0x7e5b8),0x2808);
assert.equal(word(0x7e5bc),0x2008);
assert.equal(word(0x7eb16),0xda01);
assert.deepEqual([0x69ee4,0x69f00,0x69f4c].map(i=>rom.readUInt32LE(i)-rom.readUInt32LE(0x7eaf8)),[4,2,1]);
assert.deepEqual(RescueSquare.intervals,[0x71ba8,0x71c60].map(i=>word(addr(i))));
assert.deepEqual(RescueFloor.wildLimits,[0x71c84,0x71cb8].map(i=>word(addr(i))));
assert.equal(rom.readUInt32LE(0x4f0a0),rom.readUInt32LE(0x71c80)); // Monster House room
assert.equal(word(0x71b6c),0x2815); // Meteor Cave
assert.equal(word(0x6aa40),0x2c97); // Mew
console.log("424 movement records, trap damage, both explosion footprints, weather priority and spawn thresholds matched B24E.");
assert.equal(D.traps.length, 148);
D.traps.forEach((row, i) => assert.deepEqual(row,
  Array.from({length:20}, (_, j) => word(addr(traps + 4*i) + 2*j)), "trap table " + i));

assert.equal(RescueLoot.length, 178);
RescueLoot.forEach(({categories, choices}, i) => {
  const weights = Array(252).fill(0);
  for (const [id, weight] of categories) weights[id] = weight;
  for (const [id, weight] of Object.values(choices).flat()) weights[id+12] = weight;
  const actual = [];
  // A word over 30000 encodes a run of zero thresholds.
  for (let pos = addr(loot + 4*i); actual.length < 252; pos += 2) {
    const value = word(pos);
    if (value > 30000) actual.push(...Array(value-30000).fill(0));
    else actual.push(value);
  }
  assert.deepEqual(weights, actual, "item table " + i);
});
// B24E floor rank initialization, selection, visibility and arc treatment.
assert.equal(word(0x6ae14),0x2001);
assert.equal(word(0x6ae8e),0x2002);
assert.equal(word(0x7c7f6),0x7806);
assert.equal(word(0x7c978),0xda00);
assert.equal(word(0x7188e),0x2803);
assert.equal(word(0x71894),0x211a);
assert.equal(word(0x83a2e),0x2801);
for(const id of RescueIQ.ids){
  assert.equal(RescueIQData.skills[id].points,rom.readInt32LE(0x10a390+4*id));
  assert.equal(RescueIQData.groups[id],rom.readInt32LE(0x1076e4+4*id));
}
for(const [id,flags] of RescueIQData.targets.entries()){
  const p=0x30cc28+32*id;
  assert.equal(flags,rom[p+20]+2*rom[p+21]+4*rom[p+22]);
}
assert.equal(RescueSpawns.tables.length, 839);
RescueSpawns.tables.forEach((table, i) => {
  const rows = [];
  for (let pos = addr(wild + 4*i); word(pos) & 511; pos += 8) {
    assert.equal(word(pos+2),word(pos+4),"Monster House thresholds " + i);
    rows.push([word(pos) & 511, word(pos) >>> 9, word(pos+2)]);
  }
  assert.deepEqual(table, rows, "wild table " + i);
  const floor={params:{pokemon_spawn_idx:i}},scores=new Map();
  for(const [id,level] of rows){
    const base=rom.readInt32LE(0x357b98+72*id+32);
    scores.set(id,Math.max(scores.get(id)??-1,base+Math.trunc(base*(level-1)/10)));
  }
  // Count strictly better entries and earlier ties independently of runtime sorting.
  for(const [id,score] of scores){
    let weight=1;
    for(const [other,value] of scores)
      if(value>score||value===score&&rows.findIndex(r=>r[0]===other)<rows.findIndex(r=>r[0]===id))weight+=2;
    const name=RescueData.species[id]?.[0]??RescueLearnsets.species[id][0];
    assert.equal(RescueAI.expWeight(floor,{name}),weight,"Exp. Go-Getter "+i+" "+name);
  }
});
console.log("23 IQ requirements and groups, 105 item masks and 839 Exp. Go-Getter tables matched B24E.");
// Decode the B24E fixed-room stream independently of the game (080511F0).
// 0x0E escapes one action, other bytes pack an action and repeat count.
// 08051D76 indexes a 16-byte entry whose species halfword is at +8.
for(const [zone,depth,room] of [[3,13,2],[6,3,3],[10,3,4],[12,5,5],[14,5,6],[16,2,20],[16,3,7],[18,9,8],[19,40,22],[20,99,21],[21,20,23],[23,59,59],[23,99,9],[26,20,26],[26,50,65],[26,99,10],[27,15,17],[27,25,18],[27,35,19],[29,25,16],[34,30,12],[37,30,13],[35,20,58],[35,30,14],[60,30,56],[60,40,15],[36,10,51],[36,15,52],[36,20,53],[42,10,11],[33,20,57],[33,30,50],[41,15,64],[41,25,66],[59,50,54],[59,72,55],[53,15,24],[62,99,25]]){
  const row=addr(zones+4*zone)+16*depth;
  assert.equal(rom[layouts+28*word(row)+18],room);
  const start=addr(addr(0x49e908)+4*room),width=rom[start],height=rom[start+1];
  const cells=[];
  let p=start+3;
  while(cells.length<width*height){
    const byte=rom[p++];
    if(byte===14)cells.push(rom[p++]);
    else for(let i=0;i<=(byte&15);i++)cells.push(byte>>4);
  }
  assert.equal(cells.length,width*height);
  if([54,55,56,57,58,59,64,66].includes(room)){
    const action={54:77,55:78,56:76,57:79,58:80,59:74,64:86,66:88}[room];
    assert(cells.includes(action));
    const prize=Rescue.generate(1,depth,zone).treasure;
    assert.equal(cells.includes(12),!!prize.locked);
    assert.equal(prize.item,word(0xf6d20+16*action));
    continue;
  }
  if(zone===36||room===50){
    const [action,item,name]=room===50?[70,225,"Fly"]:{10:[72,231,"Dive"],15:[73,230,"Waterfall"],20:[71,226,"Surf"]}[depth];
    assert(cells.includes(action));
    assert.equal(word(0xf6d20+16*action),item);
    const treasure=Rescue.generate(1,depth,zone).treasure;
    assert.equal(treasure.item,name);
    assert.equal(!!treasure.locked,cells.includes(12));
    assert.equal(cells.includes(12),depth!==20);
    continue;
  }
  if(room===24||room===25){
    const action=room===24?59:75,i=cells.indexOf(action);
    assert(i>=0);
    const guest=word(0xf6d20+16*action+8),f=Rescue.generate(1,depth,zone);
    assert.equal(f.target,RescueData.species[guest][0]);
    assert.equal(f.goal,5+i%width+56*(5+Math.floor(i/width)));
    assert(!f.guards.length);
    continue;
  }
  if(room===65){
    assert(cells.includes(87));
    assert.equal(word(0xf6d20+16*87),54);
    assert.equal(Rescue.generate(1,depth,zone).treasure.item,54);
    continue;
  }
  if(room===26){
    const i=cells.indexOf(20);
    assert(i>=0);
    assert.equal(word(0xf6d20+16*20+8),333); // Medicham
    assert.equal(Rescue.generate(1,depth,zone).goal,5+i%width+56*(5+Math.floor(i/width)));
    continue;
  }
  const expected=[],rescuers=[];
  for(const [i,action] of cells.entries()){
    if(action<16)continue;
    const id=word(0xf6d20+16*action+8);
    if(!id)continue;
    const tile=5+i%width+56*(5+Math.floor(i/width));
    const entry=RescueSpawns.tables[word(row+2)].find(([n])=>n===id);
    assert(entry,"Missing boss spawn row "+id);
    if(zone===16&&id!==411)rescuers.push([tile,RescueData.species[id][0]]);
    else expected.push([tile,RescueData.species[id][0],entry[1]]);
  }
  const f=Rescue.generate(1,depth,zone);
  if(zone===16){
    assert.deepEqual(f.rescuers,rescuers);
    if(depth===2){
      assert.equal(f.goal,289);
      assert.equal(f.target,undefined);
      assert(!f.autoClear);
    }else assert(f.autoClear);
  }else if(zone===14){
    // The Ninetales meeting is a story event, with no opposing team.
    assert.equal(f.target,"Ninetales");
    assert.deepEqual(expected,[]);
    assert(!f.autoClear);
  }else assert(f.autoClear);
  assert.deepEqual(f.spawns.slice().sort((a,b)=>a-b).map(k=>[k,f.objects[k],f.levels[k]]),expected);
}
// These contiguous floor lists each start with a reserved row.
for(const z of [3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,23,26,27,28,29,31,32,33,34,35,36,37,38,40,41,42,43,44,45,46,53,56,57,58,59,60,62]){
  const n=(addr(zones+4*(z+1))-addr(zones+4*z))/16-1;
  assert.equal(Rescue.zones[z].floors.length,n,"Section length "+z);
}
assert.equal(Rescue.floorCount(5),13);
assert.equal(Rescue.floorCount(9),15);
assert.equal(Rescue.floorCount(11),14);
assert.equal(Rescue.floorCount(13),20);
assert.equal(Rescue.floorCount(15),26);
assert.equal(Rescue.floorCount(17),34);
assert.equal(Rescue.floorCount(19),40);
assert.equal(Rescue.floorCount(20),99);
// B99F rematch checks Mewtwo (150). An empty room displays the message
// at 0x103E40 and sets the dungeon exit flag in the routine at 0x866C4.
assert.equal(word(0x89ae8),0x2096);
assert.equal(addr(addr(0x89afc)+8),0x103e40);
assert.equal(addr(addr(0x8c67c)+8),0x103e40);
assert.equal(word(0x866ee),0x2001);
assert.equal(word(0x866f0),0x7088);
assert.equal(rom.readUInt32LE(0x866f8),0x0203b418);
assert.equal(word(0x89b38),word(0x89aa2));
assert.equal(word(0x89b3a),word(0x89aa4));
// Spinda switches to the recognition and fainting sequence only on case 2.
assert.equal(word(0x16da70),0x233b);
assert.equal(word(0x16db30),0x233b);
assert.equal(rom.readUInt32LE(0x16db44),2);
assert.equal(rom.readUInt32LE(0xa1b54),275);
assert.equal(RescueData.species[275][0],"Ho-Oh");
assert.equal(word(0xa203c),0x2002);
assert.equal(RescueScenes.FarewellHoOh.length,21);
// B24E checks species 417..419 and sets the same flag the stairs action reads.
assert.equal(Rescue.floorCount(21),20);
const restriction=0x109d30+16*21,meteor=Rescue.rules(21);
assert.deepEqual([meteor.items,meteor.party,meteor.turns],[rom[restriction+4],rom[restriction+5],word(restriction+12)]);
assert.equal(rom.readInt32LE(0x6949c),-417);
assert.equal(word(0x69396),0x2802);
assert.equal(rom.readUInt32LE(0x694a0),0x37fe);
assert.equal(rom.readUInt32LE(0x7306c),0x37fe);
assert.equal(word(0x73050),0x2815);
const reveal=addr(addr(0x694a4));
assert.equal(rom.toString("latin1",reveal,rom.indexOf(0,reveal)),"Deoxys was a mirage!\nA set of stairs appeared!");
for(let depth=1;depth<20;depth++){
  const f=Rescue.generate(1,depth,21);
  const forms=RescueSpawns.tables[f.params.pokemon_spawn_idx].filter(row=>row[2]);
  assert.deepEqual(forms.map(([id,level])=>[id,level]),[[417,35],[418,35],[419,35]]);
  assert.equal(f.spawns.length,1);
  assert(Rescue.mirageActive({zone:21},f));
  assert.equal(f.levels[f.spawns[0]],35);
}
// The four one-room layouts in Silver Trench are Monster Houses.
assert.deepEqual(D.floors[20].flatMap((row,i)=>row[0]===2?[i+1]:[]),[15,35,55,75]);
for(const depth of [15,35,55,75]){
  const f=Rescue.generate(1,depth,20);
  assert(f.house.tiles.includes(f.start));
  assert(f.house.tiles.includes(f.goal));
}
// Grimy Food dispatch, Belly gain, five penalties and the paired attack drops.
assert.equal(addr(0x47bb4+4*(84-1)),0x4813c);
assert.equal(word(0x48e12),0x221e);
assert.equal(word(0x48e1a),0x2005);
assert.deepEqual(Array.from({length:5},(_,i)=>addr(0x48e34+i*4)),[0x48e48,0x48e54,0x48e5e,0x48e6c,0x48e78]);
assert.deepEqual([word(0xf4e54),word(0xf4e56)],[2,5]);
assert.equal(word(0x48e86),0x2303);
assert.equal(word(0x48e98),0x2303);
// Base rates are signed thousandths. Species indices differ from Pokédex numbers.
const novice=Rescue.load({hero:"Squirtle",partner:"Treecko"});
// B24E TryRecruitMonster reads signed thousandths and uses the attacker's
// level. A sticky Friend Bow fails HasHeldItem, even while equipped.
assert.equal(addr(0x6f848),0xf5008);
assert.equal(addr(0x6f84c),0xf5700);
const bowBonus=word(addr(0x6f848));
assert.equal(bowBonus,100);
for(let level=1;level<=100;level++)
  assert.equal(RescueFriends.bonus(level),word(addr(0x6f84c)+2*level),"level "+level);
for(let id=1;id<=416;id++){
  const row=0x357b98+72*id,name=RescueLearnsets.species[id][0];
  assert.equal(RescueFriends.size(name),rom[row+9],name+" body size");
  assert.equal(RescueFriends.home(name).id,rom[row+22],name+" Friend Area");
  assert.equal(RescueFriends.rate(novice,name),rom.readInt16LE(row+64),name+" base rate");
}
console.log("416 recruitment rows, 100 level bonuses and Friend Bow bonus matched B24E.");
assert.equal(rom.toString("latin1",0x115d46,0x115d58),"Water-type Pokémon");
assert.equal(Rescue.floorCount(27),99);
assert.equal(Rescue.floorCount(28),25);
assert.equal(Rescue.floorCount(29),25);
assert.equal(Rescue.floorCount(36),20);
// B24E Mt. Freeze, its peak, the Murky Cave judgment and homecoming.
assert.equal(Rescue.floorCount(13),20);
assert.equal(Rescue.floorCount(40),19);
assert.deepEqual(D.floors[13].map(row=>row[2]),Array(15).fill(47));
assert.deepEqual(D.floors[14].map(row=>row[2]),[47,47,47,47,69]);
assert.deepEqual(D.floors[40].map(row=>row[2]),Array(19).fill(4));
assert.equal(word(0x1dd5a0),0x2c3c);
assert.deepEqual(RescueSceneRewards[40],[word(0x1dd5a4)]);
assert.equal(RescueItems.label(word(0x1dd5a4)),"Mobile Scarf");
assert.equal(RescueFriends.home("Gardevoir").id,rom[0x357b98+72*307+22]);
assert.equal(RescueDirection.beats[40][RescueDirection.verdictLength-1][0],"220/2");
assert.equal(RescueDirection.beats[40][RescueDirection.verdictLength][0],"101/91");
// Ability checks, counter threshold, duration, flee vs. display branches.
assert.equal(word(0x744da),0x210b);
assert.equal(word(rom.readUInt32LE(0x74614)-0x8000000),250);
assert.equal(word(0x74504),0x227f);
assert.equal(word(0x714b6),0x212b);
assert.equal(word(0x714d4),0xda00);
assert.equal(word(0x71572),0xdc00);
assert.equal(word(0x44a26),0x2132);
assert.equal(word(0x53808),0x2801); // hostile treatment
assert.equal(word(0x53822),0x42a5); // direct hit on holder
assert.equal(namingText(rom.readUInt32LE(rom.readUInt32LE(0x53850)-0x8000000)-0x8000000),"A Lightningrod took the move!");
assert.equal(word(0x6f6a8),0x382c); // first challenge room, Team Shifty
assert.equal(word(0x6f6ae),0x2804);
assert.equal(word(0x6f6ba),0xd122); // leader change unlocked
for(let z=75;z<=95;z++){
  const i=0x109d30+16*z,d=Rescue.rules(z);
  assert.deepEqual([+d.recruit,d.rescues,d.items,d.party,+d.reset,+d.money,
    +RescueActions.switchZones.includes(z),+d.twoPart,d.requires,d.turns],
    [rom[i+2],rom.readInt8(i+3),...rom.subarray(i+4,i+10),rom[i+11],word(i+12)],"Dojo "+z);
}
// Optional dungeons and Wonder Mail. Compare entry restrictions to B24E.
for(const z of [31,32,33,38,41,43,44,45,46,53,56,57,58,59,62]){
  const base=0x109d30+16*z,d=Rescue.rules(z);
  assert.deepEqual([+d.recruit,d.rescues,d.items,d.party,+d.reset,+d.money,d.requires,d.turns],
    [...rom.subarray(base+2,base+8),rom[base+11],word(base+12)],"Entry rules "+z);
}
assert.equal(Rescue.floorCount(58),99);
assert.equal(Rescue.floorCount(62),99);
assert.equal(RescueFriends.home("Celebi").id,rom[0x357b98+72*276+22]);
for(const [at,key] of [[0x8c75c,"celebiOffer"],[0x8c844,"celebiConfirm"]]){
  const menu=addr(at+4);
  assert.equal(menu,addr(at)+4);
  assert.deepEqual(RescueScenes[key].slice(1),[menu,menu+8].map(i=>rom.toString("latin1",addr(i),rom.indexOf(0,addr(i)))));
}
assert.equal(word(0x8c840),0x2000); // Reconsider selects the first prompt again.
assert.equal(word(0x8c8a4),0x2002); // Confirmed refusal also ends the expedition.
// Western Cave shares the Surf requirement. B59F has a locked item chamber.
assert.deepEqual(D.floors[23].flatMap((row,i)=>i&&row[2]===D.floors[23][i-1][2]?[]:[[i+1,row[2]]]),
  [[1,27],[28,23],[40,38]]);
for(const z of [23,26,34,37,35,60]){
  assert.equal(Rescue.floorCount(z),[23,26].includes(z)?99:z===60?40:30);
  const restriction=0x109d30+16*z;
  assert.equal(rom[restriction+11],8); // Surf
  assert.equal(Rescue.rules(z).requires,rom[restriction+11]);
}
// Medicham reward, Jirachi item test and bag / held-item scan bounds.
assert.equal(word(0x1dad4c),54);
assert.equal(word(0x8b422),0x2036);
assert.equal(word(0x860ca),0x2d13);
assert.equal(word(0x86116),0x2d03);
assert.deepEqual(D.floors[26].flatMap((row,i)=>i&&row[2]===D.floors[26][i-1][2]?[]:[[i+1,row[2]]]),
  [[1,3],[14,7],[30,12],[40,30],[50,31],[60,40],[70,45],[80,57],[90,58]]);
for(const [offset,label] of [[0xf8128,"Stairs"],[0xf7ec8,"Proceed"],[0xf7f30,"Info"],
  [0xfe734,"Others"],[0xfe850,"Message log"],[0xfe9fc,"Mission objectives"],
  [0xfea14,"Recruitment search"],[0xfea48,"Hints"],[0xfe8e0,"Game Options"]])
  assert.equal(namingText(offset),label);
assert.equal(namingText(0xf809c).replace("~2c",","),"Stairs leading to the next floor.\nIf you are on the final floor, you will\nescape from the dungeon.");
const visitors=[];
for(let at=0x10ad0c;at<0x10ad0c+12*4;at+=4)
  if(!rom[at+2]&&rom[at+3])visitors.push(RescueLearnsets.species[rom.readUInt16LE(at)][0]);
assert.deepEqual(visitors.sort(),[...RescueRecords.visitors].sort());
const mandatory=Object.keys(Rescue.zones).filter(z=>!rom[0x109d30+16*z+10]).map(Number);
assert.deepEqual(mandatory,[26,27,34,35,37,58,60]);
for(const id of Object.keys(Rescue.zones))assert.equal(!!Rescue.rules(id).saveRequired,mandatory.includes(+id));
for(const [offset,label] of [[0xf7ea8,"Quicksave"],[0xf7ea0,"Give Up"],[0xfe9d0,"Quicksave or Give Up"],
  [0xe7668,"Resuming from quicksave."],[0xe780c,"Quicksave data deleted."]])
  assert.equal(namingText(offset),label);
console.log("Seven required departure saves and quicksave menu strings matched B24E.");
// Four mask bits in B24E order. Each HM points at the matching move record.
for(const [i,name] of ["Fly","Dive","Waterfall","Surf"].entries()){
  const id=rom[0x108f4a+i];
  assert.equal(RescueItems.hmId(name),id);
  assert.equal(RescueCombat.items[id].move,word(0x108f42+2*i));
}
const gated=Object.keys(Rescue.zones).filter(z=>rom[0x109d30+16*z+11]);
assert.equal(gated.length,12);
for(const z of gated)assert.equal(Rescue.rules(z).requires,rom[0x109d30+16*z+11]);
assert.equal(namingText(0x100450),"The Music Box played a beautiful melody~2c\nthen crumbled away...");
console.log("All 12 HM gates, four HM/move pairs and the Music Box use message matched B24E.");
// The initial spawn pass checks the Music Box (122) and Mew (151).
assert.equal(word(0x6b6e6),0x207a);
assert.equal(word(0x6b6f2),0x2097);
for(const at of [0x6b70c,0x6b780,0x6aa64,0x6bd9c])assert.equal(rom.readUInt32LE(at),0x37ff);
// Compare species 151, branch around the writes for other recruits,
// then set gDungeon->exit and the Mew-specific return reason.
assert.equal(rom.subarray(0x6fcdc,0x6fcee).toString("hex"),"972806d10c4a116801200871116803204874");
assert.equal(rom.readUInt32LE(0x6fd14),0x0203b418);

for(let depth=1;depth<=99;depth++){
  const table=word(addr(zones+4*27)+16*depth+2);
  const row=RescueSpawns.tables[table].find(([id,,w])=>id===151&&w);
  assert.equal(row?.[1],depth>=36&&depth<=98?40:undefined,"Mew B"+depth+"F");
}
// The status help for bad poison, poison and burns specifies the floor transition cure.
for(const at of [0x111637,0x11170b,0x1117af])
  assert.equal(rom.toString("ascii",at,at+10),"next floor");
// Parallel Friend Area records and name pointers. Southern Island is ID 55.
RescueScripted.areas.forEach(({name,capacity,unlock,price},index)=>{
  const id=index+1,row=0x10aa90+8*id,start=addr(0x1139d0+4*id);
  assert.equal(rom.toString("latin1",start,rom.indexOf(0,start)),name);
  assert.deepEqual([word(row),word(row+2),rom.readUInt32LE(row+4)],[capacity,unlock,price],name);
});
assert.equal(RescueStory.shop["Southern Island"],9500);
console.log("Section lengths, fixed encounters, Solar Cave HMs, Friend Areas and Buried Relic Mew floors matched B24E.");
let compared = 0;
const skipped = [];
for (let i = 0; i < 422; i++) {
  const name = RescueLearnsets.species[i][0], stats = RescueBattle.profiles[name];
  if (!stats) { skipped.push([i,name]); continue; }
  assert.deepEqual([stats.hp,stats.atk,stats.spAtk,stats.def,stats.spDef],
    [30,36,38,40,42].map(off => word(0x357b98 + 72*i + off)), "base stats " + i);
  compared++;
}
console.log("ROM tables matched. Base stat rows compared", compared, "without a profile", skipped);

// Independent of the move and item importers. The first accuracy byte
// sits at +14. The critical rate is at +19, not the AI chance at +16.
const types = "None Normal Fire Water Grass Electric Ice Fighting Poison Ground Flying Psychic Bug Rock Ghost Dragon Dark Steel".split(" ");
const moveBytes = {weight:13, first:14, accuracy:15, aiChance:16, strikes:17, crit:19,
  coat:20, snatch:21, mouth:22, frozenAI:23, ignoresTaunt:24, range:25};
assert.equal(RescueCombatData.moves.length, 413);
RescueCombatData.moves.forEach((move, i) => {
  const pos = 0x3679a0 + 36*i;
  assert.equal(RescueEffects.caps[i],rom[pos+18],"Ginseng limit " + i);
  assert.deepEqual([move.power, move.type, move.target, move.aiTarget, RescueLearnsets.moves[i][1]],
    [word(pos+4), types[rom[pos+6]], word(pos+8), word(pos+10), rom[pos+12]], "move " + i);
  for (const [field, offset] of Object.entries(moveBytes))
    assert.equal(Number(move[field]), rom[pos+offset], "move " + i + " " + field);
});
// Called move records contain a move ID and a function pointer. Only read
// the data. Exercise the same selectors used by player and AI moves.
{
  const E=RescueEffects,C=RescueCombat;
  const a=C.unit("Squirtle",30),ctx={f:{params:{}},list:[a]};
  for(const [name,start,count] of [["Metronome",0xf59c8,105],["Nature Power",0xf5d10,75]]){
    for(let i=0;i<count;i++){
      ctx.f.params.tileset=i;
      const selected=E.called(ctx,a,null,name,{int:n=>{assert.equal(n,count);return i;}});
      assert.equal(selected,RescueLearnsets.moves[word(start+i*8)][0],name+" row "+i);
    }
  }
  for(const [name,key,addr] of [["Reflect","reflect",0xf4e80],["Light Screen","screen",0xf4e84],
    ["Safeguard","safeguard",0xf4e88],["Mist","mist",0xf4e8c],["Magic Coat","coat",0xf4e90],
    ["Counter","counter",0xf4e98],["Bide","bide",0xf4e9c],["Snatch","snatch",0xf4ea8],["Mirror Move","reflectMoves",0xf4f18]]){
    for(let i=0;i<word(addr+2)-word(addr);i++){
      a.fx={};
      assert(C.hit(a,a,name,{},()=>i/(word(addr+2)-word(addr))).affected);
      assert.equal(a.fx[key],word(addr)+i+1,name);
    }
  }
  for(let i=1;i<=3;i++){
    a.fx={stockpile:i};a.hp=1;a.max=100;
    C.hit(a,a,"Swallow",{},()=>0);
    assert.equal(a.hp-1,rom.readInt32LE(0xf51d4+4*i));
  }
  console.log("105 Metronome and 75 Nature Power rows, Bide, Snatch, Mirror Move and Swallow matched B24E.");
}
assert.equal(RescueCombatData.items.length, 240);
RescueCombatData.items.forEach((item, i) => {
  const pos = 0x30cc28 + 32*i;
  assert.deepEqual([item.price, item.sell, item.category, item.move],
    [rom.readUInt32LE(pos+4), rom.readUInt32LE(pos+8), rom[pos+12], word(pos+24)], "item " + i);
});

// DoEndOfTurnEffects (080740E0) increments before looking up the threshold.
// Keep values above 100 as stored so the comparison detects shifted rows.
assert.equal(word(0x740e0),0x2116);
assert.equal(word(0x740fa),0x2813);
assert.equal(word(0x74102),0x2064);
const warpBase=addr(0x74350);
assert.deepEqual(RescueAI.warpChances,Array.from({length:20},(_,i)=>word(warpBase+i*2)));
assert.equal(word(0x53856),0x212c); // Pass Scarf
assert.equal(word(addr(0x538c4)),2);
assert.equal(word(0x6d990),0x2110); // Joy Ribbon
assert.equal(word(0x124e),0x2064);
assert.equal(word(0x1254),0x2831);
assert.equal(word(0x1268),0x2c00+RescueBag.size-1);
const outside=RescueCombatData.items.map((_,id)=>id).filter(id=>!RescueItems.catalog.includes(id));
assert.deepEqual(outside,[0,36,50,51,52,105,194,210,216,220,233,234,235,236,237,238,239]);
assert.equal(RescueItems.catalog.length,223);
console.log("240 item records, Warp Scarf table, Pass Scarf cost, Joy Ribbon and loss loop matched B24E.");

// Trace the explicit unsupported-status return in an in-memory copy only.
// No disk changes or mutation of the live combat object. This is a list
// for review, not a claim that every other move works in every context.
const source = fs.readFileSync(require.resolve("../game/rescue-combat.js"), "utf8");
const fallback = "if(name&&nonDamage.has(normalize(name)))return false;";
assert(source.includes(fallback), "Recheck status fallback after combat changes");
const instrumented = source.replace("window.RescueCombat=", "")
  .replace("return {change,unit", "return {support,change,unit")
  .replace(fallback, 'if(name&&nonDamage.has(normalize(name)))return "fallback";');
const probe = require("node:vm").runInThisContext(instrumented);
const moves = RescueLearnsets.moves.map(([name], id) => [id, name])
  .filter(([,name]) => probe.support(probe.unit("Pikachu",40), probe.unit("Bulbasaur",40), name, {}) === "fallback");
const items = RescueItems.additional.map(id => [id, RescueCombatData.items[id].name]).sort((a,b) => a[0]-b[0]);
console.log("Status fallback", moves.length, JSON.stringify(moves));
console.log("Additional bag IDs", items.length, JSON.stringify(items));

const counts = {}, substitutes = {22:0,26:0,73:0};
let weather = 0;
for (const [key, zone] of Object.entries(Rescue.zones)) {
  for (let floor = 1; floor <= zone.floors.length; floor++) {
    const f = Rescue.generate(1, floor, Number(key));
    if(["5","6","7","9","10","11","12","13","14","17","18","19","20","21","23","26","27","28","29","31","32","33","34","35","36","37","38","40","41","43","44","45","46","53","56","57","58","59","60","62"].includes(key))assert.equal(f.theme,D.floors[key][floor-1][2]);
    counts[f.layout] = (counts[f.layout] || 0) + 1;
    if (f.params?.weather) weather++;
    if (Object.hasOwn(substitutes, f.theme)) substitutes[f.theme]++;
  }
}
console.log("Runtime observations at preseed 1", {counts, weather, substitutes});

// SUB3, SUB5 and SUB6 each exit EVENT_DIVIDE_NEXT_DAY after dispatch.
for(const [i,[variable,episode,scene]] of [[6,36,285],[8,44,306],[9,46,312]].entries()){
  const p=0x122aac+i*0x60;
  assert.equal(rom[p],0xb9);
  assert.equal(word(p+2),variable);
  assert.equal(rom.readUInt32LE(p+4),episode);
  assert.equal(rom.readUInt32LE(p+8),1);
  assert.equal(rom[p+0x30],0x1b);
  assert.equal(word(p+0x32),scene);
  assert.equal(rom[p+0x40],0xf0);
}
assert.deepEqual([0x1e46,0x1f20].map(p=>word(p)-0x2000),["Dive","Surf"].map(RescueItems.hmId));
assert.deepEqual([0x1e7a,0x1e8e,0x1ea2,0x1eb6,0x1eca,0x1ee6,0x1ef2,0x1f68,0x1fec].map(p=>word(p)-0x2000),
  ["Furnace Desert","Boulder Cave","Dragon Cave","Secretive Forest","Serene Sea","Aged Chamber AN","Aged Chamber O?",
    "Southern Island","Sky Blue Plains"].map(name=>RescueFriends.areas.find(a=>a.name===name).id));
assert.deepEqual([0x1f9e,0x1faa,0x1fb6].map(p=>RescueLearnsets.species[word(p)-0x2000][0]),["Articuno","Zapdos","Moltres"]);
assert.equal(RescueLearnsets.species[(word(0x2096)-0x2000)*2][0],"Lugia");
assert.equal(RescueLearnsets.species[rom.readUInt32LE(0x20e4)][0],"Ho-Oh");
assert.deepEqual([0x1f80,0x1fde,0x1fe0,0x202c,0x206e].map(word),[0x2130,0x2121,0x2203,0x2122,0x2134]);
for(const pointer of [0xa1a64,0xa1bd0,0xa1c28,0xa1f7c]){
  const p=addr(pointer),name=RescueLearnsets.species[word(p+4)][0];
  const moves=[12,14,16,18].map(offset=>word(p+offset)).filter(Boolean);
  const level=word(p+22);
  assert.deepEqual(RescueStory.gifts[name],[level,...moves],name);
  const stats=RescueProgress.stats(name,level);
  assert.deepEqual([stats.hp,stats.atk,stats.spAtk,stats.def,stats.spDef],
    [20,26,28,30,32].map(offset=>word(p+offset)),name);
  assert.equal(RescueGrowth[name][1][level-1],rom.readUInt32LE(p+36),name);
}
console.log("Three morning branches, nine Friend Area checks, story gates and four postgame recruits matched B24E.");

// Red's hint loop ends at index 6. The next table slot is for touch controls.
const menuText=p=>rom.toString("latin1",p,rom.indexOf(0,p)).replaceAll("~2c",",").replaceAll("~27","'");
assert.equal(word(0x65d94),0x2c00+Rescue.hints.length-1);
assert.equal(addr(0x65db8),0xff774);
assert.equal(addr(0x65f38),0xff7ec);
Rescue.hints.forEach(([title,body],i)=>{
  assert.equal(title,menuText(addr(0xff774+4*i)));
  const text=menuText(addr(0xff7ec+4*i));
  if(i===0)assert(text.includes("Display message log"));
  else if(i===1)assert(text.includes("move only diagonally"));
  else assert.equal(body,text);
});
for(const [i,p] of [0xfe764,0xfe788,0xfe7a8,0xfe7c0,0xfe7e4,0xfe808].entries()){
  const [name,,options]=Rescue.dungeonOptions[i];
  assert.deepEqual(menuText(addr(p)).split(/#=../),[name,...options]);
}
assert.equal(menuText(addr(addr(0x661e0))),"Potential recruits");
assert.equal(menuText(addr(addr(0x66254))),"Recruited Pokémon");
assert.equal(word(0x5329a),0x2800+Rescue.logLimit-1); // write wrap
assert.equal(word(0x533bc),0x3400+Rescue.logLimit); // read wrap
assert.equal(word(0x533b6),0x3c08); // start eight entries back
assert.equal(word(0x533c6),0x2707); // draw indices 7 through 0
console.log("Seven Red hints, six option rows, recruitment tabs and 20-entry message log matched B24E.");
const missionZones=[0,1,2,3,4,5,7,8,9,11,13,15,17,null,42,53,19,20,21,7,34,37,35,60,23,29,28,27,26,13,40];
missionZones.forEach((zone,i)=>{
  if(zone!=null)assert.equal(Rescue.missionText[zone],menuText(addr(0x109994+8*i)));
});
assert.equal(Rescue.mission({run:{zone:2,revisit:true}}),menuText(0xe1f54));
console.log("Story mission labels and the free exploration objective matched B24E.");
