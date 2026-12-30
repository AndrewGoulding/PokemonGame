"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,C=RescueCombat,A=RescueAI,M=RescueMoves,E=RescueEffects;
const unit=(side=0)=>({...C.unit("Rattata",25),side,abilities:[],max:999,hp:999});
const hit=(a,b,name,pos,ctx)=>C.hit(a,b,name,{},()=>0.4,pos,ctx);
{
  const a=unit(),b=unit(1),c=unit(1),ctx={list:[a,b,c]};
  C.snatch(c,ctx.list,3);
  C.setEffect(b.fx,"curse",5);
  hit(b,b,"Snatch",undefined,ctx);
  assert(!c.fx.snatch&&!b.fx.curse);
  assert(hit(a,b,"Reflect").intercepted);
  assert(b.fx.snatch&&b.fx.reflect&&!a.fx.reflect);
  assert(hit(a,b,"Light Screen").intercepted);
  assert(b.fx.screen&&!b.fx.reflect);
  hit(b,b,"Mirror Move");
  assert(!b.fx.screen&&b.fx.reflectMoves);
  const hp=b.hp;
  assert(hit(a,b,"Quick Attack",{dx:2,dy:0}).damage);
  assert(b.hp<hp&&a.hp===999);
  assert(!hit(a,b,null).returned);
  const left=b.hp;
  assert(hit(a,b,"Tackle").returned);
  assert.equal(b.hp,left);
  assert(a.hp<999);
  hit(b,b,"Safeguard");
  assert(!b.fx.reflectMoves&&!C.inflict(b,"Sleep"));
  C.setEffect(b.fx,"decoy",10);
  assert(!b.fx.snatch&&b.fx.safeguard);
  assert.deepEqual(C.restore(b.fx),b.fx);
}
{
  const u=unit(1),a=unit(),ctx={list:[u,a]};
  u.pp={Sketch:1,Mimic:1,Tackle:0,"Sleep Talk":2};
  const reply=()=>E.sleepTalk(ctx,u,()=>0);
  assert(!reply());
  C.inflict(u,"Sleep");
  u.disabled=["Sleep Talk"];assert(!reply());
  delete u.disabled;u.fx.silence=1;assert(!reply());
  delete u.fx.silence;
  assert.equal(reply(),"Tackle");
  assert.equal(u.pp.Tackle,0);
  assert.equal(u.pp["Sleep Talk"],1);
  u.pp.Snore=1;
  assert.equal(reply(),"Snore");
  assert(!u.pp.Snore);
  assert.equal(reply(),"Tackle");
  assert(!reply());
  assert(!hit(a,u,"Snore").damage);
  assert(!E.called(ctx,a,null,"Mimic",()=>0));
  for(const name of ["Sketch","Mimic","Mirror Move","Encore","Assist","Dig"]){
    u.fx.last=name;assert(!E.called(ctx,a,u,"Mimic",()=>0),name);
  }
  u.fx.last="Tackle";
  assert.equal(E.called(ctx,a,u,"Mimic",()=>0),"Tackle");
}
{
  const a=Object.assign(unit(),{x:4,y:4}),b=Object.assign(unit(1),{x:5,y:4});
  const c=Object.assign(unit(1),{x:8,y:4});
  const f=A.layout({tiles:Array(56*32).fill(1),objects:{},levels:{},start:228},56,32,[]);
  f.rooms.fill(1);
  const ctx={f,list:[a,b,c]};
  assert.deepEqual(A.targets(f,ctx.list,a,a,A.moves.get("Growl")),[b,c]);
  b.abilities=["Suction Cups"];
  assert(!hit(a,b,"Roar",undefined,ctx).affected);
  b.abilities=[];
  assert(hit(a,b,"Roar",undefined,ctx).affected);
  assert.deepEqual([b.x,b.hp,c.hp],[7,994,994]);
  assert(!hit(a,a,"Whirlwind",undefined,ctx).affected);
}
function team(){
  const s=R.load({hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:25},story:["friends","Team formation"],
    moves:{Squirtle:["Bide","Reflect","Light Screen","Metronome"]},team:[],cleared:[0,1,17]});
  R.begin(s,1,351);
  s.run.allyHP={Pikachu:0};s.run.aim=2;
  return s;
}
{
  let s=team();
  const foe=unit(1),r=s.run;
  foe.fx.bound=10;
  C.round(s,foe,["Bide"],{},null,()=>0);
  assert.equal(r.fx.bide,3);
  const hero=C.unit(s.hero,25,r.hp,r.fx);
  hit(foe,hero,"Dragon Rage");
  assert.equal(r.fx.bideDamage,65);
  s=R.load(JSON.parse(JSON.stringify(s)));
  assert.equal(s.run.fx.bideDamage,65);
  for(let i=0;i<3;i++)C.round(s,foe,null,{},null,()=>0);
  assert.equal(foe.hp,869);
  assert(!s.run.fx.bide&&!s.run.fx.bideDamage);
  C.round(s,foe,null,{},null,()=>0);
  assert.equal(foe.hp,869);
}
{
  const s=team(),r=s.run,f=R.floor,n=s.hero;
  const p={map:R.woods,x:10,y:10,facing:"right"};
  Object.assign(f,{start:570,spawns:[],initial:{},traps:{},objects:{},levels:{},loot:{}});
  f.tiles.fill(1);f.rooms.fill(0);
  assert(M.link(s,n,["Reflect","Light Screen"]));
  while(M.pp(s,n,"Reflect")>1)M.spendPP(s,n,"Reflect");
  const report=A.action(s,f,p,[1,0],"move","Reflect",()=>0);
  assert.deepEqual(report.animations.map(a=>a.move),["Reflect","Light Screen"]);
  assert(!r.fx.reflect&&r.fx.screen);
  assert.equal(r.belly,99);
  assert.equal(M.pp(s,n,"Reflect"),0);
  assert.deepEqual(M.links(s,n),[]);
  assert.deepEqual(M.use(s,n,"Reflect"),[]);
}
{
  const s=team(),a=unit(),b=unit(1);
  a.abilities=["Own Tempo"];b.abilities=["Immunity"];
  C.inflict(a,"Sleep");C.inflict(a,"Poisoned");
  hit(a,b,"Skill Swap");
  s.run.fx=a.fx;
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(C.statuses(saved.run.fx),["Sleep"]);
  assert.deepEqual(saved.run.fx.abilities,["Immunity"]);
  assert(!C.inflict(C.unit(s.hero,25,50,saved.run.fx),"Poisoned"));
}
console.log("Status classes, reaction priority, redirects, Mimic, Bide reload and linked PP passed.");
