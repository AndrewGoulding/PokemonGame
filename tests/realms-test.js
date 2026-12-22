"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const lane="PalletTown_TimeMachine";
for (const y of [12,13]) {
  const west=World.step({map:"PalletTown",x:0,y},"left");
  assert(west.ok && west.map===lane && west.x===13 && west.y===y);
  const east=World.step(west,"right");
  assert(east.ok && east.map==="PalletTown" && east.x===0 && east.y===y);
}
const machineSave=Player.create("LANA");
machineSave.location={map:lane,x:3,y:17,facing:"down"};
machineSave.realms.visited=true;
Realms.enter(machineSave,"hub");
const restored=Player.load(JSON.parse(Player.serialize(machineSave))).player;
assert.deepEqual(restored.location,TIME_MACHINE.hub);
assert(restored.realms.visited);
assert.equal(restored.realms.area,"hub");
const old=Player.create("TEST");
delete old.realms;
const p=Player.load(old).player,r=p.realms;
assert.equal(r.area,"pokemon");
assert.equal(r.dp,0);
assert(!Realms.enter(p,"duel"));
assert(Realms.enter(p,"hub"));
p.money=500;
assert(!Realms.exchange(p,true,10));
p.location={map:"RealmHub",x:16,y:5,facing:"up"};
for(const bad of [-1,0,NaN,1.5,501,"2"])assert(!Realms.exchange(p,true,bad));
assert(Realms.exchange(p,true,400));
assert(Realms.exchange(p,false,100));
assert.deepEqual([p.money,r.dp],[200,300]);
p.money=Player.MAX_MONEY;
assert(!Realms.exchange(p,false,1));
p.money=200;
const bag=structuredClone(p.bag);
assert(Realms.enter(p,"duel"));
p.location={...TIME_MACHINE.under};
assert.equal(Object.keys(r.trunk).length,12);
assert(QuickDuel.buy(r,20));
assert(!QuickDuel.buy(r,20));
const d=QuickDuel.start(r);
d.hand[0]=20;d.foes=[3,3];d.rival=500;
QuickDuel.play(r,d,0,false);
assert.equal(d.result,"Victory");
assert.equal(r.dp,250);
QuickDuel.play(r,d,0,false);
assert.equal(r.dp,250);
const block=QuickDuel.start(r);
block.hand[0]=3;block.foes=[20];
QuickDuel.play(r,block,0,true);
assert.equal(block.result,"Draw");
assert.deepEqual(p.bag,bag);
const resumed=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(resumed.realms,r);
assert(Realms.enter(resumed,"hub"));
assert(Realms.enter(resumed,"pokemon"));
assert.deepEqual(resumed.location,TIME_MACHINE.under);
console.log("Realm saves, exchange, inventories, duel rewards and return passed.");

// Every card the old engine enabled has a pack and a slot on an artwork sheet.
const fs=require("node:fs"),path=require("node:path");
const C=YUGIOH_CARDS,club=DuelClub,DM=DuelMonsters;
assert.equal(C.cards.filter(Boolean).length,2165);
const enabled=C.cards.map((c,i)=>c&&DM.playable(i)?i:0).filter(Boolean);
assert.equal(enabled.length,2096);
const packIds=[];
for(const key of club.packs){
  for(const k of ["common","rare","super","ultra","secret"])
    for(const name of YUGIOH_SETS[key][k])packIds.push(DM.numberOf(name));
}
assert.deepEqual(packIds.sort((a,b)=>a-b),enabled);
for(let i=0;i<Math.ceil(C.cards.length/C.perSheet);i++){
  const sheet=fs.readFileSync(path.join(__dirname,"../assets/yugioh/cards",String(i).padStart(2,"0")+".png"));
  assert.equal(sheet.readUInt32BE(16),800);
  assert(sheet.readUInt32BE(20)>=Math.ceil(Math.min(C.perSheet,C.cards.length-i*C.perSheet)/10)*80);
}
club.prepare(r);
assert.equal(r.decks.length,20);
assert.equal(club.mainCount(r.decks[0].main),40);
assert.equal(club.buy(r,club.packs[0]),null);
r.dp=3300;
for(const key of club.packs)assert.equal(club.buy(r,key,()=>.01).length,9);
assert.equal(r.dp,0);
r.deckSlot=2;
r.decks[2].main=[3];
const reload=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(reload.realms,r);
const legacy=Player.load({...old,flags:{...old.flags,yugioh:{trunk:r.trunk,decks:r.decks,deckSlot:2}}}).player;
assert.deepEqual(legacy.realms.decks,r.decks);
(async()=>{
  let seed=53;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const foe of club.rivals) {
    const deck=club.duelDeck(foe.deck);
    assert.equal(club.mainCount(deck),40);
    const match=DM.create({decks:[r.decks[0].main.slice(),deck],controllers:[DM.ai(),DM.ai()],rng});
    const result=await match.run();
    assert(result.reason);
    console.log(foe.name,result.reason);
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

const maps=Object.values(WORLD_MAPS).filter(m=>m.realm==="yugioh");
assert.equal(maps.length,123);
for (const m of maps.concat(WORLD_MAPS.RealmHub)) {
  for (const suffix of ["","-border",...(m.top?["-top"]:[])]) {
    assert(fs.existsSync(path.join(__dirname,"../assets/world/maps",m.name+suffix+".png")),m.name+suffix);
  }
  for (const w of m.warps) if(w.map) assert(WORLD_MAPS[w.map]?.warps[w.warp],m.name);
  for (const npc of m.people) assert(fs.existsSync(path.join(__dirname,"../assets/world/sprites",npc.sprite+".png")),npc.sprite);
}
for(const dest of [...SACRED_CARDS.areas,...RESHEF.areas,TIME_MACHINE.under,TIME_MACHINE.street,TIME_MACHINE.hub])
  assert(!World.blockAt(dest.map,dest.x,dest.y).collision,dest.map);
const reachable=new Set([TIME_MACHINE.under.map,TIME_MACHINE.street.map,SACRED_CARDS.arrive.map,
  ...SACRED_CARDS.areas.map(a=>a.map),...RESHEF.areas.map(a=>a.map)]);
for(const name of reachable)for(const w of WORLD_MAPS[name].warps)if(w.map)reachable.add(w.map);
assert.deepEqual(maps.filter(m=>!reachable.has(m.name)).map(m=>m.name),[]);
console.log("All 123 Duel Monsters maps have assets and routes in the travel and warp data.");
