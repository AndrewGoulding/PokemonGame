"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const driver=Number(process.argv.find(a=>a.startsWith("--driver="))?.slice(9)??8);
assert(Kart.drivers[driver]);
const map=WORLD_MAPS.MushroomKingdom;
assert.equal(Kart.routes.length,40);
assert.equal(Kart.drivers.length,9);
assert.deepEqual(Kart.cups.slice(0,10).flatMap(c=>c.indices).sort((a,b)=>a-b),Kart.routes.map((_,i)=>i));
assert.deepEqual(Kart.cups.at(-1).indices,[0,1,2,3]);
// Offline canvases must get the same pixels as the regular PNGs.
function checkImage(name){
  const path="assets/kart/"+name,fs=require("node:fs");
  const png=fs.readFileSync(path);
  const document={currentScript:{}};
  require("node:vm").runInNewContext(fs.readFileSync(path+".js","utf8"),{document});
  assert(document.currentScript.image==="data:image/png;base64,"+png.toString("base64"),name);
  return png;
}
const driverSheet=checkImage("drivers.png");
assert.deepEqual([driverSheet.readUInt32BE(16),driverSheet.readUInt32BE(20)],[25*64,8*64+16]);
checkImage("hud.png");
checkImage("rescue.png");
checkImage("cups.png");
{
  const wallet={kingdomCoins:10};
  const race=Kart.start(0,driver,false);
  const cpu=race.bots[0];
  race.money=[race,cpu].map(({x,y})=>({x,y,kind:0,cool:0}));
  race.coins=98;
  Kart.tick(race,{});
  assert.equal(race.coins,99);
  assert(race.money[0].taken && !race.money[1].taken);
  race.coins=0;
  assert.equal(Kart.collect(race,wallet),0);
  const last={priorCoins:27+30+25,coins:20,done:true};
  assert.equal(Kart.collect(last,wallet),102);
  assert.equal(Kart.collect(last,wallet),0);
  assert.equal(wallet.kingdomCoins,112);
  assert.equal(Kart.collect({coins:3,trial:true},wallet),0);
  wallet.kingdomCoins=Player.MAX_REALM_BALANCE-1;
  assert.equal(Kart.collect({priorCoins:27,coins:4},wallet),1);
}
for(const [i,[,id]] of Kart.routes.entries()){
  const {size}=Kart.start(i,0,true).track;
  const png=checkImage("track_"+id+"_"+size+"x"+size+".png");
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
}
for(const sign of map.signs){
  assert(World.blockAt(map.name,sign.x,sign.y).collision);
  assert(!World.blockAt(map.name,sign.x,sign.y+(sign.y===6?1:-1)).collision);
}
assert(!World.blockAt("RealmHub",Kart.gate.x,Kart.gate.y-1).collision);
assert(World.blockAt("RealmHub",Kart.gate.x,Kart.gate.y).collision);
function drive(r){
  let best=r.d,lastProgress=0;
  // The test driver brakes earlier on ice, so allow long icy courses more time.
  const budget=[12,18,36].includes(+r.track.id)?32000:16000;
  for(let frame=0;frame<budget&&!r.done;frame++){
    if(r.d>best+20){best=r.d;lastProgress=frame;}
    // If the test driver circles or keeps falling, approach more slowly.
    if(frame-lastProgress>850){
      Kart.tick(r,{reset:true});lastProgress=frame;continue;
    }
    const stuck=frame-lastProgress>420;
    const target=r.track.at(r.d+(stuck?7:Math.max(8,r.speed*.36)));
    const a=Math.atan2(target.y-r.y,target.x-r.x)-r.angle;
    const error=Math.atan2(Math.sin(a),Math.cos(a))-r.motion.steer*.000082;
    const ice=r.track.tile(r.x,r.y)===0x4e;
    const slow=ice? r.speed>(stuck?10:Math.abs(error)>.18?12:24):stuck?r.speed>(Math.abs(error)>.55?7:22):Math.abs(error)>.36&&r.speed>25;
    Kart.tick(r,{use:!r.trial&&frame%30===1,a:!slow,brake:slow,left:error<-.055,right:error>.055});
  }
}

