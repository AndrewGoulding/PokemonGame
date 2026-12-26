"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,A=RescueAI;
for(const [zone,name,k,hp] of [
  [2,"Skarmory",737,65],[6,"Zapdos",345,300],[10,"Moltres",403,400],
  [12,"Articuno",458,450],[16,"Groudon",346,500],[18,"Rayquaza",683,600]
]){
  const s=R.load({hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:35,Pikachu:35}});
  R.begin(s,zone,1);
  s.run.depth=R.zones[zone].floors.length;
  delete s.run.explored;
  const p=R.install(s.run,s),f=R.floor;
  assert(f.soloBoss);
  assert.deepEqual(f.spawns,[k]);
  assert.equal(f.objects[k],name);
  assert.equal(RescueActions.step(s,{x:k%56,y:Math.floor(k/56)+1},4),undefined);
  const ctx=A.scene(s,f,p),boss=ctx.list.find(v=>v.side);
  assert.equal(boss.hp,hp);
  boss.hp-=23;
  boss.fx.status="Paralyzed";
  const move=Object.keys(boss.pp)[0];
  boss.pp[move]--;
  A.store(ctx);
  const copy=R.load(JSON.parse(JSON.stringify(s)));
  R.install(copy.run,copy);
  const resumed=A.scene(copy,R.floor,p).list.find(v=>v.side);
  assert.deepEqual([resumed.name,resumed.max,resumed.hp,resumed.fx.status,resumed.pp[move]],
                   [name,hp,hp-23,"Paralyzed",boss.pp[move]]);
  // Recovery and any boss health overrides stay on this floor.
  assert.equal(RescueCombat.unit(name,boss.level).max,RescueProgress.stats(name,boss.level).hp);
  console.log(name,hp,"HP, spawn, collision and save checks passed");
}

// A teammate landing the final hit on a walking turn must advance the story
// without waiting for a second interaction at a hidden goal.
global.Image=class {};
require("../ui/rescue");
(async()=>{
  const s=R.load({hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:20,Pikachu:20},moves:{Pikachu:["Thundershock"]}});
  R.begin(s,2,1);
  s.run.depth=9;
  const origin=R.install(s.run,s),ctx=A.scene(s,R.floor,origin);
  const foe=ctx.list.find(u=>u.side),ally=ctx.list.find(u=>u.name==="Pikachu");
  foe.hp=1;
  Object.assign(ally,{x:foe.x-1,y:foe.y});
  A.store(ctx);
  const p={realms:{rescue:s},location:{...origin,y:origin.y+1}};
  s.run.rng=43;
  s.run.tactics={Pikachu:2};
  const e=R.step(p,origin);
  assert.equal(e.kind,"ai");
  assert.equal(e.offset.defeated[0].attacker,"Pikachu");
  const lines=[];
  await RescueScreen.event(p,e.kind,{say:async v=>lines.push(v),warp:async v=>p.location=v,
    confirm:async()=>false,choose:async()=>0},e.level,e.offset);
  assert.equal(lines.filter(v=>String(v).includes("Defeated Skarmory")).length,1);
  assert(s.cleared.includes(2)&&!s.run);
  assert.equal(p.location.map,R.home(s).map);
  console.log("Partner victory on a walking turn advanced the story.");
})().catch(e=>{console.error(e);process.exitCode=1;});
