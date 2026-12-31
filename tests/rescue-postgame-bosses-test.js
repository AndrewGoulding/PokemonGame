"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,A=RescueAI,F=RescueFriends;
for(const [depth,theme] of [[1,0],[15,0],[16,49],[39,49],[40,74]])
  assert.equal(R.generate(1,depth,19).theme,theme);
function room(zone,depth){
  const s=R.load({hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:75,Pikachu:75},
    cleared:[17],story:["awake","friends","Wish Stone"],moves:{Squirtle:["Ice Beam"]}});
  R.begin(s,zone,1);
  if(s.run.temporary){
    Object.assign(s.run.temporary,{levels:{...s.levels},moves:{...s.moves}});
    s.run.hp=R.leaderStats(s)[0];
  }
  s.run.depth=depth||R.zones[zone].floors.length;
  delete s.run.explored;
  const p={realms:{rescue:s},location:R.install(s.run,s)};
  const ctx=A.scene(s,R.floor,p.location),foe=ctx.list.find(v=>v.side);
  assert(R.floor.soloBoss&&foe);
  assert.equal(foe.name,R.floor.target);
  return {s,p,ctx,foe};
}
for(const [zone,depth,hp] of [[19,40,600],[20,99,800],[21,20,950],[23,99,900],[26,99,350],
  [27,15,450],[27,25,450],[27,35,450],[29,25,600],[34,30,600],[35,30,650],[37,30,650],[60,40,800]]){
  const {s,p,ctx,foe}=room(zone,depth);
  assert.equal(foe.hp,hp,foe.name);
  if(zone===19){
    assert.equal(s.run.weather,"rain");
    assert.equal(foe.id,571);
    assert.equal(R.floor.params.fixed_room_id,22);
  }
  foe.hp-=40;
  A.store(ctx);
  const copy=R.load(JSON.parse(JSON.stringify(s)));
  R.install(copy.run,copy);
  const enemy=A.scene(copy,R.floor,p.location).list.find(v=>v.side);
  assert.deepEqual([enemy.name,enemy.hp,enemy.max],[foe.name,hp-40,hp]);
}
// Wish Cave resets levels for the trip, removes carried money once and
// allows supplies. A reload must not wipe newly earned money or levels.
{
  const s=R.load({hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:75,Pikachu:60},
    cleared:[17],story:["friends","Save Medicham"],money:500,reviverSeeds:20});
  R.begin(s,26,1);
  assert.equal(F.level(s),1);
  assert.equal(s.money,0);
  assert.equal(s.reviverSeeds,20);
  s.money=123;
  RescueProgress.gain(s,F.leader(s),1000);
  const copy=R.load(JSON.parse(JSON.stringify(s)));
  assert(F.level(copy)>1);
  assert.equal(F.level(copy),F.level(s));
  assert.equal(copy.money,123);
  R.endRun(copy);
  assert.equal(F.level(copy),75);
  assert.equal(copy.reviverSeeds,20);
  assert.equal(copy.money,123);
}
// Pre-grid Wish Cave saves lack a defeated spawn. The old warp tile
// must survive repeated reloads, even with a prize on the new exit tile.
{
  let {s}=room(26);
  const goal=R.floor.guardSpawns[0],tile=R.floor.goal;
  Object.assign(s.run,{wish:0,wishDrops:{[tile]:[0,RescueRecordData.money[1]]}});
  for(let i=0;i<2;i++){
    s=R.load(JSON.parse(JSON.stringify(s)));
    R.install(s.run,s);
    assert.equal(R.floor.goal,goal);
    assert.equal(R.floor.loot[tile],0);
    assert(!R.floor.soloBoss&&!R.floor.objects[goal]);
  }
}
(async()=>{
  // Saving on the rescue floor must preserve the objective. On later visits
  // only the stairs remain, even if the team no longer carries the stone.
  for(const count of [0,20]){
    let s=R.load({hero:"Squirtle",partner:"Pikachu",cleared:[17],story:["friends","Save Medicham"],reviverSeeds:count});
    R.begin(s,26,1);
    s.run.depth=20;
    s=R.load(JSON.parse(JSON.stringify(s)));
    const p={realms:{rescue:s},location:R.install(s.run,s)};
    assert.equal(R.floor.goal,457);
    assert.equal(R.floor.target,"Medicham");
    await RescueScreen.event(p,"goal",{say:async()=>{},warp:async loc=>p.location=loc});
    assert(!s.run&&!s.cleared.includes(26));
    assert(s.story.includes("Wish Stone"));
    assert.equal(count?s.storage[54]:s.item54,1);
    assert(!RescueStory.at(s,"bulletin").some(e=>e.key==="Gengar missing"));
    s.cleared.push(19);
    assert(RescueStory.at(s,"bulletin").some(e=>e.key==="Gengar missing"));
    s.item54=0;
    R.begin(s,26,1);
    s.run.depth=20;
    R.install(s.run,s);
    assert.equal(R.floor.goal,345);
    assert.equal(R.floor.target,undefined);
    assert.equal(RescueStory.floorEvent(s,s.run),undefined);
  }
  // Take the last stairs after recruitment. The empty room returns the
  // team to base without a second stairs action or a duplicate recruit.
  {
    const s=R.load({hero:"Squirtle",partner:"Pikachu",cleared:[0,17,23],
      story:["friends","Mewtwo","Cryptic Cave","Surf"]});
    R.begin(s,23,1);
    s.run.depth=98;
    const p={realms:{rescue:s},location:R.install(s.run,s)},messages=[];
    await RescueScreen.event(p,"goal",{say:async lines=>messages.push(lines),warp:async loc=>p.location=loc});
    assert.deepEqual(messages[0],RescueScenes.empty23);
    assert.equal(p.location.map,"RescueBase");
    assert(!s.run);
    assert.equal(F.members(s).filter(n=>n==="Mewtwo").length,1);
  }
  // Resolve the final hit on the board, including the recruitment decision.
  for(const zone of [19,26]){
    const {p,s,ctx,foe}=room(zone);
    const messages=[];
    const actions={say:async v=>messages.push(v),warp:async v=>p.location=v,
      choose:async q=>{assert.equal(q,"Jirachi: What is your wish?");return 0;},
      confirm:async()=>zone===19};
    foe.hp=1;
    A.store(ctx);
    s.run.aim=4;s.run.rng=43;
    assert(RescueActions.set(s,"Ice Beam"));
    const offer=F.offer;
    F.offer=(team,name,hit)=>offer(team,name,hit,0);
    try{await RescueScreen.event(p,"setMove",actions);}
    finally{F.offer=offer;}
    if(zone===19){
      assert(s.cleared.includes(19)&&F.members(s).includes("Kyogre"));
      assert(!messages.flat(Infinity).some(line=>String(line).includes("Kyogre retreats")));
      assert.equal(F.level(s,"Kyogre"),RescueScripted.levels.Kyogre??foe.level);
      assert(RescueProgress.stats("Kyogre",F.level(s,"Kyogre")).hp<600);
      continue;
    }
    assert.equal(s.run.wish,0);
    assert(!R.floor.soloBoss&&Object.keys(s.run.wishDrops).length);
    const copy=R.load(JSON.parse(JSON.stringify(s)));
    p.realms.rescue=copy;
    R.install(copy.run,copy);
    assert(!Object.values(R.floor.objects).includes("Jirachi"));
    const k=Number(Object.keys(copy.run.wishDrops)[0]);
    assert(RescueFloor.collect(copy,R.floor,k));
    const goal=R.floor.goal;
    p.location={map:R.woods,x:goal%56,y:Math.floor(goal/56)};
    const e=R.step(p,{...p.location,y:p.location.y+1});
    assert.equal(e.kind,"goal");
    await RescueScreen.event(p,e.kind,actions,e.level,e.offset);
    assert(copy.cleared.includes(26));
    assert.equal(messages.filter(v=>String(v).includes("Defeated Jirachi")).length,1);
  }
  console.log("All 13 postgame saves, Kyogre recruitment and Jirachi wish exit passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
