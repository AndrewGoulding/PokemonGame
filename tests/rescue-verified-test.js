"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,E=RescueFloor,D=RescueVerified,I=RescueItems,C=RescueCombat;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
assert.deepEqual(D.pins[6],[299,142]);
assert.equal(D.pins.length,64);
const floors=D.floors.flat();
assert.equal(floors.length,1767);
assert.equal(RescueResearch.shopkeeper,380);
assert.equal(E.keeperName,"Kecleon");
assert.equal(RescueResearch.songs.length,56);
const unresolved=new Set();
for(const row of floors){
  const music_id=row[D.fields.indexOf("music_id")];
  const info=E.musicInfo({params:{music_id}},{},0);
  assert.equal(info.floorID,music_id);
  if(info.songID)assert(RescueSoundtrack.songs[info.songID]);
  else unresolved.add(music_id);
}
assert.deepEqual(unresolved,new Set());
assert.equal(E.musicInfo({}, {},0).songID,null);
for(const [field,n] of [["kecleon_shop_chance_pct",561],["monster_house_chance_pct",886]])
  assert.equal(floors.filter(row=>row[D.fields.indexOf(field)]>0).length,n);
assert.equal(D.traps.length,148);
assert.equal(Object.keys(D.items).length,170);
assert.equal(E.rollItem(0,()=>0),0);
assert.equal(E.rollItem(1,()=>0,true),55);
assert.equal(E.rollItem(1,()=>4000,true),82);
for(let i=0;i<30;i++){
  // B24E floor 29, spawn table 231 preloaded before layout 508.
  const monster=R.generate(i,29,26);
  assert.equal(!!monster.house,monster.layout!=="b24e"||![0,1,2,3,6,7,10,11,20,21].includes(i));
  const f=R.generate(i,1,1);
  assert(!f.shop&&!f.house);
  const traps=Object.values(f.traps);
  if(f.layout==="b24e")assert(traps.length>=1&&traps.length<=2&&traps.every(t=>t===18));
  else assert.deepEqual(traps,[18,18,18]);
  assert.equal(f.params.music_id,2);
}
const s=R.load(),stock=I.market(s);
R.begin(s,0);
if(R.floor.layout==="b24e"){
  const loot=Object.values(R.floor.loot);
  assert(loot.length>=1&&loot.length<=3&&loot.every(id=>id===0));
  assert([2,3].includes(R.floor.spawns.length));
}else{
  assert.deepEqual(Object.values(R.floor.loot),[0,0]);
  assert.equal(R.floor.spawns.length,4);
}
const key=+Object.keys(R.floor.loot)[0];
assert(E.collect(s,R.floor,key));
R.install(reload(s).run);
assert(!Object.hasOwn(R.floor.loot,key));
R.endRun(s);
assert.equal(s.market.sold,0);
assert.equal(stock.length,8);
const refreshed=I.market(s);
assert.deepEqual(I.market(reload(s)),refreshed);
R.begin(s,31);
const r=s.run;
delete r.mapparam;
R.install(reload(s).run);
assert(!R.floor.params);
R.advance(s);
assert(R.floor.params);
r.depth=1;
function find(kind){
  for(r.seed=0;r.seed<500;r.seed++){
    const location=R.install(r,s);
    if(R.floor[kind])return {realms:{rescue:s},location};
  }
  assert.fail(kind);
}
find("house");
assert.equal(E.cue(R.floor,r,R.floor.house.tiles[0]),"monster_house");
const p=find("shop"),f=R.floor;
assert.equal(E.cue(f,r,f.start),"normal_floor");
assert.equal(E.cue(f,r,f.shop.keeper),"kecleon_shop_friendly");
assert.equal(E.cue(R.generate(2,9,2),{},0),"boss_room");
s.item19=1;C.equip(s,19);
const hp=r.hp;
E.trap(p,f,f.start,1);
assert(!s.gear&&!s.item19&&r.hp===hp);
const drop=+Object.keys(r.drops)[0];
assert.equal(f.loot[drop],19);
const saved=reload(s);
R.install(saved.run,saved);
assert.equal(R.floor.loot[drop],19);
assert(E.collect(saved,R.floor,drop));
assert.equal(saved.item19,1);
R.install(reload(saved).run);
assert(!Object.hasOwn(R.floor.loot,drop));
R.install(r,s);
r.fx.safeguard=2;
E.trap(p,R.floor,f.start,11);
assert(!r.fx.speed);
r.fx.disabled="Tackle";r.fx.atk=3;
E.trap(p,R.floor,f.start,18);
assert(!r.fx.atk&&!r.fx.disabled);
r.fx.trace="Damp";
assert.match(E.trap(p,R.floor,f.start,15).message,/Damp/);
assert.equal(r.hp,hp);
const ctx=RescueAI.scene(s,R.floor,p.location);
ctx.report={notes:[]};
const ally=ctx.list.find(u=>!u.side&&!u.leader);
const spot=ally.y*56+ally.x;
R.floor.traps[spot]=18;
ally.fx.atk=-2;
E.actorStep(ctx,ally,()=>0);
assert(!ally.fx.atk);
R.floor.traps[spot]=11;
E.actorStep(ctx,ally,()=>0);
assert.equal(ally.fx.speed,-1);
const tile=+Object.keys(f.shop.goods)[0];
assert(E.trade(s,R.floor,tile,"take"));
E.steal(p,R.floor);
assert.equal(E.cue(R.floor,r,f.start),"kecleon_shop_thief");
assert.deepEqual(E.musicInfo(R.floor,r,f.start),{state:"kecleon_shop_thief",floorID:f.params.music_id,songID:18});
const count=r.board.foes.length;
assert.equal(reload(s).run.guardTurn,5);
r.turns=4;E.reinforce(s,R.floor,p.location);
assert.equal(r.board.foes.length,count);
r.turns=5;E.reinforce(s,R.floor,p.location);
assert.equal(r.board.foes.length,count+1);
assert.equal(reload(s).run.rng,r.rng);
const spawned=r.board.foes.at(-1);
assert.deepEqual([spawned.name,spawned.level,spawned.hp],["Kecleon",90,195]);
const battle=RescueAI.scene(s,R.floor,p.location);
battle.primary=battle.list.find(a=>a.side);
battle.primary.primary=true;
RescueAI.store(battle);
const length=battle.list.length;
r.turns+=5;
E.flush(battle);
assert.equal(battle.list.length,length+1);
assert.equal(battle.list.at(-1).guard,true);
assert.equal(RescueAI.schedule([battle.list.at(-1)],r.turns).length,2);
delete battle.primary.primary;
RescueAI.store(battle);
for(let i=0;i<25;i++){r.turns+=5;E.reinforce(s,R.floor,p.location);}
assert(!E.guardSpace(R.floor,r));
const copy=reload(s);
R.install(copy.run,copy);
assert.equal(copy.run.board.foes.length,r.board.foes.length);
R.advance(copy);
assert(!copy.run.guardTurn&&!copy.run.thief);
console.log("Map parameters, seeded loot, legacy migration, cues, trap effects, rotation and guard cap passed.");
