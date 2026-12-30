"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,F=RescueFriends,D=RescueFollowups,E=RescueFloor,C=RescueCombat;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
const pos=k=>({map:R.woods,x:k%56,y:Math.floor(k/56),facing:"right"});
assert.equal(D.voices.length,424);
assert.equal(D.pins.filter(v=>v===null).length,57);
assert.equal(D.traps.length,21);
const s=R.load();
for(const [name,v] of Object.entries(D.recruits)){
  assert.equal(F.home(name).id,v.area,name);
  assert.equal(F.rate(s,name),v.rate,name);
}
RescueStory.finish(s,40,true);
assert(!F.members(s).includes("Gardevoir"));
RescueStory.give(s,"Gardevoir");
assert.equal(F.level(reload(s),"Gardevoir"),25);
const post=R.load({cleared:[1,17],story:["friends"]});
assert(!RescueStory.jobs(post).includes("Marill"));
assert.equal(F.level(R.load({cleared:[1]}),"Magnemite"),7);
assert(!F.members(post).includes("Spinda"));
const old=R.load({story:["Marill","friends"],levels:{Marill:15}});
assert(F.join(old,"Marill"));assert.equal(F.level(old,"Marill"),15);
assert(F.canRelease(old,"Marill"));
old.levels.Bulbasaur=90;old.hasBow=true;old.bowHolder="Bulbasaur";
R.begin(old,1);
const hit={dx:1,dy:0,attacker:"Bulbasaur"};
assert(F.offer(old,"Marill",hit,0));assert(!F.offer(old,"Gardevoir",hit,0));
assert.equal(RescueDialogue.voice(s,"Gardevoir"),"cute_small_species");
assert.equal(RescueDialogue.voice(s,"Pikachu"),"partner");
const seeds={},layouts=new Set();
for(let i=0;i<150;i++){
  const f=R.generate(i,1,1,{modern:true});
  layouts.add(f.layout);
  for(const key of ["house","shop","traps"])if(f[key])seeds[key]??=i;
  for(const k of Object.keys(f.traps)){
    assert(!f.objects[k]&&f.loot[k]==null&&+k!==f.goal&&+k!==f.start);
  }
  if(f.shop)assert(!f.shop.carpet.includes(f.start)&&!f.shop.carpet.includes(f.goal));
  if(f.house)assert.notEqual(f.house.room,f.rooms[f.start]);
}
assert.equal(layouts.size,4);
assert.equal(R.generate(12,9,2,{modern:true}).layout,"beetle");
function setup(key){
  const s=R.load();
  // The ambush persistence case spends a stationary turn surrounded by enemies.
  if(key==="house")s.levels[RescueFriends.leader(s)]=s.levels[s.partner]=40;
  R.begin(s,1);s.run.seed=seeds[key];delete s.run.mapparam; // Replay pre-mapparam saves.
  const location=R.install(s.run,s);
  return {s,f:R.floor,r:s.run,p:{realms:{rescue:s},location}};
}
{
  const {s,f,p,r}=setup("house");
  const k=f.rooms.findIndex((v,i)=>v===f.house.room&&!f.objects[i]);
  p.location=pos(k);
  const e=E.enter(p,f,k);
  assert(e.offset.message.includes("Monster House"));
  const count=r.board.foes.filter(v=>v.id<0).length;
  assert(count>=8&&r.board.foes.length<=E.cap);
  const copy=reload(s);R.install(copy.run,copy);
  assert(copy.run.ambush);
  assert.deepEqual(R.floor.objects,f.objects);
  RescueAI.walk(copy,R.floor,p.location,p.location,()=>0.4);
  const again=reload(copy);R.install(again.run,again);
  assert.equal(again.run.board.foes.length,copy.run.board.foes.length);
}
for(const pay of [true,false]){
  const {s,f,p,r}=setup("shop"),k=Number(Object.keys(f.shop.goods)[0]),id=f.shop.goods[k];
  s.money=20000;
  assert(E.trade(s,f,k,"take"));assert.equal(RescueItems.quantity(s,id),0);
  const cost=E.price(f,r);assert.equal(cost,C.items[id].price);
  const unpaid=reload(s);R.install(unpaid.run,unpaid);
  assert.equal(E.price(R.floor,unpaid.run),cost);
  unpaid.money=cost-1;
  assert(!E.trade(unpaid,R.floor,k,"pay"));
  assert.equal(E.price(R.floor,unpaid.run),cost);
  assert.equal(unpaid.money,cost-1);
  assert(E.trade(unpaid,R.floor,k,"return"));
  assert.equal(E.price(R.floor,unpaid.run),0);
  assert.equal(R.floor.shop.goods[k],id);
  assert.equal(RescueItems.quantity(unpaid,id),0);
  R.install(s.run,s);
  if(pay){assert(E.trade(s,f,k,"pay"));assert.equal(s.money,20000-cost);}
  else E.steal(p,f);
  const copy=reload(s);R.install(copy.run,copy);
  assert.equal(RescueItems.quantity(copy,id),1);assert(!R.floor.shop.goods[k]);
  if(!pay)assert.equal(copy.run.board.foes.filter(v=>v.name==="Kecleon"&&!v.fx.speed).length,1);
}
for(let id=1;id<=20;id++){
  const {s,p,r,f}=setup("traps");
  s.item82=2;r.hp=30;
  const e=E.trap(p,f,f.start,id,()=>0);
  assert(e.message.startsWith(D.traps[id][0]));
  if(id===3)assert.deepEqual(r.sticky,[82]);
  if(id===4)assert.equal(s.item84,2);
  if(id===6)assert(e.pit);
  if(id===7)assert(e.to);
  if(id===9)assert.equal(r.fx.status,"Confused");
  if(id===10)assert.equal(r.fx.status,"Sleep");
  if(id===11)assert.equal(r.fx.speed,-1);
  if(id===17||id===20)assert.equal(r.hp,id===17?20:10);
  const copy=reload(s);R.install(copy.run,copy);
}
{
  const {s,f,p,r}=setup("traps");
  const k=Number(Object.keys(f.traps)[0]);f.traps[k]=17;
  s.iq={Bulbasaur:700};RescueIQ.toggle(s,"Bulbasaur",19);
  const before=r.hp;
  E.enter(p,f,k);assert.equal(before,r.hp);
  assert(reload(s).run.revealed.includes(k));
  E.enter(p,f,k);assert.equal(before-10,r.hp);
}
(async()=>{
  const {s,p,f,r}=setup("shop");
  const k=Number(Object.keys(f.shop.goods)[0]),id=f.shop.goods[k];
  p.location=pos(k);
  const ev=R.step(p);
  assert.equal(ev.kind,"floorEvent");
  await RescueScreen.event(p,ev.kind,{choose:async(q,x,y,opts)=>opts.indexOf("Carry unpaid"),say:async()=>{}},1,ev.offset);
  assert.deepEqual(r.basket,[k]);
  const saved=reload(s);
  R.install(saved.run,saved);
  assert.equal(E.price(R.floor,saved.run),C.items[id].price);
  p.realms.rescue=saved;p.location=pos(f.start);
  const alert=R.step(p,{...p.location});
  assert(alert.offset.theft&&saved.run.thief);
  assert.equal(RescueItems.quantity(saved,id),1);
  const game=setup("traps");
  const key=Number(Object.keys(game.f.loot).find(t=>game.f.tiles[t]===1));
  game.p.location=pos(key);
  assert.equal(R.step(game.p).kind,"floorEvent");
  R.install(reload(game.s).run);
  assert(!Object.hasOwn(R.floor.loot,key));
  console.log("Follow-up imports, recruits, layouts, traps, ambush persistence and shop payments passed.");
})();

// An empty B9F item roll must still give the player a reachable Chestnut.
{
  const s=R.load();
  R.begin(s,42);
  Object.assign(s.run,{seed:440,depth:9});
  delete s.run.explored;
  R.install(s.run,s);
  const k=Number(Object.keys(R.floor.loot).find(k=>R.floor.loot[k]===104));
  assert(Number.isInteger(k));
  assert(E.collect(s,R.floor,k));
  const copy=reload(s);
  R.install(copy.run,copy);
  assert.equal(R.floor.loot[k],undefined);
}
{
  const s=R.load();
  R.begin(s,1);
  const f=R.floor;
  assert(f.explored.has(f.start));
  const hidden=f.tiles.findIndex((t,i)=>t===1&&!f.explored.has(i));
  assert(hidden>=0);
  R.explore(s.run,hidden);
  const copy=reload(s);
  R.install(copy.run,copy);
  assert.deepEqual(R.floor.explored,f.explored);
  assert(R.floor.explored.has(hidden));
  R.advance(copy);
  assert.deepEqual(R.floor.explored,new Set(copy.run.explored));
}
