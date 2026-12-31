"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,A=RescueAI;
for(const [zone,depth,theme] of [[0,1,14],[2,5,39],[2,6,40],[2,9,64],[3,1,41],[3,13,65],[4,1,2],[8,1,45],[17,1,35]]){
  assert.equal(R.generate(1,depth,zone).theme,theme);
}
for(const row of RescueVerified.floors.flat()){
  const id=row[RescueVerified.fields.indexOf("tileset")];
  assert(id>=64&&id<=75||RescueCells[id]?.length===2304);
  assert(require("node:fs").existsSync(__dirname+"/../assets/world/rescue/cells/"+id+".png"));
}
assert.equal(R.generate(1,8,18).theme,35);
assert.equal(R.generate(1,9,18).theme,71);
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
})().then(teamMeanies).then(mankeyGang).catch(e=>{console.error(e);process.exitCode=1;});

// Old Sinister Woods saves used the roster order as the three tile IDs.
async function teamMeanies(){
  const s=R.load({hero:"Charmander",partner:"Squirtle",levels:{Charmander:16,Squirtle:16},cleared:[0,1,2]});
  R.begin(s,3,1);
  s.run.depth=13;
  R.install(s.run,s);
  const f=R.floor;
  assert(f.teamBoss&&f.autoClear);
  assert.deepEqual([794,795,796].map(k=>[f.objects[k],f.levels[k]]),
    [["Medicham",12],["Gengar",15],["Ekans",15]]);
  assert(RescueStory.lock(s,4));
  // Crossing the old exit while enemies remain must spend a walking turn.
  const tile={map:R.woods,x:f.goal%56,y:Math.floor(f.goal/56)};
  const walk=R.step({realms:{rescue:s},location:tile},{...tile,y:tile.y-1});
  assert(!["goal","bossParty"].includes(walk?.kind));
  assert.equal(s.run.windActions,1);
  assert(!s.cleared.includes(3));
  delete s.run.meaniesOrder;
  s.run.taken=[794,795];
  s.run.board={allies:[],foes:[{id:796,k:794,hp:1,fx:{status:"Sleep",sleep:3}}]};
  let copy=s;
  for(let n=0;n<2;n++){
    copy=R.load(JSON.parse(JSON.stringify(copy)));
    R.install(copy.run,copy);
    assert.deepEqual(copy.run.taken,[795,796]);
    const [foe]=copy.run.board.foes;
    assert.deepEqual([foe.id,foe.k,foe.hp,foe.fx.sleep],[794,794,1,3]);
    assert.equal(R.floor.objects[foe.k],"Medicham");
  }
  const p={realms:{rescue:copy},location:{map:R.woods,x:794%56,y:Math.floor(794/56)-1,facing:"down"}};
  copy.run.fx.sure=1;copy.run.aim=0;
  await RescueScreen.event(p,"attack",{say:async()=>{},warp:async loc=>{p.location=loc;},confirm:async()=>false,choose:async()=>-1});
  assert(!copy.run&&copy.cleared.includes(3));
  assert.equal(RescueStory.lock(copy,4),"");
  assert.equal(p.location.map,R.base);
  console.log("Team Meanies positions, old save migration and final knockout unlock passed.");
}

async function mankeyGang(){
  const s=R.load({hero:"Charmander",partner:"Squirtle",levels:{Charmander:30,Squirtle:30},cleared:[0,1,2,3,4,5,7,8,9,11,13],story:["Punish bad Mankey"]});
  R.begin(s,42,1);
  s.run.depth=9;
  const arrival={realms:{rescue:s},location:R.install(s.run,s)};
  let spoke=false;
  await RescueScreen.event(arrival,"goal",{
    warp:async loc=>{arrival.location=loc;},
    say:async lines=>{
      assert(RescueScreen.showingGang);
      assert(lines[0].startsWith("Mankey:"));
      spoke=true;
    }
  });
  assert(spoke&&!RescueScreen.showingGang);
  const f=R.floor;
  assert(f.teamBoss&&f.autoClear);
  assert.deepEqual(f.guardSpawns,[401,403,458]);
  assert(!s.run.meaniesOrder);
  s.run.taken=[401,403];
  s.run.board={allies:[],foes:[{id:458,k:458,hp:1,fx:{status:"Sleep",sleep:3}}]};
  const copy=R.load(JSON.parse(JSON.stringify(s)));
  R.install(copy.run,copy);
  const p={realms:{rescue:copy},location:{map:R.woods,x:458%56,y:Math.floor(458/56)-1,facing:"down"}};
  copy.run.fx.sure=1;copy.run.aim=0;
  await RescueScreen.event(p,"attack",{say:async()=>{},warp:async loc=>{p.location=loc;},confirm:async()=>false,choose:async()=>0});
  assert(!copy.run&&copy.cleared.includes(42));
  assert.equal(p.location.map,R.base);
  R.begin(copy,42,1);
  copy.run.depth=10;
  R.install(copy.run,copy);
  assert(!R.floor.autoClear&&!R.floor.guards.length);
  console.log("Mankey final knockout, save reload and peaceful revisit passed.");
}
