"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const B=CeladonBusinesses,{store,corner}=B;
let p=Player.create("RED");
p.money=Player.MAX_MONEY;
const counters=[2,4,5].flatMap(n=>WORLD_MAPS["CeladonCity_DepartmentStore_"+n+"F"].people.filter(n=>n.mart));
const stock=()=>counters.flatMap(n=>{
  const list=B.stock(p,n);
  assert.deepEqual(Bag.martStock(list,{exact:true}).map(o=>o.item),list);
  assert.equal(new Set(list).size,list.length);
  return list;
});
const base=stock();
assert(!base.includes("protein")&&!base.includes("super-lure")&&!base.includes("moon-stone"));
assert.equal(base.filter(id=>id.endsWith("-wing")).length,6);
for(const b of [store,corner]){
  assert(!B.buy(p,b));
  assert(!B.invest(p,b,0));
}
B.syncRoom(p);
const room=()=>WORLD_MAPS[B.room];
assert.equal(room().signs.length+room().people.length,0);
p.flags.gameClear=true;
assert(!B.buy(p,store)&&!B.buy(p,corner));
p.flags.barterXp=Barter.LEVELS[29];
p.money=store.price-1;
assert(!B.buy(p,store));
p.money=Player.MAX_MONEY;
assert(B.buy(p,store));
assert(!B.buy(p,store));
assert.deepEqual(stock(),base);
assert(!B.invest(p,store,1));
for(let i=0;i<B.steps-1;i++)B.step(p);
assert.equal(B.collect(p,store),0);
assert(B.buy(p,corner));
delete p.flags.barterXp; // Existing ownership at the base payout rate.
B.step(p);
assert.equal(B.state(p,store).pending,store.income);
assert.equal(B.state(p,corner).steps,1);
const money=p.money;
p.money=0;
assert(!B.invest(p,store,0));
p.money=money;
for(const b of [store,corner]){
  const order=b===store?[0,1,2,3,4,5]:[3,1,0,2];
  for(const i of order){
    const before=stock(),cash=p.money,rate=B.rate(p,b);
    assert(B.invest(p,b,i));
    assert(!B.invest(p,b,i));
    assert.equal(cash-p.money,b.upgrades[i].cost);
    assert.equal(B.rate(p,b),rate+b.upgrades[i].extra);
    if(b===store){
      assert(before.every(id=>stock().includes(id)));
      assert(stock().includes(["tm54","moon-stone","protein","quick-ball","tm95","exp-candy-xl"][i]));
      assert(stock().length>before.length);
    }else{
      B.syncRoom(p);
      assert(room().signs.some(n=>n.script==="Game_EventScript_RouletteTable"));
      assert.equal(room().people.length,Number(!!p.flags.celadonGameCorner.poker)+Number(!!p.flags.celadonGameCorner.blackjack));
      for(const n of room().signs)assert(room().collision[n.y*room().width+n.x]);
    }
  }
}
p=Player.load(JSON.parse(Player.serialize(p))).player;
assert(stock().includes("exp-candy-xl"));
for(let i=0;i<B.steps;i++)B.step(p);
assert.equal(B.state(p,store).pending,store.income+B.rate(p,store));
assert.equal(B.state(p,corner).pending,B.rate(p,corner));
p.money=Player.MAX_MONEY-10;
assert.equal(B.collect(p,corner),10);
p.money=0;
assert.equal(B.collect(p,corner),B.rate(p,corner)-10);
assert.equal(B.collect(p,corner),0);
B.syncRoom({flags:{}});
assert.equal(room().signs.length+room().people.length,0);
console.log("Celadon business purchases, earnings, save, store tiers and card room passed.");

p=Player.create("RED");
Player.addMoney(p,1000000000);
assert.equal(p.money,999999999);
const reload=()=>{p=Player.load(JSON.parse(Player.serialize(p))).player;};
reload();
assert.equal(p.money,999999999);
assert.equal(B.portfolio(p).length,0);
for(const [b,max] of [[B.hotel,20000],[B.museum,18000],[B.anne,60000],[B.silph,100000]]){
  p.flags.gameClear=false;
  p.flags.barterXp=Barter.LEVELS[b.requiredLevel-1];
  assert(!B.buy(p,b));
  p.flags.gameClear=true;
  p.flags.barterXp--;
  assert(!B.buy(p,b));
  p.flags.barterXp++;
  const cash=p.money;
  assert(B.buy(p,b));
  assert.equal(p.money,cash-b.price);
  assert(!B.buy(p,b));
  assert.equal(B.rate(p,b),Barter.profit(p,b.income));
  b.upgrades.forEach((u,i)=>{
    assert(B.invest(p,b,i));
    assert(!B.invest(p,b,i));
    if(u.item)assert(ITEMS[u.item]);
  });
  if(b===B.museum){
    for(const id of B.fossils){
      assert(ITEMS[id]);
      Player.addItem(p,id,2);
      assert(B.donate(p,id));
      assert(!B.donate(p,id));
      assert.equal(Player.itemCount(p,id),1);
    }
  }
  assert.equal(B.rate(p,b),Barter.profit(p,max));
}
assert(B.buy(p,store)&&B.buy(p,corner)&&CeladonRestaurant.buy(p));
for(let i=0;i<3*B.steps+42;i++){B.step(p);CeladonRestaurant.step(p);}
reload();
assert.equal(B.portfolio(p).length,7);
assert.equal(p.flags.silphBusiness.samples,6);
assert.equal(p.flags.pewterMuseum.finds.length,1);
for(const {s,rate} of B.portfolio(p)){
  assert.equal(s.steps,42);
  assert.equal(s.pending,3*rate);
}
for(const b of [...B.properties,null]){
  const get=()=>b?B.collect(p,b):CeladonRestaurant.collect(p);
  const before=Barter.xp(p);
  p.money=Player.MAX_MONEY-99;
  assert.equal(get(),99);
  assert.equal(get(),0);
  assert.equal(Barter.xp(p),before);
  reload();
  Player.addMoney(p,-1);
  assert.equal(get(),1);
  assert.equal(Barter.xp(p),before+1);
}
console.log("Seven properties, wallet, donations, production and partial collection XP passed.");
