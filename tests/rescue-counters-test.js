"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
(async()=>{
  const p=Player.create("ANDREW"),s=p.realms.rescue;
  Object.assign(s,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],money:90000});
  RescueStory.give(s,"friends");
  p.location=Rescue.spawn;
  async function counter(x,y,...choices){
    const messages=[];
    const name=WORLD_MAPS.MysteryDungeon.signs.find(a=>a.x===x&&a.y===y).script.slice(9);
    await RescueScreen.event(p,name,{
      confirm:async()=>true,say:async text=>messages.push(text),
      choose:async(title,x,y,items)=>{
        const index=choices.shift();
        assert(index===-1||items[index]!=null,title);
        return index;
      }
    });
    assert(!choices.length);
    return messages.flat().join(" ");
  }
  assert.match(await counter(18,16,0,0,0,0,-1,4),/Thank you/);
  assert.match(await counter(20,16,0,0,0,0,-1,4),/Thank you/);
  const money=s.money;
  assert(money<90000);
  await counter(41,17,0,1,3);
  assert.equal(s.bank,1);assert.equal(s.money,money-1);
  await counter(41,17,1,3);
  assert.equal(s.money,money);
  const items=RescueItems.catalog.filter(i=>RescueBag.storable(i)&&RescueBag.amount(s,i)).sort(RescueBag.compare);
  const quantity=RescueBag.amount(s,items[0]);
  await counter(20,31,0,0,...(quantity>1?[0]:[]),0,1,3);
  assert(Object.values(s.storage).some(n=>n>0));
  assert.match(await counter(41,31,1,1,2),/Two or more moves/);
  assert.match(await counter(48,17,0,0,0,0,-1,3),/You can go to Mt. Deepgreen now/);
  const text=RescueStory.scene(s,"awake").join(" ");
  assert.match(text,/ANDREW/);assert.match(text,/Pikachu/);
  console.log("Six shop counters, player name and species passed.");
})();
