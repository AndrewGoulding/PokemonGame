"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const A=RescueAI,R=Rescue,C=RescueCombat,D=RescueAIData;
assert.equal(D.profiles.length,53);
assert.equal(D.movement.length,424);
assert.equal(A.tactics.length,11);
assert.equal(RescueCombatData.moves.slice(1).filter(m=>D.profiles.some(([t,a,r])=>m.target===t&&m.aiTarget===a&&m.range===r)).length,412);
assert(A.passes({name:"Squirtle"},"water"));
assert(!A.passes({name:"Bulbasaur"},"water"));
assert(A.passes({name:"Gastly"},"wall"));
const units=[0,1,2,3,-1].map(speed=>({fx:{speed}}));
const order=t=>A.schedule(units,t).map(({actor})=>units.indexOf(actor));
assert.deepEqual(order(0),[3,1,2,3,2,3,0,1,2,3]);
assert.deepEqual(order(1),[3,1,2,3,2,3,0,1,2,3,4]);
const arena=()=>A.layout({tiles:Array(81).fill(1),objects:{},levels:{},start:40},9,9,[Array.from({length:81},(_,i)=>i)]);
const entity=(x,y,side)=>({...C.unit("Rattata",8),x,y,side,pp:{},skills:[]});
const roll=()=>0.2;
{
  const f=arena(),hero=entity(4,4,0),mate=entity(4,5,0),foe=entity(4,7,1),other=entity(5,5,1);
  const list=[hero,mate,foe,other],beam=A.moves.get("Ice Beam");
  assert(!A.geometry(f,list,hero,foe,beam));
  assert(A.geometry(f,list,hero,foe,beam,true));
  f.tiles[58]=0;
  assert(!A.geometry(f,list,hero,foe,beam,true));
  f.tiles[41]=3;
  const cut=[...A.moves.values()].find(m=>m.target===128);
  assert(!A.geometry(f,list,hero,other,A.moves.get("attack")));
  assert(A.geometry(f,list,hero,other,cut));
  f.tiles[41]=0;
  assert(!A.geometry(f,list,hero,other,cut));
  assert.deepEqual(A.targets(f,list,hero,foe,{target:48}),[foe,other]);
  assert.deepEqual(A.targets(f,list,hero,foe,A.moves.get("Agility")),[hero,mate]);
  f.rooms.fill(0);f.dark=true;
  assert.deepEqual(A.targets(f,list,hero,foe,{target:48}),[other]);
  mate.tactic=9;
  assert.equal(A.decide(f,[hero,mate,foe],mate,roll).kind,"wait");
  foe.y=6;mate.pp.Tackle=1;
  assert.equal(A.decide(f,list,mate,roll).move,"Tackle");
  mate.disabled=["Tackle"];
  assert.equal(A.decide(f,list,mate,roll).move,null);
  mate.skills=[23];
  assert.equal(A.decide(f,list,mate,roll).kind,"wait");
  mate.tactic=10;
  assert.equal(A.decide(f,[hero,mate],mate,roll).kind,"step");
}
{
  const s=R.load();R.begin(s);s.run.seed=45;
  const entry=R.install(s.run);
  A.walk(s,R.floor,entry,entry,roll);
  const board=s.run.board,ally=board.allies[0];
  assert(board.foes.some(v=>v.id!==v.k));
  s.run.tactics={[ally.name]:9};
  s.run.disabled={[ally.name]:["Scratch"]};
  const next=R.load(JSON.parse(JSON.stringify(s)));
  const objects={...R.floor.objects};
  R.install(next.run);
  assert.deepEqual(next.run.board,board);
  assert.deepEqual(next.run.tactics,s.run.tactics);
  assert.deepEqual(next.run.disabled,s.run.disabled);
  assert.deepEqual(R.floor.objects,objects);
  const dest={...entry,x:ally.k%56,y:Math.floor(ally.k/56)};
  A.walk(next,R.floor,dest,entry,roll);
  assert.equal(next.run.board.allies[0].k,R.floor.start);
  const state=next.run.board.foes[0];
  const location={...entry,x:state.k%56,y:Math.floor(state.k/56)};
  const ev=R.step({location,realms:{rescue:next}},{x:location.x-1,y:location.y});
  assert.equal(ev.offset.state.id,state.id);
  R.install(next.run);
  assert.equal(Object.keys(R.floor.levels).length,board.foes.length-1);
}
{
  const s=R.load();R.begin(s);
  const f=arena(),here={map:R.woods,x:4,y:4};
  s.run.fx.speed=1;
  A.walk(s,f,here,here,roll);
  assert.equal(s.run.turns,0);
  assert.equal(s.run.hunger,1);
  A.walk(s,f,here,here,roll);
  assert.equal(s.run.turns,1);
  assert.equal(s.run.hunger,2);
  s.run.fx.speed=-1;
  A.walk(s,f,here,here,roll);
  assert.equal(s.run.turns,2);
  const foe=C.unit("Rattata",1,1),pp={};
  const ctx=A.scene(s,f,here,foe,pp,{dx:1,dy:0});
  const ally=ctx.list[1];
  ally.x=4;ally.y=5;ally.pp={};
  delete s.run.fx.speed;
  const result=C.round(s,foe,null,pp,null,roll,ctx);
  assert.equal(result.finisher,ally.name);
  assert.equal(foe.hp,0);
}
(async()=>{
  global.Image=class {};
  require("../ui/rescue");
  const s=R.load(),p={location:R.begin(s),realms:{rescue:s}};
  const act=async(...input)=>RescueScreen.event(p,"tactics",{
    choose:async()=>input.shift(),confirm:async()=>true
  });
  await act(0,9);
  assert.equal(s.run.tactics[s.partner],9);
  await act(0,11,0,-1);
  assert.deepEqual(s.run.disabled[s.partner],[RescueMoves.known(s,s.partner)[0]]);
  await act(0,0);
  assert.equal(s.run.tactics[s.partner],0);
  console.log("AI data, terrain, targeting, tactics menu, swaps, reload, speed and ally knockouts passed.");
})();

