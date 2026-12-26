"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const C=RescueCombat,R=Rescue,D=RescueCombatData,M=RescueMoves;
const move=n=>D.moves[RescueLearnsets.moves.findIndex(([name])=>name===n)];
const fighter=(abilities=[])=>({...C.unit("Rattata",10),abilities,hp:1000,max:1000});
const hit=(a,b,n,roll=0.5,pos)=>C.hit(a,b,n,{},()=>roll,pos);
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
assert.equal(D.moves.length,413);
assert.equal(D.abilityHooks.length,77);
assert.equal(D.statusHooks.length,82);
assert.deepEqual(D.statuses.slice(-2),["Sped up attacks","Can locate stairs"]);
assert.equal(move("Tackle").type,"Normal");
assert.equal(move("Ember").type,"Fire");
assert.equal(move("Thundershock").type,"Electric");
assert.equal(new Set(D.moves.map(m=>m.group)).size,13);
assert(D.moves.every(m=>Number.isInteger(m.target)&&Number.isInteger(m.range)&&Number.isInteger(m.aiTarget)));
{
  const a=fighter(),b=fighter();
  assert(hit(a,b,"Tackle",0.5,{dx:2,dy:0}).blocked);
  assert(hit(a,b,"Quick Attack",0.5,{dx:2,dy:0}).damage);
  assert(hit(a,b,"Flamethrower",0.5,{dx:4,dy:0,obstructed:true}).blocked);
  assert(hit(a,b,"Growl",0.5,{sameRoom:false}).blocked);
  assert(hit(a,b,"Thunder Wave",0.6).missed);
  assert(hit(a,b,"Tackle",0.99).missed);
  assert.equal(hit(a,b,"Double Kick").hits,2);
  assert.equal(hit(a,b,"Fury Swipes").hits,4);
  assert.equal(hit(a,b,"Rollout").hits,5);
  const rolls=[...Array(9).fill(0.4),0.99];
  assert.equal(C.hit(a,b,"Double Kick",{},()=>rolls.shift()).hits,1);
  assert(hit(a,b,"Dig").charging);
  assert(hit(b,a,"Tackle").missed);
  assert(hit(a,b,"Dig").damage>0);
  assert(!a.fx.charging);
}
{
  const a=fighter(),b=fighter();
  hit(b,a,"Magic Coat");
  assert(hit(a,b,"Growl").intercepted);
  assert.equal(a.fx.atk,-1);assert.equal(b.fx.atk,undefined);
  hit(b,a,"Snatch");
  assert(hit(a,b,"Reflect").intercepted);
  assert(b.fx.reflect&&!a.fx.reflect&&!b.fx.snatch);
  assert(!C.allowed({silence:1},"Growl"));
  assert(!C.allowed({taunt:1},"Recover"));
  assert(C.allowed({taunt:1},"Tackle"));
  hit(b,a,"Encore");
  assert(!C.allowed(a.fx,"Tackle"));
  assert(C.allowed(a.fx,"Reflect"));
}
{
  const a=fighter(),b=fighter(["Shield Dust"]);
  hit(a,b,"Ember",0);
  assert(!b.fx.status);
  b.abilities=["Static"];
  hit(a,b,"Tackle",0);
  assert.equal(a.fx.status,"Paralyzed");
  assert(C.blocked(a));
  assert(!hit(fighter(),fighter(["Soundproof"]),"Growl").affected);
  assert.equal(hit(fighter(),fighter(["Sturdy"]),"Fissure",0).damage,0);
  assert.equal(hit(fighter(),fighter(),"Fissure",0).damage,1000);
  assert.equal(hit(fighter(),fighter(["Damp"]),"Explosion").damage,0);
  const fire=fighter(["Flash Fire"]);
  assert.equal(hit(fighter(),fire,"Ember").damage,0);
  assert(fire.fx.flash);
  const sync=fighter(["Synchronize"]),source=fighter();
  hit(source,sync,"Thunder Wave",0);
  assert.equal(sync.fx.status,source.fx.status);
  const d=fighter();
  hit(fighter(),d,"Iron Tail",0);
  assert.equal(d.fx.def,-1);
}
{
  let s=R.load();R.begin(s,1);
  const leader=C.unit("Bulbasaur",5,s.run.hp,s.run.fx);
  hit(fighter(),leader,"Yawn");
  R.spendTurn(s);s=reload(s);R.spendTurn(s);
  assert.equal(s.run.fx.status,"Sleep");
  s.reviverSeeds=1;
  hit(fighter(),C.unit("Bulbasaur",5,s.run.hp,s.run.fx),"Perish Song",0);
  R.spendTurn(s);R.spendTurn(s);
  assert.equal(s.run.fx.perish,1);
  s=reload(s);R.spendTurn(s);
  assert(s.run.hp>0&&!s.reviverSeeds&&!s.run.fx.perish);
  s.run.fx.bound=2;
  const ev=R.step({realms:{rescue:s},location:{x:2,y:3}},{x:1,y:3});
  assert.equal(ev.kind,"held");
  assert.equal(s.run.fx.bound,1);
}
{
  const s=R.load();
  s.moves.Bulbasaur=["Tackle","Growl","Solarbeam"];
  R.begin(s,1);
  assert(!M.link(s,"Bulbasaur",["Tackle","Solarbeam"]));
  s.run.fx.taunt=3;
  assert.deepEqual(M.use(s,"Bulbasaur","Growl"),[]);
  assert.equal(M.pp(s,"Bulbasaur","Growl"),20);
  const foe=fighter(["Pressure"]),exp=RescueProgress.encounter(s,"Rattata",10);
  C.round(s,foe,M.use(s,"Bulbasaur","Tackle"),{},exp,()=>0.99);
  assert.equal(M.pp(s,"Bulbasaur","Tackle"),21,"a miss avoids Pressure");
  C.round(s,foe,M.use(s,"Bulbasaur","Tackle"),{},exp,()=>0.5);
  assert.equal(M.pp(s,"Bulbasaur","Tackle"),19);
  const weather={};
  C.climate(fighter(["Drizzle"]),weather);
  assert.equal(weather.weather,"rain");
  C.climate(fighter(["Air Lock"]),weather);
  assert(!weather.weather);
}
console.log("Routine tables, accuracy, strike loops, intercepts, delayed effects, PP and weather passed.");