// Drive the selected racer around each course with actual left/right/gas/brake inputs.
// No position changes, waypoint snapping, or speed overrides in this test.
for(let i=0;i<Kart.routes.length;i++){
  const r=Kart.start(i,driver,true);
  assert.equal(r.bots.length,0);
  assert.equal(r.uses,3);
  drive(r);
  assert(r.done&&r.lap===3,r.track.name);
  const time=r.clock;
  Kart.tick(r,{a:true});
  assert.equal(r.clock,time);
  const gp=Kart.start(i,driver,false);
  assert.equal(gp.bots.length,7);
  assert.equal(gp.money.length,50);
  assert(gp.boxes.length>0);
  assert.equal(gp.motion.spec,KART_ROM.drivers[driver===8?0:driver]);
  for(let j=0;j<2;j++){
    Kart.tick(gp,{a:true});
    assert.equal(gp.y,gp.safe.y);
  }
  Kart.tick(gp,{a:true});
  assert(gp.y<gp.safe.y);
}
const peach=Kart.cups[0].indices[0];
for(const id of [0,1,2,3,4,5,7,10,11,12]){
  const r=Kart.start(peach,driver,false);
  r.item=id;r.uses=1;
  r.bots[0].item=5;r.bots[0].uses=1;
  Kart.tick(r,{use:true});
  if(id===7)assert(r.boost);
  else if(id===10)assert(r.star);
  else if(id===11)assert(r.ghost===360&&r.item===5);
  else if(id===12)assert(r.bots.every(b=>b.shrink));
  else assert(r.shots.length||r.bots.some(b=>b.hit));
}
const gp=Kart.start(peach,8,false);
gp.boxes[0].x=gp.x;gp.boxes[0].y=gp.y;
Kart.tick(gp,{});
assert(gp.wait&&gp.item===null);advance(gp,157);
assert.notEqual(gp.item,null);
const hazard=gp.hazards[0];
hazard.x=gp.x;hazard.y=gp.y;
Kart.tick(gp,{});
assert.equal(gp.hit,8);
assert(gp.motion.velocity>0);
const r=Kart.start(peach,8,true);
for(let i=0;i<90;i++)Kart.tick(r,{a:true});
Kart.tick(r,{a:true,use:true});
assert(r.boost&&r.uses===2);
Kart.tick(r,{reset:true});
assert.equal(r.motion.velocity,0);
assert.equal(r.x,r.safe.x);
const p=Player.create("RACER");
p.location={...Kart.spawn};p.realms.area="hub";
Object.assign(p.flags,{kartTime0:42.91,kartWins:2,kartScore:31});
const saved=Player.load(JSON.parse(Player.serialize(p))).player;
assert.equal(saved.location.map,map.name);
assert.equal(saved.flags.kartTime0,42.91);
assert.equal(saved.flags.kartWins,2);
assert.equal(saved.flags.kartScore,31);
console.log(Kart.drivers[driver][0]+" completed all 40 trials. GP starts, items, hazards and RPG saves passed.");

// Read both independent copies of the US cartridge's cup order. Slots
// 20–23 are not races. The two groups index different map banks.
const zip=require("node:fs").readFileSync("Mario Kart_ Super Circuit.zip");
const start=30+zip.readUInt16LE(26)+zip.readUInt16LE(28);
const rom=require("node:zlib").inflateRawSync(zip.subarray(start,start+zip.readUInt32LE(18)));
assert.equal(rom.toString("ascii",172,176),"AMKE");
for(const base of [0xe7464,0x331844]){
  for(const [cup,{indices}] of Kart.cups.slice(0,10).entries()){
    for(const [slot,index] of indices.entries()){
      const pos=(cup<5?cup:cup+1)*4+slot;
      const menu=rom.readUInt32LE(base+4*pos);
      const id=cup<5?menu+20:menu-32;
      assert.equal(+Kart.routes[index][1],id);
      const header=0x258000+rom.readUInt32LE(0x258000+id*4);
      assert.equal(rom[header+4],cup<5?2:1);
    }
  }
}
assert.deepEqual(Kart.cups[0].indices.map(i=>Kart.routes[i][0]),
  ["Peach Circuit","Shy Guy Beach","Riverside Park","Bowser Castle 1"]);
console.log("All 40 cup slots match both AMKE tables and the correct map banks.");

