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