// B24E damage handlers. Use a durable target to avoid clipping at remaining HP.
{
  const strike=(name,fx={},targetFx={},weather)=>{
    const a=fighter(),b=fighter();
    a.fx=fx;b.fx=targetFx;
    const result=C.hit(a,b,name,{weather},()=>0.25);
    return {a,b,...result};
  };
  for(const name of ["Double-Edge","Submission","Take Down","Volt Tackle"]){
    assert.equal(strike(name).a.hp,875,name);
    const a=fighter(["Rock Head"]);
    assert(hit(a,fighter(),name,0.25).damage);
    assert.equal(a.hp,1000);
  }
  assert.equal(strike("Struggle").a.hp,750);
  assert(strike("Charge").a.fx.charge);
  assert(strike("Solarbeam").charging);
  assert(strike("Solarbeam",{},{},"sun").damage>0);
  assert(strike("Gust",{},{charging:"Dive"}).missed);
  assert(strike("Surf",{},{charging:"Dig"}).missed);
  assert(strike("Sky Uppercut",{},{charging:"Fly"}).damage);
  assert(strike("Gust",{},{charging:"Fly"}).damage>strike("Gust").damage);
  assert(strike("Surf",{},{charging:"Dive"}).damage>strike("Surf").damage);
  assert(strike("Earthquake",{},{charging:"Dig"}).damage>strike("Earthquake").damage);
  assert(strike("Facade",{status:"Poisoned"}).damage>strike("Facade").damage);
  const cured=strike("Smellingsalt",{},{status:"Paralyzed"});
  assert(cured.damage>strike("Smellingsalt").damage);
  assert(!cured.b.fx.status);
  const hot=strike("Overheat");
  assert.equal(hot.a.fx.spAtk,-2);assert(!hot.a.fx.spDef);
  const b=fighter();b.hp=2;
  assert.equal(hit(fighter(),b,"False Swipe",0.25).damage,1);assert.equal(b.hp,1);
}