// Independently check the input tables, fixed-point scaling and velocity bands.
for(let i=0;i<8;i++){
  for(let cc=0;cc<3;cc++){
    const m=KartMotion.setup(i,cc);
    assert.equal(m.limit,rom.readInt32LE(0xebf58+4*i)+rom.readInt16LE(0xec7c0+2*cc));
    for(let band=0;band<16;band++){
      m.velocity=(band*64)<<16;m.accel=0;
      const old=m.velocity;
      KartMotion.step(m,{a:true},64,64,false);
      if(old<(m.limit+66)*65536){
        const gas=rom.readInt16LE(0xebf78+i*32+2*band);
        assert.equal(m.velocity,old);
        assert.equal(m.accel,gas*(cc===2?24:16)*256);
      }
    }
    m.velocity=512<<16;m.accel=0;
    KartMotion.step(m,{brake:true},64,0,false);
    assert.equal(m.accel,-16*65536);
    KartMotion.step(m,{brake:true},64,0,false);
    assert.equal(m.velocity>>16,496);
    KartMotion.step(m,{left:true},64,0,false);
    assert.equal(m.steer,-rom.readInt16LE(0xec0d8+i*32+4));
  }
}
console.log("AMKE acceleration, speed limits, steering and braking passed.");
const m=KartMotion.setup(8);
m.velocity=800<<16;
KartMotion.step(m,{a:true},0x5a,0,false);
assert.equal(m.accel,-24*65536);
KartMotion.step(m,{a:true},0x40,0,"dash");
assert.equal(m.velocity>>16,776);
KartMotion.step(m,{a:true},0x40,0,"dash");
assert.equal(m.velocity>>16,826);
KartMotion.slide(m,1,7);
assert.equal(m.slip,-640);
KartMotion.slide(m,-1,7);
assert.equal(m.slip,0);
assert.deepEqual([0,4,5,20,21,36,37,64,99].map(KartMotion.coinBonus),
  [0,2,0,30,39,54,52.5,66,0]);

// Independently resolve the local kind in every placed object and read
// the course-specific item budget directly from the cartridge.
const read32=offset=>rom.readUInt32LE(offset);
const ptr=offset=>read32(offset)-0x8000000;
let count=0;
for(const [i,[,id]] of Kart.routes.entries()){
  const race=Kart.start(i,driver,false);
  const map=0x258000+read32(0x258000+4*Number(id));
  const slot=Number(id)-24;
  const cap=slot<0?8:rom[ptr(0x44194+4*slot)];
  assert.equal(race.track.raw.capacity,cap);
  let p=map+read32(map+140);
  for(const h of race.hazards){
    const code=read32(ptr(ptr(0x53de8+slot*4)+4)+4*rom[p]);
    assert(h.type&&code===h.code,id+" object "+h.kind);
    assert.deepEqual([h.x,h.y,h.gate],[rom[p+1]*2+1,rom[p+2]*2+1,rom[p+3]]);
    p+=4;count++;
  }
  assert.equal(rom[p],0);
}
console.log(count+" course objects and 40 item budgets match AMKE.");
const trial=id=>Kart.start(Kart.routes.findIndex(t=>+t[1]===id),driver,true);
function advance(r,n){for(let j=0;j<n;j++)Kart.tick(r,{});}
const castle=trial(27),lava=castle.hazards.find(h=>h.code===0x820000);
const crusher=castle.hazards.find(h=>h.code===0x810000);
advance(castle,33);
assert.equal(lava.height,24);
// The first drop lands on frame 58 of the trial, then rests.
assert.equal(crusher.height,32);
advance(castle,25);
assert(crusher.strike);
assert.equal(crusher.height,0);
advance(castle,43);
assert(lava.hidden);
assert.equal(crusher.height,0);
const beach=trial(25),crab=beach.hazards.find(h=>h.code===0x800001);
const bomb=beach.hazards.find(h=>h.code===0x840000);
advance(beach,1);
assert.equal(bomb.height,40);
advance(beach,52);
assert(bomb.blast&&!bomb.hidden);
advance(beach,32);
assert(bomb.hidden);
advance(beach,65);
assert.equal(crab.y,crab.oy+150/8);
assert.equal(crab.x,crab.ox);
advance(beach,230);
assert.equal(crab.y,crab.oy);
const rainbow=trial(39),spark=rainbow.hazards.find(h=>h.code===0x970000);
advance(rainbow,65);
assert.equal(spark.height,0);
advance(rainbow,16);
assert.equal(spark.height,21.25);
advance(rainbow,26);
assert(spark.hidden);

