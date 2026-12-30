"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const F=RescueFriends,R=RescueDirection;
const team=extra=>Rescue.load({hero:"Pikachu",partner:"Squirtle",story:["friends"],money:130,...extra});
async function visit(s,...choices){
  const log=[];
  await RescueScreen.event({realms:{rescue:s}},"Wigglytuff",{
    say:async lines=>log.push(...[].concat(lines)),
    choose:async(prompt,x,y,items,opts)=>{
      log.push(prompt);
      const choice=choices.shift();
      if(typeof choice==="function")return choice(items,opts);
      if(choice===-1)return -1;
      assert(items.includes(choice),JSON.stringify({choice,prompt,items}));
      return items.indexOf(choice);
    }
  });
  assert.equal(choices.length,0);
  return log.join(" ").replaceAll("#W","").replace(/\s+/g," ");
}
(async()=>{
  assert.deepEqual(R.clubDialogue.map(g=>Object.keys(g).length),[20,20]);
  assert.equal(Object.keys(R.clubAreas).length,57);
  for(const a of F.areas){
    const {description,...data}=R.clubAreas[a.name];
    assert(description.length>10);
    assert.deepEqual(data,{capacity:a.capacity,price:a.price,unlock:a.unlock});
  }
  const s=team();
  for(const n of ["Geodude","Tentacool","Clefairy","Zapdos"])RescueMissions.seen(s,n);
  const check=await visit(s,"Check","Pikachu","Tentacool","Clefairy","Zapdos",-1,"Cancel");
  assert.match(check,/already go/);
  assert.match(check,/Bountiful Sea.*find out more/);
  assert.match(check,/Mt. Moonview.*can't get/);
  assert.match(check,/Legendary Island.*can't get/);
  const info=await visit(s,"Buy","Mt. Deepgreen","Info",-1,"Cancel");
  assert.match(info,/lush plant life.*Geodude \?\?\?/);
  assert(!info.includes("Graveler"));
  await visit(s,"Buy","Mt. Deepgreen","Buy","No",-1,"Cancel");
  assert.equal(s.money,130);
  assert(!F.owned(s,F.home("Geodude")));
  const bought=await visit(s,"Buy","Mt. Deepgreen","Buy","Yes","Beau Plains","Buy",-1,"Cancel");
  assert.match(bought,/Yoomtaaaaaaah!.*Congratulations.*don't have any money/);
  assert.equal(s.money,0);
  assert(F.owned(Rescue.load(s),F.home("Geodude")));
  const rest=team();
  rest.story.push(...F.areas.filter(a=>a.method==="S"&&a.name!=="Mt. Deepgreen").map(a=>a.name));
  assert.match(await visit(rest,"Buy","Mt. Deepgreen","Buy","Yes"),/fresh out/);
  assert.match(await visit(rest,"Buy"),/can't add/);
  rest.cleared.push(17);
  rest.money=15000;
  await visit(rest,"Buy","Bountiful Sea","Buy","Yes","Southern Island","Buy","Yes",-1,"Cancel");
  assert(rest.story.includes("Southern Island"));
  assert.equal(rest.money,15000-5500-RescueStory.shop["Southern Island"]);
  assert.match(await visit(team({story:["friends","Fugitives"]}),"Info","Cancel"),/Zzz/);
  console.log("Friend Club dialogue, 57 area records, Check, Info, story gates, purchases and sold-out states passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
