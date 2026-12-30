"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,A=RescueAI,I=RescueItems,B=RescueBag,E=RescueFloor;
const hero="Pikachu",partner="Squirtle";
function room(held={},team=[]){
  const s=R.load({hero,partner,team,story:["friends","Team formation"],cleared:[0,1,17],
    levels:{Pikachu:50,Squirtle:50},held,berries:0,reviverSeeds:0,escapeOrbs:0});
  const location=R.begin(s,0,351),r=s.run,f=R.floor;
  r.taken=f.spawns.slice();r.tactics={Squirtle:9};
  const k=location.y*56+location.x;
  delete f.traps[k];delete f.loot[k];
  return {s,r,f,k,p:{location,realms:{rescue:s}}};
}
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
for(const holder of [hero,partner]){
  const {s,p,r,f}=room({[holder]:22},[partner]);
  const fx=()=>holder===hero?r.fx:r.allyFx[partner];
  const wait=()=>A.action(s,f,p.location,[0,1],"wait",null,()=>0.99);
  for(let turn=1;turn<=6;turn++){
    assert(!wait().to);
    assert.equal(fx().warpTurns,turn);
  }
  const copy=reload(s);
  assert.equal((holder===hero?copy.run.fx:copy.run.allyFx[partner]).warpTurns,6);
  r.stickyHeld=[holder];assert(!wait().to);assert.equal(fx().warpTurns,6);
  delete r.stickyHeld;
  const before=r.board.allies[0].k,report=wait();
  assert(report.notes.includes(holder+" warped!"));
  assert(!fx().warpTurns);
  if(holder===hero)assert(report.to);
  else assert.notEqual(r.board.allies[0].k,before);
}
{
  const {s,r,f,p}=room({Pikachu:22});
  r.rng=1;r.trace=[];
  A.action(s,f,p.location,[0,1],"wait");
  assert.equal(r.fx.warpTurns,1);
  assert.deepEqual(r.trace.map(([n])=>n),[100,100]);
  const copy=reload(s);
  function next(team){
    const report=A.action(team,R.floor,p.location,[0,1],"wait");
    return [report.to,team.run.fx.warpTurns,team.run.rng,team.run.hunger];
  }
  const expected=next(s);
  R.install(copy.run,copy);
  assert.deepEqual(next(copy),expected);
}
for(const source of ["bag","held","ground"]){
  for(const id of [201,156,190,193,200]){
    const {s,r,f,k,p}=room();
    I.receive(s,id,true);
    let from,exists;
    if(source==="bag"){
      I.receive(s,id);const slot=s.bag.find(v=>v[0]===id&&!v[2]);
      from={slot};exists=()=>s.bag.includes(slot);
    }else if(source==="held"){
      s.held[hero]=id;from={owner:hero};exists=()=>B.held(s,hero)===id;
    }else{
      assert(E.drop(r,f,k,id));from={ground:true};exists=()=>f.loot[k]===id;
    }
    const rng=r.rng;
    if(id===200)r.basket=[1];
    const used=I.useOrb(p,id,from);
    assert.equal(!!used,![190,200].includes(id),source+" "+id);
    assert.equal(exists(),!used);
    assert.equal(r.rng,rng);
    assert.equal(B.amount(s,id),1+Number(source==="bag"&&!used));
    if(id===193)assert(!r.sticky);
    else assert(!I.useOrb(p,id,{slot:s.bag.find(v=>v[2])}));
    if(id===200){
      delete r.basket;
      assert(I.useOrb(p,id,from));assert(!s.run);
      assert.equal(B.amount(s,id),1);
    }
  }
}
{
  const {s,r,p,f,k}=room();
  E.drop(r,f,k,192);
  f.loot={[k]:192};f.objects={};
  assert(!I.useOrb(p,192,{ground:true}));
  assert.equal(f.loot[k],192);
}
{
  const {s,r,p,f}=room({Pikachu:22});
  f.shop={carpet:[f.start],keeper:f.start,goods:{[f.start]:82}};
  assert(E.trade(s,f,f.start,"take"));
  r.fx.warpTurns=6;
  const report=A.action(s,f,p.location,[0,1],"wait");
  assert(report.to&&r.thief&&!r.basket);
  assert.equal(B.amount(s,82),1);
  E.steal(p,f);assert.equal(B.amount(s,82),1);
}
// A surviving holder earns actual damage as EXP. A Pass Scarf instead
// sends an adjacent attack around the holder for two Belly.
for(const id of [16,44]){
  const {s,r,p,f,k}=room({Pikachu:id});
  const name="Pidgey",level=25;
  const spot=k+56;
  f.tiles[spot]=1;f.rooms[spot]=f.rooms[k];
  f.objects[spot]=name;f.levels[spot]=level;
  f.spawns=[spot];r.taken=[];
  f.initial={[spot]:{k:spot,fx:{sure:2}}};
  f.enemyMoves={[name]:{[level]:[]}};
  const xp=RescueProgress.total(s,hero),hp=r.hp;
  const result=A.action(s,f,p.location,[0,1],"wait",null,()=>0.5);
  const hit=result.animations[0];
  if(id===16){
    assert(r.hp<hp&&r.hp>0);
    assert.equal(RescueProgress.total(s,hero)-xp,hp-r.hp);
    assert.equal(hit.to.name,hero);
  }else{
    assert.equal(hit.to.name,name);
    assert.equal(r.belly,98);
    assert.equal(r.hp,hp);
  }
}
{
  const {s,r}=room({Pikachu:58});
  assert.equal(R.takeDamage(s,hero,r.hp),"revived");
  assert.equal(B.held(reload(s),hero),70);
  assert.equal(B.amount(s,70),0);
}
{
  const {s,r,f,k,p}=room({Pikachu:201});
  for(let i=0;i<B.size;i++)I.receive(s,55);
  assert.equal(B.count(s),20);
  assert(E.drop(r,f,k,202));
  assert(I.useOrb(p,201,{owner:hero}));
  assert(I.useOrb(p,202,{ground:true}));
  assert.equal(B.count(s),20);
  assert.equal(r.vision,3);
}
// A sticky seed cannot revive the holder. Consume the clean duplicate,
// retain the sticky seed and verify a subsequent loss against 20 rolls.
{
  const {s,r}=room({Pikachu:1});
  s.heldQty[hero]=37;s.money=900;s.bank=700;
  I.receive(s,58,true);I.receive(s,58);
  assert.equal(R.takeDamage(s,hero,r.hp),"revived");
  assert.equal(B.amount(s,70),1);
  assert(B.blocked(s,58));
  R.takeDamage(s,hero,r.hp);
  assert.equal(r.hp,0);
  const saved=reload(s);
  assert.equal(B.heldQty(saved,hero),37);
  RescueMissions.init(saved).seed=11;
  let seed=11;
  const next=()=>seed=(Math.imul(seed,1566083941)+1)>>>0;
  const rows=B.slots(saved),kept=[];
  for(let i=0;i<20;i++){
    next();
    if((next()>>>16)>=32768&&rows[i])kept.push(rows[i]);
  }
  const loss=B.lose(saved);
  assert.equal(saved.missions.seed,seed);
  assert.equal(loss.money,900);assert.equal(saved.bank,700);
  assert.equal(B.held(saved,hero),0);assert(!saved.heldQty[hero]);
  assert.deepEqual(B.slots(saved),kept);
}
console.log("Warp Scarf timing, reload, shop theft, sticky Orbs and three inventory sources passed.");