// Resolve the leader's two draws independently with integer arithmetic.
for(const seed of [0,1,23,0xffffffff]){
  const r=Kart.start(peach,driver,false,1,seed);
  r.bots=[];
  r.boxes=[{x:r.x,y:r.y,kind:1,cool:0}];
  Kart.tick(r,{});
  advance(r,157);
  let state=BigInt(seed);
  function next(){
    state=(state*BigInt(read32(0x43858))+BigInt(read32(0x4385c)))&0xffffffffn;
    return Number((state>>16n)&32767n);
  }
  const base=next()&1?0xece1c:0xece50;
  let draw=next()%64,p=base;
  while((draw-=rom.readUInt16LE(p+2))>=0)p+=4;
  assert.equal(r.item,rom.readUInt16LE(p)-0x1000);
  assert.equal(r.seed,Number(state));
}

// A full pool must skip projectile awards, even for a leader who
// would normally receive a banana or green shell.
const full=Kart.start(peach,driver,false,1,0);
full.bots=[];
full.boxes=[{x:full.x,y:full.y,kind:1,cool:0}];
full.shots=Array.from({length:full.track.raw.capacity},()=>({kind:5,x:0,y:0,life:90}));
Kart.tick(full,{});
advance(full,40);Kart.tick(full,{use:true});
assert.equal(full.item,7);
const later=trial(42);
advance(later,37);
assert(later.hazards.find(h=>h.code===0x820005).hidden);

// CPU route coordinates, grid plan and item pools from the US cartridge.
for(const [i,[,id]] of Kart.routes.entries()){
  const map=0x258000+read32(0x258000+4*Number(id));
  const menu=Number(id)+(Number(id)<20?32:-20);
  const plan=ptr(ptr(0xe7fec+menu*4)+28);
  const raw=KART_ROM.tracks[id];
  assert.deepEqual(raw.plan,[...rom.subarray(plan,plan+40)]);
  const header=map+read32(map+204),n=rom[header];
  for(let lane=0;lane<3;lane++){
    for(let j=0;j<n;j++){
      const at=header+4+12*n+(lane*n+j)*8;
      assert.deepEqual(raw.lines[lane][(j+1)%n],
        [rom[at+1]*2+1,rom[at+3]*2+1,rom[at+5]]);
    }
  }
  for(const [slot,bot] of Kart.start(i,driver,false).bots.entries()){
    assert.equal(bot.gridSlot,slot);
    assert.equal(bot.line,0);
    assert.equal(bot.coins,5);
  }
}
for(let bank=0;bank<9;bank++){
  for(let i=0;i<64;i++){
    const code=read32(0xed0a8+bank*256+i*4);
    assert.equal(KART_ROM.cpuItems[bank][i],code?code-4096:null);
  }
}
const spinRace=Kart.start(peach,driver,false);
spinRace.boxes=[{x:spinRace.x,y:spinRace.y,kind:1}];
advance(spinRace,21);
assert.equal(spinRace.spin,2);
Kart.tick(spinRace,{use:true});
assert.equal(spinRace.spin,0);
assert.notEqual(spinRace.item,null);
const cpuRace=Kart.start(peach,8,false,0);
const leader=cpuRace.bots[0];
cpuRace.boxes=[{x:leader.x,y:leader.y,kind:1}];
advance(cpuRace,31);
assert.equal(leader.wait,1);
const position=[cpuRace,...cpuRace.bots].filter(b=>b.d>leader.d).length;
Kart.tick(cpuRace,{});
assert.equal(leader.wait,0);
const code=read32(0xed7a8+4*position);
assert.equal(leader.item,code?code-4096:null);
for(let cc=0;cc<3;cc++){
  const motion=KartMotion.setup(driver,cc);
  assert.equal(motion.reduced,rom[0xec38f+328*cc]*16);
  motion.velocity=motion.reduced*65536;
  KartMotion.step(motion,{a:true},64,0,false,0,false,true);
  assert(motion.velocity<=motion.reduced*65536);
  const kart={motion,air:0};
  motion.velocity=1500*65536;
  KartMotion.launch(kart,0x10,4);
  assert.equal(kart.vz,Math.trunc(1500*rom.readInt32LE(0xe645c+56*4)/32768));
  assert.equal(motion.velocity>>16,Math.trunc(1500*rom.readInt32LE(0xe645c+200*4)/32768));
  const vz=kart.vz;
  KartMotion.fall(kart);
  assert.equal(kart.air,640+vz-26);
  KartMotion.launch(kart,0x10,12);
  assert.equal(motion.velocity>>16,Math.trunc(928*rom.readInt32LE(0xe645c+200*4)/32768));
}
// Check the small ramp threshold, both ballistic arcs and final rest.
// Use the cartridge sine table and an independent closed-form height.
for(const tile of [0x10,0x12]){
  for(const speed of [383,384,960]){
    const kart={motion:KartMotion.setup(0,2),air:0,vz:0};
    kart.motion.velocity=speed*65536;
    KartMotion.launch(kart,tile,4);
    if(tile===0x12&&speed<384){
      assert.deepEqual([kart.air,kart.vz,kart.motion.velocity],[0,0,speed*65536]);
      continue;
    }
    const angle=tile===0x10?56:52,start=tile===0x10?640:0;
    const launch=tile===0x10?Math.max(736,speed):speed;
    const vertical=Math.trunc(launch*rom.readInt32LE(0xe645c+angle*4)/32768);
    assert.equal(kart.vz,vertical);
    for(let frame=1;frame<=64;frame++){
      KartMotion.fall(kart);
      const height=start+frame*vertical-13*frame*(frame+1);
      assert.equal(kart.air,Math.max(0,height));
      assert.equal(kart.vz,height>0?vertical-26*frame:0);
    }
    assert.equal(kart.air,0);
  }
}
const park=trial(43),rock=park.hazards.find(h=>h.type==="boulder"&&h.variant===0);
advance(park,112);
assert(rock.hidden);
advance(park,1);
assert.equal(rock.height,48-3072/65536);
advance(park,60);
assert(rock.x>rock.ox&&rock.y>rock.oy&&rock.height>0);
console.log("CPU lines, item tables, roulette, launch vectors and falling boulders passed.");

