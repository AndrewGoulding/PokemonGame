"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const I=RescueItems,C=RescueCombat,R=Rescue,D=RescueItemData;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
assert.equal(D.details.length,240);
assert.equal(D.restrictions.length,64);
assert.equal(I.general.length,30);
assert.equal(I.orbs.length,12);
assert.deepEqual(D.unmatched,["Foe-Hold Orb","Foe-Fear Orb","All-Protect Orb"]);
assert.equal(I.machines.length,RescueMoves.machines.filter(m=>!m.hm).length);
for(const id of new Set([...I.general,...I.orbs,...I.machines,...I.extras,74])){
  const s=R.load(),v=C.items[id];
  assert(!I.trade(s,id));
  s.money=v.price;
  assert(I.trade(s,id),v.name);
  assert.equal(s.money,0);
  const saved=reload(s);
  assert.equal(I.quantity(saved,id),1,v.name);
  assert.equal(R.itemCount(saved),1);
  if(C.gearIDs.includes(id)){
    assert(C.equip(saved,id));
    assert(!I.trade(saved,id,true));
    assert(RescueBag.take(saved,RescueFriends.leader(saved)));
  }
  assert(I.trade(saved,id,true),v.name);
  assert.equal(saved.money,v.sell);
  assert.equal(R.itemCount(saved),0);
  assert(!saved.gear);
  assert(!I.trade(saved,id,true));
}
function enter(zone=0){
  const s=R.load();R.begin(s,zone);s.run.seed=45;delete s.run.mapparam; // Legacy trawl and targeting fixture.
  const location=R.install(s.run);
  return {location,realms:{rescue:s}};
}
{
  const p=enter(),s=p.realms.rescue,r=s.run;
  s.item69=2;s.item75=1;
  assert(C.eat(s,69));assert.equal(r.fx.status,"Sleep");
  assert(C.eat(s,75));assert(!r.fx.status);
  assert(C.eat(s,69));assert(!r.fx.status);
  s.reviverSeeds=1;
  assert.equal(R.takeDamage(s,RescueFriends.leader(s),r.hp),"revived");
  assert.equal(reload(s).item70,1);
  s.item71=1;
  const to=I.warpSeed(p,()=>0);
  assert(to&&to.map===R.woods&&!R.floor.objects[to.y*56+to.x]);
  assert.equal(s.item71,0);
  s.item72=1;
  const target=C.unit("Pidgey",1);
  assert(!C.throwItem(s,72,target,3,0));
  assert(C.throwItem(s,72,target,1,0));assert.equal(target.hp,0);
  s.item193=1;assert(!I.useOrb(p,193));assert.equal(s.item193,1);
  r.sticky=[82];assert(I.useOrb(p,193));assert(!r.sticky);
  s.item192=1;assert(I.useOrb(p,192));assert.equal(s.money,75);assert.equal(s.berries,3);
  R.install(reload(s).run);
  assert(!Object.values(R.floor.objects).some(v=>v==="Money"||v==="Berry"));
}
for(const id of [187,189,190,196,197,198]){
  const p=enter(),s=p.realms.rescue,f=R.floor;
  const k=f.spawns.find(i=>f.tiles[i-1]===1&&!f.objects[i-1]&&f.rooms[i]===f.rooms[i-1]);
  assert(k);
  p.location={map:R.woods,x:k%56-1,y:Math.floor(k/56),facing:"right"};
  s[I.key(id)]=1;
  assert(I.useOrb(p,id));assert.equal(s[I.key(id)],0);
  const r=reload(s).run;
  R.install(r);
  const foe=r.board.foes.find(a=>a.id===k);
  if(id===187)assert.equal(r.fx.speed,1);
  else if(id===198)assert.equal(foe.hp,1);
  else assert.equal(foe.fx.status,({189:"Petrified",190:"Petrified",196:"Sleep",197:"Confused"})[id]);
  if(id===190)assert.notEqual(foe.k,k);
}
{
  const p=enter(2),s=p.realms.rescue;
  s.run.depth=9;R.install(s.run);
  s.item187=1;s.item71=1;
  assert(!I.useOrb(p,187)&&!I.warpSeed(p));
  assert.equal(s.item187+s.item71,2);
}
(async()=>{
  const s=R.load(),p={realms:{rescue:s}};
  s.money=500;
  s.market={seed:1,tier:1,sold:0};
  const steps=["Buy","Power Band","Buy","Yes",null,"Cancel","Sell","Power Band","Sell","Yes","Cancel"];
  const actions={say:async()=>{},confirm:async()=>true,choose:async(q,x,y,rows)=>{
    const label=steps.shift();if(label===null)return -1;
    const i=rows.findIndex(row=>row.startsWith(label));
    assert(i>=0,label);return i;
  }};
  await RescueScreen.event(p,"Kecleon",actions);
  assert.equal(s.item19,1);
  await RescueScreen.event(p,"Kecleon",actions);
  assert.equal(s.item19,0);assert.equal(s.money,250);
  console.log("Item import, shop prices, bag saves, seeds, orb targeting and floor limits passed.");
})();
