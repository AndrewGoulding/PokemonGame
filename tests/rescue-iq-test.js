"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const Q=RescueIQ,D=RescueIQData,F=RescueFriends,R=Rescue,M=RescueMoves,C=RescueCombat,A=RescueAI;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
const hero="Bulbasaur";
assert.equal(D.skills.length,24);
assert.equal(Q.ids.length,23);
assert.equal(D.types.length,17);
assert.deepEqual(Q.active(R.load(),hero),[2,3,22]);
for(const id of Q.ids){
  const s=R.load(),threshold=D.skills[id].points;
  s.iq={[hero]:threshold-1};
  assert(!M.toggle(s,hero,id));
  s.iq[hero]++;
  assert(Q.unlocked(s,hero,id));
  assert.equal(Q.has(s,hero,id),D.skills[id].on);
  assert(M.toggle(s,hero,id));
  assert.equal(Q.has(reload(s),hero,id),!D.skills[id].on);
}
{
  const s=R.load({skills:{Bulbasaur:[13,13,22,999,-1]},iq:{Bulbasaur:1}});
  assert.deepEqual(Q.active(s,hero),[22]);
  M.toggle(s,hero,22);
  assert.deepEqual(Q.active(reload(s),hero),[]);
  s.reviverSeeds=1;R.begin(s);
  assert.equal(R.takeDamage(s,hero,s.run.hp),"failed");
  assert.equal(s.reviverSeeds,1);
}
assert.deepEqual(["Electric","Water","Normal","Grass","Ground"].map(t=>Q.affinity("Electric",t)),[7,4,3,2,1]);
assert.equal(Q.affinity("Ghost","Steel"),2);
for(const t of D.types)assert.equal(Q.affinity(t,t),7);
{
  const s=R.load();R.begin(s);
  s.item89=2;s.iq={[hero]:32};s.run.belly=2;
  assert.deepEqual(Q.feed(s,hero,89),{gain:9,after:41,learned:[7],boosted:[]});
  assert.equal(s.run.belly,82);
  s.iq[hero]=998;
  assert.equal(Q.feed(s,hero,89).gain,1);
  assert.equal(M.stars(Q.points(s,hero)),12);
  assert(!Q.feed(s,hero,89));
  assert.equal(s.item89,0);
}
{
  let s=R.load();R.begin(s,1);
  const first=F.accept(s,"Rattata",7),second=F.accept(s,"Rattata",9);
  s.item86=1;
  assert(Q.feed(s,second,86));M.toggle(s,second,22);
  s=reload(s);
  assert.equal(Q.points(s,first),1);assert.equal(Q.points(s,second),8);
  assert(!Q.has(s,second,22));assert(Q.has(s,first,22));
  F.dismiss(s,first);F.settle(s);R.endRun(s);
  assert.equal(Q.points(reload(s),second),8);
  assert(!Q.has(reload(s),second,22));
}
{
  let s=R.load();s.iq={[hero]:500};
  M.toggle(s,hero,17);
  R.begin(s,62);assert.equal(Q.points(s,hero),1);
  s.item89=1;Q.feed(s,hero,89);
  s=reload(s);assert.equal(Q.points(s,hero),10);
  R.endRun(s);assert.equal(Q.points(s,hero),500);assert(Q.has(s,hero,17));
}
{
  const s=R.load();s.iq={[hero]:999};
  for(const id of [4,13,17])M.toggle(s,hero,id);
  const pos=R.begin(s),a=C.unit(hero,5,undefined,{},0,s),b=C.unit("Rattata",5);
  assert(!C.inflict(a,"Sleep",b));
  M.toggle(s,hero,18);a.skills=Q.active(s,hero);assert(!a.skills.includes(17));
  assert(C.inflict(a,"Confused",b));assert.equal(a.fx.sleep,2);
  C.cure(a.fx);assert(C.hit(a,b,null,{},()=>0.999).hits);
  assert(A.passes(a,"water")&&A.passes(a,"wall"));
  const k=R.floor.tiles.findIndex((v,i)=>!v&&i>56&&i<56*31&&i%56>0&&i%56<55);
  assert.equal(WORLD_MAPS[pos.map].collision[k],0);
  R.dig(s,k);const restored=reload(s);R.install(restored.run,restored);
  assert.equal(R.floor.tiles[k],2);assert.equal(WORLD_MAPS[pos.map].collision[0],1);
}
{
  const f=A.layout({tiles:Array(49).fill(1),objects:{},levels:{},start:24},7,7,[Array.from({length:49},(_,i)=>i)]);
  const actor=(name,x,y,side)=>({...C.unit(name,5),x,y,side,skills:[],pp:{}});
  const leader=actor(hero,3,4,0),member=actor("Charmander",3,3,0);
  const a=actor("Squirtle",3,2,1),b=actor(hero,4,3,1);
  const list=[leader,member,a,b],choose=()=>A.decide(f,list,member,()=>0);
  member.facing=4; // Regular attacks scan from the current facing direction.
  assert.equal(choose().target,a);
  member.skills=[11];member.pp={Scratch:5,Ember:5};
  const fire=choose();
  assert.equal(fire.target,b);assert.equal(fire.move,"Ember");
  member.pp={};
  member.skills=[10];b.hp=1;assert.equal(choose().target,b);
  member.skills=[6];member.pp={Scratch:1,Growl:5};member.links=[["Scratch","Growl"]];
  assert.equal(choose().move,null);
  member.pp.Scratch=2;assert.equal(choose().move,"Scratch");
  member.skills=[7];member.fx.status="Confused";
  const result=A.decide(f,[leader,member],member,()=>0.99);
  assert.notEqual(result.target,leader);
}
{
  const s=R.load({iq:{Bulbasaur:999}});R.begin(s);
  const r=s.run;
  assert(Q.toggle(s,hero,16));
  r.hunger=0;C.hunger(s);assert.equal(r.hunger,0.75);
  s.held={[hero]:31};C.hunger(s);assert.equal(r.hunger,1.25);
  assert(Q.toggle(s,hero,19));
  const u=Object.assign(C.unit(hero,5,undefined,{},0,s),{x:10,y:10,side:0});
  const ctx={s,f:{traps:{570:10}},hero:u,report:{notes:[]}};
  RescueFloor.actorStep(ctx,u,()=>0.99);
  assert(r.revealed.includes(570));assert(!C.afflicted(u.fx,"Sleep"));
  RescueFloor.actorStep(ctx,u,()=>0.99);
  assert(C.afflicted(u.fx,"Sleep"));
}
{
  const u={name:hero,skills:[12]};
  for(const tile of ["water","magma","chasm"])assert(A.passes(u,tile));
  assert(!A.passes(u,"wall"));
  u.skills.push(20);assert(!A.passes(u,"magma"));
  const f=A.layout({tiles:Array(81).fill(1),objects:{},levels:{},start:40},9,9,[]);
  const actor=(x,side)=>({...C.unit("Rattata",5),x,y:4,side,skills:[],pp:{}});
  const leader=actor(2,0),member=actor(5,0),enemy=actor(6,1);
  const choose=()=>A.decide(f,[leader,member,enemy],member,()=>0);
  member.skills=[21];
  assert.equal(choose().to.x,4);
  member.tactic=9;
  assert.equal(choose().target,enemy);
}
(async()=>{
  const state=R.load();state.iq={[hero]:990};
  const player={realms:{rescue:state},location:R.begin(state)};
  const select=["Bulbasaur","Super Mobile"];
  await RescueScreen.event(player,"tactics",{say:async()=>{},confirm:async()=>true,choose:async(q,x,y,rows)=>{
    const name=select.shift(),i=rows.findIndex(row=>row.includes(name));assert(i>=0,name);return i;
  }});
  assert(Q.has(state,hero,13));
  assert.equal(WORLD_MAPS[R.woods].collision[57],0);
  const s=R.load();s.story.push("friends");s.item90=1;
  RescueMissions.init(s).seed=1;
  const n="Magnemite",area=F.home(n),p={realms:{rescue:s},location:R.visit(s,area)};
  const before=RescueProgress.stats(n,F.level(s,n),s);
  const inputs=["Give Gummi","Yellow Gummi"];
  await RescueScreen.event(p,"resident:"+n,{say:async()=>{},choose:async(q,x,y,list)=>{
    const wanted=inputs.shift(),i=list.findIndex(v=>v.startsWith(wanted));assert(i>=0,wanted);return i;
  }});
  assert.equal(s.item90,0);
  const saved=reload(s),after=C.unit(n,F.level(saved,n),undefined,{},0,saved);
  const gains=["atk","def","spAtk","spDef"].map(k=>after[k]-before[k]);
  assert.deepEqual(gains.sort(),[0,0,0,1]);
  assert.equal(after.max,before.hp);
  console.log("IQ thresholds, toggles, affinities, resident feeding, retention, skills and terrain passed.");
})();

// Sample every possible jackpot roll, using the saved town stream.
{
  const seeds=new Map();
  for(let seed=0;seed<1000&&seeds.size<16;seed++){
    const roll=RescueMissions.townRoll({missions:{seed}},16);
    seeds.set(roll,seed);
  }
  assert.equal(seeds.size,16);
  for(const [roll,seed] of seeds){
    const s=R.load();RescueMissions.init(s).seed=seed;
    s.iq={[hero]:999};
    const copy=reload(s);
    const result=Q.nourish(s,hero,89,true);
    assert.equal(result.boosted.length,roll===10?4:1);
    assert.deepEqual(Q.nourish(copy,hero,89,true),result);
    for(const k of result.boosted)assert.equal(reload(s).gummiStats[hero][k],1);
    assert.equal(Q.nourish(s,hero,86,true).boosted.length,1);
  }
}