for(let cc=0;cc<3;cc++){
  const base=0xec300+328*cc;
  const table=KART_ROM.cpu[cc];
  assert.deepEqual(table.gas,[...rom.subarray(base,base+128)]);
  assert.deepEqual(table.speed,[...rom.subarray(base+128,base+288)]);
  assert.deepEqual(table.turn,[...rom.subarray(base+288,base+328)]);
  for(let i=0;i<8;i++){
    const m=KartMotion.setup(i,cc);
    assert.equal(m.spec.mass,read32(0xec8b4+8*(read32(0xec6dc+4*i)&7)));
    KartMotion.cpuStep(m,cc,i,1,3,0);
    assert.equal(m.velocity,rom[base+16*i]*4096);
    // A one-frame hit/boost vector must expire when CPU throttle resumes.
    m.vectorSpeed=100*65536;
    m.velocity=1100*65536;m.accel=0;
    KartMotion.cpuStep(m,cc,i,3,0,0);
    assert.equal(m.velocity,(1100-80)*65536);
    assert.equal(KartMotion.displacement(m).dy,-1020/1024);
    KartMotion.cpuTurn(m,cc,1,0);
    assert.equal(m.heading,16*rom[base+303]);
  }
}
const wall=KartMotion.setup(0,1);
for(const [speed,x,y,vertical,expected] of [
  [600,-256,-512,true,[-128,-480]],
  [600,512,256,false,[480,128]],
  [100,-90,0,true,[-256,0]],
  [1500,-1300,140,true,[-325,35]]
]){
  wall.velocity=speed*65536;
  const contact={x,y,vertical};
  KartMotion.rebound(wall,contact);
  assert.deepEqual([contact.x,contact.y],expected);
  assert.equal(wall.velocity,Math.max(...expected.map(Math.abs))*65536);
}
const contactRace=Kart.start(peach,8,false,1,42,[0,0,9]);
assert.equal(contactRace.bots.find(b=>b.id===2).priority,11);
const rival=contactRace.bots[0];
rival.x=contactRace.x+1;rival.y=contactRace.y;
const coinsBefore=contactRace.coins;
advance(contactRace,1);
assert.equal(contactRace.bump,8);
assert.equal(rival.bump,8);
assert.equal(contactRace.coins,coinsBefore-1);
advance(contactRace,1);
assert.equal(contactRace.coins,coinsBefore-1);
// A kart above the contact plane clears the other driver. A grounded
// Star hit cancels queued gas and cannot take a coin from the attacker.
for(const airborne of [false,true]){
  const race=Kart.start(peach,0,false,1,42),bot=race.bots[0];
  bot.x=race.x+1;bot.y=race.y;
  if(airborne){race.air=KART_ROM.contact.height+KART_ROM.jump.gravity+1;race.vz=0;}
  else race.star=20;
  const coins=race.coins;
  Kart.tick(race,{a:true});
  assert.equal(race.coins,coins);
  assert.equal(bot.hit,airborne?0:135);
  if(!airborne)assert.equal(bot.motion.accel,0);
}
// Two opponents can collide without the player, once per cooldown.
{
  const race=Kart.start(peach,0,false,1,42),[a,b]=race.bots;
  b.x=a.x+1;b.y=a.y;
  Kart.tick(race,{});
  assert.equal(a.bump,KART_ROM.contact.cool);
  assert.equal(b.bump,a.bump);
  Kart.tick(race,{});
  assert.equal(a.bump,KART_ROM.contact.cool-1);
}
const fortress=trial(42);
const moving=v=>fortress.hazards.find(h=>h.code===0x810000+v);
const walker=fortress.hazards.find(h=>h.code===0xa10001);
advance(fortress,96);
assert.equal(walker.x,walker.ox-12);
advance(fortress,100);
assert.equal(moving(6).x,moving(6).ox-24);
assert.equal(moving(7).y,moving(7).oy+12);
assert.equal(moving(9).y,moving(9).oy);
advance(fortress,156);
assert.equal(walker.x,walker.ox);
assert(moving(10).x<moving(10).ox&&moving(11).x>moving(11).ox);
const fort3=trial(35),flier=fort3.hazards.find(h=>h.type==="flier");
advance(fort3,65);
assert.equal(flier.x,flier.ox+(64-8.5)/8);
const desert=trial(30),plant=desert.hazards.find(h=>h.type==="plant");
assert(plant.hidden);
plant.x=desert.x;plant.y=desert.y;
advance(desert,1);
assert(desert.hit&&!plant.hidden);
plant.x=plant.ox;
advance(desert,24);
assert(plant.hidden);
const ice=trial(36),penguin=ice.hazards.find(h=>h.type==="penguin");
ice.star=50;penguin.x=ice.x;penguin.y=ice.y;
advance(ice,18);
assert.equal(penguin.height,24);
advance(ice,16);
assert(penguin.hidden&&!ice.hit);
const coast=trial(33),fish=coast.hazards.find(h=>h.type==="fish");
fish.x=coast.x;fish.y=coast.y;
advance(coast,11);
assert(fish.height>0&&!coast.hit);
const lights=trial(39),star=lights.hazards.find(h=>h.type==="star");
advance(lights,267);
assert(!star.live);
advance(lights,1);
assert(star.live);
advance(lights,8);
assert(!star.live);
const pier=seed=>Kart.start(Kart.routes.findIndex(t=>+t[1]===41),driver,true,1,seed)
  .hazards.filter(h=>h.type==="boo").map(h=>h.phase);
