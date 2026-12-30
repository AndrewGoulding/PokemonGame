"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const I=RescueItems,B=RescueBag,C=RescueCombat;
const team=extra=>Rescue.load({hero:"Pikachu",partner:"Squirtle",market:{seed:1,tier:1,sold:0},...extra});
async function visit(s,purple,...choices){
  const log=[];
  await RescueScreen.event({realms:{rescue:s}},purple?"PurpleKecleon":"Kecleon",{
    say:async pages=>log.push(...pages),
    choose:async (prompt,x,y,items)=>{
      log.push(prompt);
      const i=choices.shift();
      assert(i===-1||items[i]!=null,prompt);return i;
    }
  });
  assert.equal(choices.length,0);
  return log.join(" ").replaceAll("#W","").replace(/\s+/g," ");
}
(async()=>{
  assert.deepEqual(RescueDirection.shopDialogue.map(v=>Object.keys(v).length),[23,23,23,23]);
  for(const id of [0,105,119,120,121,122])assert.equal(I.salePrice([id,1]),0);
  const s=team({money:499});
  assert.match(await visit(s,false,0,0,0,-1,4),/enough money/);
  assert.equal(s.market.sold,0);
  assert.match(await visit(s,true,1,4),/nothing/);
  assert.match(await visit(s,true,3,4),/Technical Machines/);
  s.money=500;
  const rows=I.market(s);
  s.market.sold=255^(1<<rows[0].slot);
  assert.match(await visit(s,false,0,0,0,0,4),/completely sold out/);
  assert.match(await visit(s,false,0,4),/new merchandise/);
  assert.equal(I.market(s,1).length,4);
  assert.equal(s.money,0);
  const t=team({money:99990,berries:1});
  assert.match(await visit(t,false,1,0,0,-1,4),/complete this deal/);
  assert.match(await visit(t,false,2,4),/overflowing/);
  assert.deepEqual([t.money,t.berries],[99990,1]);
  t.berries=20;
  assert.match(await visit(t,false,0,4),/no space/);
  const stack=team({money:1000});
  const bundle=I.market(stack)[2];
  assert(I.purchase(stack,bundle.slot));
  const total=bundle.quantity*C.items[bundle.id].sell;
  const slot=B.slots(stack)[0];
  assert(!I.sellSlots(stack,[slot,slot],2*total));
  assert(!I.sellSlots(stack,[slot],total+1));
  assert.equal(I.quantity(stack,bundle.id),5);
  await visit(stack,true,1,0,0,0,4);
  assert.equal(stack.money,1000-5*C.items[bundle.id].price+total);
  assert.equal(B.count(stack),0);
  const duplicates=team({money:0,berries:2});
  const bag=B.slots(duplicates),quote=2*C.items[55].sell;
  duplicates.berries=1;
  assert(!I.sellSlots(duplicates,bag,quote));
  assert.deepEqual([duplicates.money,duplicates.berries],[0,1]);
  duplicates.berries=2;
  assert(I.sellSlots(duplicates,bag,quote));
  assert.deepEqual([duplicates.money,duplicates.berries,B.count(duplicates)],[quote,0,0]);
  const wish=team({money:0});
  const stone=I.catalog.find(id=>I.label(id)==="Wish Stone");
  I.receive(wish,stone);
  const info=await visit(wish,true,1,0,1,-1,4);
  assert.match(info,/Wish Cave/);
  assert.doesNotMatch(info,/#C.|#R/);
  assert.equal(I.quantity(wish,stone),1);
  const asleep=team({story:["Fugitives"]});
  for(const purple of [false,true])assert.match(await visit(asleep,purple,3,4),/Zzz/);
  console.log("Kecleon menus, alternate dialogue, inventory limits and stack prices passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
