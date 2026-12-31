"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=CeladonRestaurant,p=Player.create("RED");
p.money=R.price;
p.playTimeMs=1234567;
p.flags.hoenn={f:{FLAG_SYS_GAME_CLEAR:true}};
assert(!R.buy(p));
p.flags.gameClear=true;
p.money--;
assert(!R.buy(p));
p.money++;
assert(R.buy(p));
assert.equal(p.money,0);
p.money=R.price;
assert(!R.buy(p));
p.playTimeMs+=R.interval-1;
R.accrue(p);
assert.equal(p.money,R.price);
const saved=Player.load(JSON.parse(Player.serialize(p))).player;
saved.playTimeMs+=R.interval+1;
R.accrue(saved);
R.accrue(saved);
assert.equal(saved.money,R.price);
assert.equal(R.collect(saved),2*R.income);
assert.equal(R.collect(saved),0);
assert.equal(saved.money,R.price+2*R.income);
assert.equal(saved.flags.celadonRestaurant.profits,2*R.income);
saved.money=Player.MAX_MONEY-10;
saved.playTimeMs+=R.interval;
R.accrue(saved);
assert.equal(R.collect(saved),10);
assert.equal(saved.money,Player.MAX_MONEY);
assert.equal(saved.flags.celadonRestaurant.profits,2*R.income+10);
const shop=saved.flags.celadonRestaurant;
assert.equal(shop.pending,R.income-10);
const room=WORLD_MAPS.CeladonCity_Restaurant;
saved.playTimeMs+=R.interval;
for(const key of ["seating","menu"]){
  for(let i=1;i<=2;i++){
    const before=saved.money,rate=R.rate(shop),tip=R.nextTip(R.open(shop));
    assert(R.invest(saved,key));
    assert.equal(before-saved.money,R.upgrades[key].cost[i-1]);
    assert(R.rate(shop)>rate);
    assert(R.nextTip(R.open(shop))>tip);
    R.syncMap(saved);
    const expanded=WORLD_MAPS.CeladonCity_Restaurant;
    const offset=shop.seating*5;
    assert.equal(expanded.width,room.width+offset);
    assert.equal(expanded.people[0].x,room.people[0].x+offset);
    assert.deepEqual(expanded.warps,room.warps);
    for(const k of ["collision","elevation","behavior","encounter"]){
      assert.equal(expanded[k].length,expanded.width*expanded.height);
      for(let y=2;y<9;y++)assert.deepEqual(expanded[k].slice(y*expanded.width+8,y*expanded.width+13),room[k].slice(y*room.width,y*room.width+5));
    }
  }
  assert(!R.invest(saved,key));
}
assert.equal(R.collect(saved),2*R.income-10);
saved.playTimeMs+=R.interval;
assert.equal(R.collect(saved),R.rate(shop));
const upgraded=R.open(Player.load(JSON.parse(Player.serialize(saved))).player.flags.celadonRestaurant);
assert.equal(upgraded.tables.length,10);
assert.equal(upgraded.foods,5);
R.serve(upgraded,14);
R.serve(upgraded,4);
assert.equal(upgraded.tips,800);
R.syncMap(p);
assert.equal(WORLD_MAPS.CeladonCity_Restaurant,room);
const s=R.open();
R.serve(s,0);
assert.equal(s.served,0);
for(const i of [0,1]){
  R.serve(s,6+i);
  R.serve(s,i);
}
assert.equal(s.tips,900);
R.serve(s,6);
R.serve(s,2);
assert.equal(s.missed,1);
assert.equal(s.streak,0);
for(let i=0;i<600;i++)R.advance(s,100);
assert(s.missed>1);
assert.equal(s.time,0);
assert.equal(R.serve(s,6),undefined);
assert.equal(s.tips,900);
console.log("Champion gate, purchase, collection, upgrades, map expansion, save, wallet cap, serving and timeouts passed.");