assert.deepEqual(pier(123),pier(123));
assert.notDeepEqual(pier(123),pier(789));
console.log("CPU profiles, two-kart impacts, walls, patrols, plants and Star collisions passed.");

// Optional longer pass. Replay the same item draws on every run.
if(process.argv.includes("--gp")){
  const random=Math.random;
  try{
    for(let cc=0;cc<3;cc++){
      let seed=23;
      Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
      for(let i=0;i<40;i++){
        const race=Kart.start(i,driver,false,cc);
        drive(race);
        for(const b of race.bots){
          assert(Number.isFinite(b.x+b.y+b.angle+b.d+b.motion.velocity));
          assert(b.d>0,race.track.name+" CPU "+b.id);
        }
        assert(race.done,race.track.name+" class "+cc);
      }
    }
  }finally{Math.random=random;}
  console.log(Kart.drivers[driver][0]+" completed all 120 GP course and engine class combinations.");
}


// Exercise every CPU through the finish, even when the player stays on the grid.
if(process.argv.includes("--cpu")){
  for(let cc=0;cc<3;cc++)for(let i=0;i<40;i++){
    const race=Kart.start(i,driver,false,cc,923);
    while(race.frames<16000&&!race.bots.every(b=>b.finish))Kart.tick(race,{});
    for(const bot of race.bots)assert(bot.finish,race.track.name+" class "+cc+" CPU "+bot.id);
  }
  console.log("All 840 CPU finishes passed.");
}