// A delayed teammate must initially walk away from the leader to round a bend.
{
  const f=arena(),hero=entity(5,4,0),mate=entity(3,4,0);
  f.tiles.fill(0);
  hero.trail=[32,31,30];
  for(const k of [41,39,...hero.trail])f.tiles[k]=2;
  assert.deepEqual(A.decide(f,[hero,mate],mate,roll),{kind:"step",to:{x:3,y:3}});
  f.tiles[30]=0;
  assert.equal(A.decide(f,[hero,mate],mate,roll).kind,"wait");
}

{
  const f=arena(),leader=entity(3,4,0),ally=entity(2,4,0),foe=entity(4,4,1);
  const list=[leader,ally,foe],pick=()=>A.decide(f,list,ally,()=>0);
  ally.skills=[8,23];ally.pp={"Quick Attack":3};
  assert.equal(pick().target,foe);
  assert.deepEqual(A.targets(f,list,ally,foe,A.moves.get("Quick Attack")),[foe]);
  ally.tactic=8;
  assert.notEqual(pick().kind,"attack");
  ally.tactic=9;
  ally.pp={Recover:3};ally.hp=1;
  assert.equal(A.decide(f,[leader,ally],ally,()=>0).move,"Recover");
  ally.hp=ally.max;
  assert.equal(pick().kind,"wait");
  ally.x=4;ally.y=5;ally.pp={Tackle:0};
  assert.equal(pick().move,"Struggle");
  foe.pp={"False Swipe":5};ally.hp=1;
  assert.equal(A.chooseEnemy(f,[ally,foe],foe,()=>0).move,null);
  foe.pp={Growl:5};ally.fx.atk=-10;
  assert.equal(A.chooseEnemy(f,[ally,foe],foe,()=>0).move,null);
  foe.pp={Tackle:0};
  assert.equal(A.chooseEnemy(f,[ally,foe],foe,()=>0).move,"Struggle");
}

// The leader's four recorded steps no longer reach the partner's corridor.
{
  const f=arena(),hero=entity(5,5,0),mate=entity(3,5,0);
  const path=[48,39,30,21,22,23,32,41,50];
  f.tiles.fill(0);
  for(const k of path)f.tiles[k]=2;
  hero.trail=[41,32,23,22];
  const pick=(...others)=>A.decide(f,[hero,mate,...others],mate,roll);
  assert.equal(pick().kind,"step");
  assert.equal(pick(entity(4,2,0)).kind,"wait");
  mate.skills=[14];hero.revealed=[22];
  assert.equal(pick().kind,"wait");
  hero.revealed=[];f.traps={22:10};
  assert.equal(pick().kind,"step");
  hero.fx.eyedrops=127;
  assert.equal(pick().kind,"wait");
  f.traps[22]=18; // Wonder Tiles remain passable.
  assert.equal(pick().kind,"step");
  delete hero.fx.eyedrops;
  mate.skills=[15];f.house={room:2};f.rooms[22]=2;
  assert.equal(pick().kind,"wait");
  hero.ambush=true;
  assert.equal(pick().kind,"step");
  mate.skills=[];mate.tactic=9;
  assert.equal(pick().kind,"wait");
  mate.tactic=0;mate.fx.rooted=true;
  assert.equal(pick().kind,"wait");
  delete mate.fx.rooted;
  for(const k of path.slice(1,-1)){
    const next=pick();
    assert.deepEqual(next,{kind:"step",to:{x:k%9,y:Math.floor(k/9)}});
    Object.assign(mate,next.to);
  }
  assert.equal(pick().kind,"wait");
}

// A diagonal across a wall is not a usable place to stop following.
{
  const f=arena(),hero=entity(5,5,0),mate=entity(4,4,0);
  f.tiles.fill(0);
  for(const k of [40,41,50])f.tiles[k]=2;
  const pick=()=>A.decide(f,[hero,mate],mate,roll);
  assert.deepEqual(pick(),{kind:"step",to:{x:5,y:4}});
  f.tiles[49]=3;
  assert.equal(pick().kind,"step");
  mate.name="Squirtle";
  assert.equal(pick().kind,"wait");
}

// A visible hit turns the leader without changing damage or spending a turn.
for(const damageTurn of [true,false])for(const training of [0,3,12]){
  const s=R.load({damageTurn,training});
  R.begin(s);s.run.aim=6;
  const f=arena(),foe=C.unit("Rattata",5),pp={};
  f.standalone=true;
  const ctx=A.scene(s,f,{map:R.woods,x:4,y:4},foe,pp,{dx:1,dy:0});
  const report=A.battle(s,foe,null,pp,null,roll,ctx);
  const shown=Math.max(1,10-training);
  assert.deepEqual(report.notes,["Bulbasaur took "+shown+" damage!"]);
  assert.equal(report.animations[0].label,"−"+shown);
  assert.equal(report.animations[0].before-s.run.hp,shown);
  assert.equal(report.animations[0].damageText,report.notes[0]);
  assert.equal(s.run.aim,damageTurn?2:6);
}
