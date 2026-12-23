"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const K=KamurochoStreets,G=KamurochoGames,U=Ultimax;
const p=Player.create("RED"),r=p.realms;
r.area="kamurocho";
const always=()=>0;
for(const location of [KAMUROCHO.sewer,KAMUROCHO.street,{map:"Kamurocho",x:47,y:52},
  ...Object.values(KAMUROCHO.venues).flatMap(v=>[v.inside,v.outside])]){
  p.location={...location};
  for(let i=0;i<30;i++)assert.equal(K.step(p,always),undefined);
}
p.location={...KAMUROCHO.street,y:101};
for(let i=0;i<24;i++)assert.equal(K.step(p,always),undefined);
assert.equal(K.step(p,()=>.1),undefined);
assert.equal(K.step(p,always).type,"street-patrol");
assert.equal(K.step(p,always),undefined);
const team=[U.hero(p,10),U.yakuza("Kiryu",10,"kiryu")];
assert.equal(K.opponents(team,()=>.99).length,2);
assert.equal(K.opponents(team,always).length,1);
const weakest=K.opponents([{lv:5}],always);
const strongest=K.opponents([{lv:100},{lv:100},{lv:100}],()=>.99);
for(const end of ["lost","ran"])assert.equal(K.reward(r,end,strongest,always),undefined);
assert.equal(r.yen,0);
assert.equal(K.reward(r,"won",strongest,()=>.99).yen,50000);
assert.equal(K.reward(r,"won",strongest.slice(0,2),()=>.99).yen,40000);
assert.equal(K.reward(r,"won",K.opponents(team,()=>.99),()=>.99).yen,20750);
assert.equal(r.yen,110750);
const nearCap={yen:Realms.MAX_YEN-42};
assert.equal(K.reward(nearCap,"won",strongest,()=>.99).yen,42);
assert.equal(nearCap.yen,Realms.MAX_YEN);
assert(!r.streetItems);
for(const group of [.1,.5,.82,.98]){
  for(let i=0;i<30;i++){
    const rolls=[0,group,i/30];
    const reward=K.reward(r,"won",weakest,()=>rolls.shift());
    assert.equal(reward.yen,10000);assert(K.items[reward.item]);
  }
}
assert.deepEqual(Object.keys(r.streetItems).sort(),["Salmon Onigiri","Takoyaki","Bento Lunch Set","Oden",
  "Pocket Tissues","Staminan X","Toughness Z","Tauriner","Staminan XX","Toughness ZZ","Tauriner +",
  "Wooden Bat","Iron Pipe","Brass Knuckles","Silver Plate","Gold Plate"].sort());
r.weapon="Iron Pipe";r.streetItems[r.weapon]=1;
const restored=Player.load(JSON.parse(Player.serialize(p))).player.realms;
assert.equal(restored.weapon,r.weapon);assert.deepEqual(restored.streetItems,r.streetItems);
assert.equal(restored.streetGrace,23);
const strength=team[0].str;
K.equip(restored,team[0]);assert(team[0].str>strength);
const before=restored.yen;
assert(K.sell(restored,r.weapon));assert.equal(restored.weapon,undefined);
assert.equal(restored.yen,before+600);
assert(!K.sell(restored,r.weapon));
restored.yen=Realms.MAX_YEN;
assert(!K.sell(restored,"Pocket Tissues"));
assert.equal(K.reward(restored,"won",weakest,()=>.8).yen,0);
const actor=team[1];
assert(!K.use(r,actor,"Toughness Z"));
actor.hp=1;
assert(K.use(r,actor,"Staminan X"));assert(actor.hp>1&&actor.mp===35);
assert(K.use(r,actor,"Tauriner +"));assert.equal(actor.mp,100);
assert(K.use(r,actor,"Salmon Onigiri"));
assert(!K.use(r,actor,"Wooden Bat"));
for(const [id,fee] of Object.entries(G.fees)){
  r.yen=fee-1;assert(!G.pay(r,id));assert.equal(r.yen,fee-1);
  r.yen=fee;assert(G.pay(r,id));assert.equal(r.yen,0);
}
console.log("Street encounters, drops, item use, weapons, pawn sales, fees and save round trip passed.");
const paths=K.routes(28,101,10,(x,y)=>x===29&&y===101);
assert(paths.size>10);
assert(!paths.has("29,101"));
assert(!paths.has("28,100"));
for(const tile of paths.values()){
  assert(!World.blockAt("Kamurocho",tile.x,tile.y).collision);
  assert(!K.safeTile(tile.x,tile.y));
  if(!tile.distance)continue;
  const [dx,dy]=World.DIRS[tile.facing];
  assert.equal(paths.get((tile.x+dx)+","+(tile.y+dy)).distance,tile.distance-1);
}
