"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const K=KamurochoStreets,S=K.shops;
assert.equal(Object.keys(S).length,23);
assert.equal(S[25].get("Staminan X").price,1200);
assert.equal(S[32].get("Staminan X").price,1178);
assert(S[33].has("Scotch Whisky")&&!S[21].has("Scotch Whisky"));
assert(S[21].has("Sweet Potato Shochu")&&!S[33].has("Sweet Potato Shochu"));
assert.deepEqual(S[10],S[14]);
const p=Player.create("RED");
const r=p.realms;
r.yen=Realms.MAX_YEN;
const bag=structuredClone(p.bag);
let checked=0;
for(const [id,stock] of Object.entries(S)){
  const room=WORLD_MAPS["KamurochoVenue"+id];
  assert(room.people.some(person=>person.script==="Kamurocho_Read"));
  assert.equal(stock.size,Object.values(KAMUROCHO_STOCK[id]).flat().length);
  for(const {price,name,group} of stock.values()){
    assert(price>0&&Number.isSafeInteger(price)&&price<=Realms.MAX_YEN);
    assert(K.items[name].value<=price);
    assert(K.describe(name));
    if(["Food","Drinks","Medicine"].includes(group))assert(K.items[name].hp||K.items[name].mp,name);
    if(group==="Weapons")assert(K.items[name].strength,name);
    const sample={yen:price-1};
    assert(!K.buy(sample,id,name));assert(!sample.streetItems);assert.equal(sample.yen,price-1);
    if(K.dineIn(id)){
      sample.yen++;
      assert(!K.buy(sample,id,name));
      const guest={...p,flags:{...p.flags},realms:{...sample,ultimaxVitals:{player:{down:true,spent:10}}}};
      const meal=K.eat(guest,id,name);
      assert(meal.health>0);assert.equal(guest.realms.yen,0);assert(!guest.realms.streetItems);
      checked++;continue;
    }
    sample.yen++;assert(K.buy(sample,id,name));assert.equal(sample.yen,0);
    assert.equal(sample.streetItems[name],1);assert(K.sell(sample,name));
    assert(sample.yen<=price);
    checked++;
  }
}
for(const count of [-1,0,.5,100,Infinity,"1"])assert(!K.buy(r,25,"Tauriner",count));
assert(!K.buy(r,10,"Tauriner"));assert(!K.buy(r,25,"No item"));
assert(K.buy(r,12,"Makoto Surcoat"));assert(K.buy(r,25,"Tauriner",3));
assert.equal(r.yen,Realms.MAX_YEN-130000750);
r.gear="Makoto Surcoat";
const q=Player.load(JSON.parse(Player.serialize(p))).player;
assert.equal(q.realms.yen,r.yen);assert.equal(q.realms.gear,r.gear);assert.deepEqual(p.bag,bag);
const f=Ultimax.hero(q,5),base=f.def;
K.equip(q.realms,f);assert(f.def>base);
assert(K.sell(q.realms,r.gear));assert(!q.realms.gear);
console.log(checked+" price entries validated, purchase and save checks passed.");
