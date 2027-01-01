"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,F=RescueFriends;
function visit(name){
  const s=R.load({recruits:[name]}),area=F.home(name),pos=R.visit(s,area),npc=WORLD_MAPS[area.map].signs[0];
  function tick(...values){R.wander(area,pos,npc.next,()=>values.shift()??0);}
  return {s,area,pos,npc,tick};
}
for(const name of ["Kakuna","Silcoon","Cascoon","Rayquaza"]){
  const {npc,tick}=visit(name);
  assert(npc.stationary&&npc.dir==="down");
  tick(0.5,0.51);
  assert.equal(npc.state,"TURN");
  tick();
  assert.equal(npc.state,"IDLE");
  assert.deepEqual([npc.x,npc.y],npc.origin);
}
{
  const {s,area,npc,tick,pos}=visit("Magnemite");
  const [x,y]=npc.origin;
  pos.x=x+1;pos.y=y;
  tick(0.5,0.15,0.95);
  assert.equal(npc.state,"IDLE","no corner cutting");
  pos.y=y+10;
  tick(0.5,0.15,0.95);
  assert.equal(npc.state,"WANDER");
  assert.deepEqual([npc.x,npc.y],[x+1,y+1]);
  assert.equal(npc.next,npc.from.time+350);
  tick();tick();tick();
  assert.deepEqual([npc.x,npc.y],[x+3,y+3]);
  assert.equal(npc.state,"IDLE");
  for(let i=0;i<15;i++)tick(0.5,0.15,0.95);
  assert(npc.x<=x+6&&npc.y<=y+6);
  assert.notDeepEqual([npc.x,npc.y],npc.origin);
  R.visit(s,area,pos);
  const other=WORLD_MAPS[area.map].signs[0];
  for(const key of ["x","y","origin","mood","heading"])assert.deepEqual(other[key],npc[key]);
}
(async()=>{
  const {s,pos,npc}=visit("Magnemite");
  s.cleared.push(17);
  const player={realms:{rescue:s},location:pos};
  await RescueScreen.event(player,"resident:Magnemite",{choose:async(q,x,y,list)=>{
    assert.equal(npc.state,"INTERACT");
    assert(list.includes("Give Item")&&list.includes("Join Team"));
    assert(!list.includes("Make Leader")&&!list.includes("Say Farewell"));
    return -1;
  }});
  assert.equal(npc.state,"IDLE");
  console.log("Resident scripts, diagonals, radius, stationary templates and interaction passed.");
})();
(async()=>{
  const s=R.load({hero:"Pikachu",partner:"Squirtle",cleared:[17],recruits:["Mew"],
    story:[F.home("Mew").name,"Luminous Cave","Team formation"]});
  assert(F.canRelease(s,"Mew"));
  const p={realms:{rescue:s},location:R.visit(s,F.home("Mew"))};
  for(const release of [false,true]){
    let confirmations=0;
    await RescueScreen.event(p,"resident:Mew",{
      choose:async(q,x,y,list)=>list.indexOf("Say Farewell"),say:async()=>{},
      confirm:async q=>{
        if(++confirmations===1)return true;
        assert.match(q,/gone forever/);
        return release;
      }
    });
    assert.equal(confirmations,2);
    assert.equal(F.members(R.load(s)).includes("Mew"),!release);
  }
  assert(!F.available(R.load(s),"Mew"));
})();