// Independent B24E status fields, including the original single-status save.
{
  const u=fighter();
  u.fx=C.restore({status:"Poisoned",ailmentClock:2});
  for(const name of ["Sleep","Confused","Frozen"])assert(C.inflict(u,name,null,()=>0));
  assert.equal(C.moveMultiplier(u,fighter(),"Facade"),2);
  const s=R.load();R.begin(s,0,1);s.run.fx=u.fx;
  u.fx=reload(s).run.fx;
  assert.deepEqual(u.fx,s.run.fx);
  assert(C.blocked(u));assert(C.blocked(u));assert(C.blocked(u));
  assert.deepEqual(C.statuses(u.fx),["Poisoned","Confused"]);
  assert.equal(C.turns(u.fx,"Confused"),3);
  assert.equal(u.fx.ailmentClock,2);
  assert(C.inflict(u,"Badly poisoned"));
  assert(!C.inflict(u,"Poisoned"));
  assert(!u.fx.ailmentClock);
  C.tick(u,{},()=>0.9,true);
  assert.equal(u.hp,994);
  C.cure(u.fx,"Badly poisoned");
  assert.deepEqual(u.fx,{status:"Confused",sleep:3});
  C.cure(u.fx);
  assert.deepEqual(u.fx,{});
}
{
  const u=fighter(["Early Bird"]);
  assert(C.inflict(u,"Sleep",null,()=>3));
  assert.equal(u.fx.sleep,3);
  assert(C.inflict(u,"Paralyzed"));
  hit(fighter(),u,"Smellingsalt",0);
  assert.deepEqual(u.fx,{status:"Sleep",sleep:3});
  const v=fighter(["Natural Cure"]);
  C.inflict(v,"Confused",null,n=>n-1);
  assert.equal(v.fx.sleep,5);
  v.abilities=["Shed Skin"];
  C.inflict(v,"Burned");C.tick(v,{},()=>0);
  assert.deepEqual(C.statuses(v.fx),[]);
}
{
  const a=fighter(["Own Tempo"]),b=fighter(["Immunity"]);
  C.inflict(a,"Sleep");C.inflict(a,"Poisoned");
  C.inflict(b,"Confused");C.inflict(b,"Burned");
  hit(a,b,"Skill Swap",0);
  assert.deepEqual(C.statuses(a.fx),["Sleep"]);
  assert.deepEqual(C.statuses(b.fx),["Burned"]);
  const traced=fighter(["Trace"]);
  C.inflict(traced,"Confused");C.inflict(traced,"Poisoned");
  hit(fighter(["Immunity"]),traced,"Tackle",0);
  assert.deepEqual(C.statuses(traced.fx),["Confused"]);
}
{
  const at=(x,y,side,...abilities)=>Object.assign(fighter(abilities),{x,y,side});
  const sync=at(4,4,1,"Synchronize"),source=at(1,4,0),friend=at(4,3,1);
  const adjacent=at(5,5,0,"Synchronize"),immune=at(5,4,0,"Immunity"),other=at(6,5,1);
  const list=[sync,source,friend,adjacent,immune,other];
  C.inflict(sync,"Sleep",source,null,list);
  C.inflict(sync,"Badly poisoned",source,null,list);
  assert.deepEqual(C.statuses(adjacent.fx),["Badly poisoned"]);
  for(const v of [source,friend,immune,other])assert(!v.fx.status);
}
console.log("Simultaneous conditions, selective cures, ability changes and Synchronize passed.");
{
  const u=fighter(["Shed Skin"]),v=fighter(["Marvel Scale"]);
  Object.assign(u.fx,{rooted:4,reflect:4,taunt:3,perish:3,seeded:4,seededClock:2});
  C.tick(u,{},()=>0.5);
  assert(C.impaired(u.fx));
  C.tick(u,{},()=>0.49);
  assert(!C.impaired(u.fx)&&u.fx.rooted&&u.fx.reflect&&!u.fx.seededClock);
  u.abilities=["Guts"];
  const damage=()=>C.beforeVariance(u,v,{type:"Normal",power:12},false);
  const ordinary=damage();
  u.fx.taunt=3;
  assert(damage()>ordinary);
  const boosted=damage();
  v.fx.bound=3;
  assert(damage()<boosted);
}
