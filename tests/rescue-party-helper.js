// Walkthroughs skip travel. Enter each remaining contact through the normal
// step event so the rest of the party continues acting during the battle.
const assert=require("node:assert/strict");
module.exports=async(p,actions)=>{
  const f=Rescue.floor,r=p.realms.rescue.run;
  p.location={map:Rescue.woods,x:f.goal%56,y:Math.floor(f.goal/56)};
  assert.equal(Rescue.step(p).kind,"bossParty");
  for(const id of f.guardSpawns){
    if(r.taken.includes(id))continue;
    const k=r.board?.foes.find(v=>v.id===id)?.k??id;
    p.location={map:Rescue.woods,x:k%56,y:Math.floor(k/56)};
    const e=Rescue.step(p,{...p.location,y:p.location.y+1});
    assert(e.offset.boss);
    await RescueScreen.event(p,e.kind,actions,e.level,e.offset);
    assert(r.hp>0);
  }
  assert(f.guardSpawns.every(id=>r.taken.includes(id)));
};
