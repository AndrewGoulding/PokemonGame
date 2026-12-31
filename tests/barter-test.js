"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const p=Player.create("RED"),B=Barter,C=CeladonBusinesses,R=CeladonRestaurant;
const set=level=>p.flags.barterXp=Barter.LEVELS[level-1];
const reload=p=>Player.load(JSON.parse(Player.serialize(p))).player;
assert.equal(B.level(p),1);
assert.equal(B.LEVELS.length,100);
{
  const trader=Player.create("TRADE");
  Realms.enter(trader,"hub");
  trader.location={map:"RealmHub",x:17,y:5};
  trader.money=50000;
  trader.flags.barterXp=B.LEVELS[1]-2;
  assert(!Realms.convert(trader,"money","dp",1001));
  assert.equal(B.xp(trader),148);
  assert(Realms.convert(trader,"money","dp",1002));
  assert.equal(B.level(trader),2);
  assert(Realms.convert(trader,"dp","money",501));
  assert.equal(B.xp(trader),152);
  assert(Realms.convert(trader,"money","dp",50000));
  assert.equal(B.xp(reload(trader)),162);
}
assert.equal(B.LEVELS[1],150);
for(let i=1;i<100;i++){
  p.flags.barterXp=B.LEVELS[i]-1;
  assert.equal(B.level(p),i);
  assert.equal(B.progress(p),"Lv. "+i);
  B.service(p,1);
  assert.equal(B.level(p),i+1);
}
p.flags.barterXp=Mining.LEVELS[65];
assert.equal(B.xp(reload(p)),Mining.LEVELS[65]);
assert(B.level(reload(p))<30);
set(1);
for(const id of ["fast-ball","lure-ball"]){
  assert.equal(Bag.sellPrice(id),500);
  assert(Bag.isBall(id)&&!Bag.isKeyItem(id));
}
assert.match(Bag.description("fast-ball"),/base Speed of 100 or more/);
assert.equal(B.buy(p,200),200);
assert.equal(B.sell(p,100),100);
p.money=Player.MAX_MONEY;
p.flags.gameClear=true;
for(const [level,b] of [[10,R],[20,C.corner],[30,C.store]]){
  const buy=()=>b===R?R.buy(p):C.buy(p,b);
  set(level-1);
  assert(!buy());
  set(level);
  assert(buy());
}
const old=reload(p);
delete old.flags.barterXp;
const owner=reload(old);
assert.equal(B.level(owner),1);
assert(owner.flags.celadonRestaurant&&C.state(owner,C.corner)&&C.state(owner,C.store));
for(const q of [owner,p]){
  if(q===p)set(100);
  for(let i=0;i<C.steps;i++){R.step(q);C.step(q);}
  const factor=q===p?1.5:1;
  for(const b of [C.store,C.corner])assert.equal(C.state(q,b).pending,b.income*factor);
  const shop=q.flags.celadonRestaurant;
  assert.equal(shop.pending,R.income*factor);
  assert.equal(R.nextTip(R.open(shop,q)),400*factor);
}
assert.equal(B.martPrice(p,"poke-ball",200),160);
assert.equal(B.sell(p,100),120);
assert.match(B.progress(p),/MAX/);
set(50);
const y=p.realms,K=KameGame;
y.area="duel";y.dp=0;y.packTokens=1;
const key=K.packsSold(y)[0],basket=[{key,n:1}],start=B.xp(p);
assert(!K.buy(y,basket,false,p));
assert(K.buy(y,basket,true,p));
assert.equal(B.xp(p),start);
y.dp=K.packPrice(key,false,p);
assert(K.buy(y,basket,false,p));assert.equal(y.dp,0);
assert(B.xp(p)>start);
const price=K.packSellPrice(key,p);
assert.equal(K.sellPacks(y,key,2,p),price*2);
const before=B.xp(p);
const street=KamurochoStreets;
y.area="kamurocho";y.yen=1080;
assert(street.buy(y,25,"Staminan X",1,p));assert.equal(y.yen,0);
assert(street.sell(y,"Staminan X",p));assert(B.xp(p)>before);
const s=Rescue.load({hero:"Pikachu",partner:"Squirtle",market:{seed:1,tier:1,sold:0},money:450});
const I=RescueItems,row=I.market(s)[0],xp=B.xp(p);
assert(I.purchase(s,row.slot,p));assert.equal(s.money,0);
assert(!I.purchase(s,row.slot,p));assert.equal(B.xp(p),xp+2);
const slot=RescueBag.slots(s)[0],value=I.salePrice(slot,p);
assert(!I.sellSlots(s,[slot],value+1,p));
assert(I.sellSlots(s,[slot],value,p));assert.equal(s.money,value);
assert.equal(B.xp(reload(p)),B.xp(p));
console.log("Shared Barter XP, quotes, business thresholds, legacy ownership and multipliers passed.");
for(const unit of [250,499,500,750,1499,4000,5000]){
  set(1); B.earn(p,1,unit);
  const single=B.xp(p);
  for(const qty of [2,17,99]){
    set(1); B.earn(p,qty,unit*qty);
    assert.equal(B.xp(p),qty*single);
  }
}
set(1);
assert.equal(B.service(p,0),0);
assert.equal(B.service(p,5),15);
assert.equal(B.xp(reload(p)),15);
set(100);
assert.equal(B.service(p,10),0);
// Exercise the actual sale paths, including a stack consumed by Kecleon.
set(1);
const stack=Rescue.load({hero:"Pikachu",partner:"Squirtle",market:{seed:1,tier:1,sold:0},money:1000});
const bundle=I.market(stack)[2];
assert(I.purchase(stack,bundle.slot));
const items=RescueBag.slots(stack),quote=I.salePrice(items[0],p);
assert.equal(items[0][1],5);
assert(!I.sellSlots(stack,items,quote+1,p));
assert.equal(B.xp(p),0);
assert(I.sellSlots(stack,items,quote,p));
assert.equal(B.xp(p),5*(2+Math.min(8,Math.floor(quote/5/500))));
for(const pack of K.PACK_SETS){
  const sell=n=>{
    set(1);
    assert(K.sellPacks({area:"duel",dp:0,packs:{[pack]:n}},pack,n,p));
    return B.xp(p);
  };
  assert.equal(sell(2),2*sell(1));
}
console.log("Bulk sales, stack consumption and restaurant XP passed.");
