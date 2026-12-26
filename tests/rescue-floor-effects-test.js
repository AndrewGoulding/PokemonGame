"use strict";
const assert=require("node:assert/strict"),{createHash}=require("node:crypto");
require("./browser/lib").loadHeadless();
const R=Rescue,E=RescueEffects,F=RescueFloor,C=RescueCombat,I=RescueItems,B=RescueBag,M=RescueMoves;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
const trace=[];
for(let weather=0;weather<=8;weather++)for(let rng=0;rng<64;rng++){
  const r={zone:3,depth:1,rng},floor={params:{weather}};
  E.enter(r,floor);
  trace.push([r.natural,r.rng]);
  const restored={zone:3,depth:1,rng:r.rng};
  E.restore(restored,r);E.enter(restored,floor);
  assert.deepEqual(restored,r);
}
// tools/trace-rescue-weather.py executes 0807E5AC through the SetWeather call.
assert.equal(createHash("sha256").update(JSON.stringify(trace)).digest("hex"),
  "95830b781b01052f2791ab107a00ad1eaf1d425a36029e93e37ee4124ccf87b1");
const fighter=()=>({...C.unit("Rattata",10),abilities:[],hp:200,max:200});
for(const [weather,amount] of [50,80,30,40,10,10,1,1].entries()){
  const r={zone:1,depth:1};
  E.enter(r,{params:{weather}});
  const u=fighter();u.hp=1;
  C.hit(u,u,"Synthesis",r,()=>0);
  assert.equal(u.hp,1+amount);
  E.cast(r,"rain");
  for(let i=0;i<20;i++)E.advance(r);
  assert.equal(E.healing(u,r),amount);
}
for(const [name,amount] of [["Dragon Rage",65],["Sonicboom",55],["Vacuum-Cut",35],["Magnitude",5]]){
  assert.equal(C.hit(fighter(),fighter(),name,{},()=>0).damage,amount,name);
}
{
  const u=fighter(),r={weather:"hail",weatherClock:0,regen:3};
  C.tick(u,r);assert.equal(u.hp,195);
  u.gear=45;C.tick(u,r);assert.equal(u.hp,195);
  u.gear=0;u.types=["Ice"];C.tick(u,r);assert.equal(u.hp,195);
  r.weather="sand";C.tick(u,r);assert.equal(u.hp,190);
  u.types=["Steel"];C.tick(u,r);assert.equal(u.hp,190);
  C.hit(u,u,"Mud Sport",r,()=>0);
  assert.equal(r.mudSport,10);
}
function start(zone=0){
  const s=R.load();R.begin(s,zone);
  s.run.seed=987;delete s.run.rng;delete s.run.environment;
  const location=R.install(s.run,s);
  return {location,realms:{rescue:s}};
}
{
  const p=start(),s=p.realms.rescue,r=s.run,f=R.floor;
  const eat=id=>{I.receive(s,id);assert(E.use(p,id),I.label(id));assert.equal(I.quantity(s,id),0);};
  const hp=r.hp,atk=R.leaderStats(s)[1];
  eat(56);eat(62);eat(78);
  assert.equal(r.hp,hp+5);
  assert.equal(R.leaderStats(s)[1],atk+3);
  r.hp--;eat(56);assert.equal(r.hp,hp+5);
  eat(64);assert.equal(reload(s).run.maxBelly,95);
  const t=reload(s);
  assert.deepEqual(R.leaderStats(t),R.leaderStats(s));
  const tile=f.start;
  f.traps[tile]=9;
  eat(178);assert(r.revealed.includes(tile));
  eat(204);assert(!f.traps[tile]);
  eat(156);assert.equal(r.fx.evasion,1);
  const ctx=RescueAI.scene(s,f,p.location);
  delete f.loot[tile];
  assert(C.hit(ctx.hero,ctx.hero,"Spikes",r,()=>0,undefined,ctx).affected);
  const loaded=reload(s);
  R.install(loaded.run,loaded);
  assert.equal(R.floor.traps[tile],20);
  const foe={side:1,hp:30,fx:{},types:[],abilities:[],...p.location};
  F.actorStep({s:loaded,f:R.floor,hero:ctx.hero,report:{notes:[]}},foe,()=>0);
  assert.equal(foe.hp,10);
}
{
  const p=start(),s=p.realms.rescue,r=s.run,f=R.floor,n=RescueFriends.leader(s);
  for(const id of [82,82,55,86])I.receive(s,id);
  const rolls=[0.29,0.3,0.1];
  F.trap(p,f,f.start,4,()=>rolls.shift());
  assert.equal(rolls.length,0);assert.equal(s.item84,2);
  assert.deepEqual(s.bag.map(v=>v[0]),[84,82,55,84]);
  I.receive(s,14);assert(B.give(s,n,14));
  F.trap(p,f,f.start,3,()=>assert.fail("No-Stick Cap should bypass selection"));
  B.take(s,n);I.receive(s,28);assert(B.give(s,n,28));
  f.traps[f.start]=17;r.trace=[];
  F.enter(p,f,f.start,{});
  assert.equal(r.trace.length,1);assert.equal(r.trace[0][0],100);
  assert.equal(r.hp,R.leaderStats(s)[0]);
  F.trap(p,f,f.start,3,()=>0.999);
  assert(!B.take(s,n));assert.equal(C.gear(s),0);
  B.clean(s);assert.equal(C.gear(s),28);
  const moves=M.known(s,n);
  F.trap(p,f,f.start,12,()=>0);
  assert(!C.allowed(reload(s).run.fx,moves[0]));
  M.emptyPP(s,n,moves[0]);
  F.trap(p,f,f.start,16,()=>0);
  if(moves.length>1)assert.equal(M.pp(s,n,moves[1]),0);
}
for(let z=75;z<=95;z++){
  const s=start(z).realms.rescue;
  for(let d=1;d<=3;d++){
    s.run.depth=d;R.install(s.run,s);
    const f=R.floor;
    assert.equal(f.layout,"b24e");
    assert.deepEqual(f.params,F.params(52,(z-75)*3+d));
    assert(d===3?f.guards.length:f.spawns.length);
  }
}
console.log("576 weather traces, damage, item and trap persistence and 63 Dojo floors passed.");
// Exercise the same routes as the on-map controls, including the action's
// actual return point, PP deduction and board snapshot after moving.
{
  const p=start(),s=p.realms.rescue,r=s.run,f=R.floor,n=RescueFriends.leader(s);
  s.moves[n]=["Teleport","Nature Power","Metronome","Spikes"];
  f.spawns=[];f.objects={};f.levels={};
  const pp=M.pp(s,n,"Teleport"),report=RescueActions.act(s,p.location,"move","Teleport");
  assert(report.to);
  assert.notEqual(report.to.y*56+report.to.x,f.start);
  assert.equal(M.pp(s,n,"Teleport"),pp-1);
  const ctx=RescueAI.scene(s,f,p.location);
  f.params.tileset=0;
  assert.equal(E.called(ctx,ctx.hero,null,"Nature Power",()=>0),"Surf");
  assert.equal(E.called(ctx,ctx.hero,null,"Metronome",()=>0),"Iron Tail");
  assert.equal(E.called(ctx,ctx.hero,null,"Metronome",()=>0.999),"Fake Out");
  I.receive(s,56,true);assert(!E.use(p,56,s.bag.find(row=>row[0]===56)));
  assert.equal(I.quantity(s,56),1);
}
{
  const p=start(),s=p.realms.rescue,f=R.floor,r=s.run;
  f.spawns=[571];f.objects={571:"Rattata"};f.levels={571:1};f.tiles.fill(1);f.rooms.fill(1);
  f.goal=590;f.initial={};f.traps={};f.loot={};
  p.location={map:R.woods,x:10,y:10,facing:"right"};
  I.receive(s,182);const swap=E.use(p,182);
  assert.equal(swap.to.x,11);assert.equal(r.board.foes[0].k,570);
  p.location=swap.to;I.receive(s,186);assert(E.use(p,186));
  assert.equal(r.board.foes[0].fx.speed,-1);
  I.receive(s,184);assert(E.use(p,184));assert.notEqual(r.board.foes[0].k,570);
  I.receive(s,203);f.tiles[580]=3;assert(E.use(p,203));assert.equal(f.tiles[580],1);
}
for(const [status,period,loss] of [["Poisoned",10,4],["Badly poisoned",2,6],["Burned",20,5]]){
  const u=fighter();u.fx.status=status;
  for(let i=0;i<period;i++)C.tick(u,{},()=>0.6);
  assert.equal(u.hp,200-loss);
  u.fx=C.restore(u.fx);C.tick(u,{},()=>0.6);
  assert.equal(u.hp,200-2*loss);
  const s=start(28).realms.rescue;
  s.run.fx={status,ailmentClock:1};
  const t=reload(s);
  assert.equal(t.run.fx.status,status);
  const hp=t.run.hp;
  R.advance(t);
  assert.equal(t.run.depth,2);
  assert(!C.statuses(t.run.fx).includes(status));
  assert.equal(t.run.hp,hp);
}
console.log("On-map movement, called moves, orbs and residual damage passed.");
{
  const p=start(26),s=p.realms.rescue,r=s.run;
  r.seed=4;r.depth=29;delete r.rng;
  R.install(r,s);
  const f=R.floor,entry=f.house.tiles.find(k=>f.tiles[k]===1&&!f.objects[k]);
  assert(entry);
  p.location.x=entry%56;p.location.y=Math.floor(entry/56);
  r.trace=[];
  F.enter(p,f,entry,{});
  assert.equal(r.trace[0][0],4);
  const spawned=r.board.foes.filter(v=>v.id<0);
  assert(spawned.length>0&&spawned.length<=11);
  for(const {k} of spawned){
    assert(f.house.tiles.includes(k));
    assert(Math.abs(k%56-p.location.x)<=4&&Math.abs(Math.floor(k/56)-p.location.y)<=4);
  }
  const t=reload(s);R.install(t.run,t);
  assert(t.run.ambush);
  assert.deepEqual(t.run.board.foes.filter(v=>v.id<0).map(v=>v.k),spawned.map(v=>v.k));
}
{
  const p=start(),s=p.realms.rescue,n=RescueFriends.leader(s);
  for(const [gear,hit] of [[40,false],[42,true]]){
    I.receive(s,gear);assert(B.give(s,n,gear));I.receive(s,7);
    const foe=fighter();
    assert(C.throwItem(s,7,foe,1,0,false,false,10,()=>0.99));
    assert.equal(foe.hp<foe.max,hit);
    assert(B.take(s,n));
  }
}
console.log("Monster House placement, reload and projectile equipment passed.");
