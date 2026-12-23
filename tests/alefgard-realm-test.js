"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const P=UltimaxParty,A=Alefgard;
assert.deepEqual(ALEFGARD_MAP,require("../assets/alefgard/map.json"));
const p=Player.create("RED");
assert(!Realms.enter(p,"alefgard"));
assert(Realms.enter(p,"hub"));
const path=World.walkable(TIME_MACHINE.hub,()=>false,30);
assert(path.has("2,9"));
assert.equal(World.signAt("RealmHub",1,9).script,"RealmHub_Alefgard");
assert(Realms.enter(p,"alefgard"));
p.location={...A.spawn};
assert.equal(A.near(p.location,0).name,"Tantegel");
const reload=user=>Player.load(JSON.parse(Player.serialize(user))).player;
P.commitJoin(p,P.prepareJoin(p,["dq1hero"],new Set()));
assert.deepEqual(P.roster(p).map(f=>f.key),["player","dq1hero"]);
for(const l of A.sites){
  const loc=A.destination(l.name);
  const next=reload({...p,location:loc});
  assert.deepEqual(next.location,loc);
  assert.equal(next.realms.area,"alefgard");
  assert.equal(World.signAt("Alefgard",l.x,l.y).name,l.name);
  const other=A.crossing(l.name);
  if(other)assert.equal(A.crossing(other),l.name);
}
assert.equal(A.crossing("Quagmire Cave"),"Quagmire Cave · South");
assert.equal(A.crossing("Faerie Village"),"Weeping Isle");
assert.equal(A.crossing("Roadside Inn"),"Western Isle");
for(let i=0;i<15;i++)assert(!A.step(p,()=>0));
p.location={map:"Alefgard",x:51,y:53,facing:"down"};
for(let i=0;i<9;i++)assert(!A.step(p,()=>0));
assert.equal(A.step(p,()=>0).type,"alefgard-fight");
const team=P.roster(p);
const {regions,challenges}=ALEFGARD_ENCOUNTERS;
const seen=new Set();
for(const [name,{ids,starts}] of Object.entries(regions)){
  const loc=Array.isArray(starts[0])?{x:starts[0][0],y:starts[0][1]}:A.destination(starts[0]);
  assert.equal(A.regionAt(loc),name);
  ids.forEach((id,i)=>{
    seen.add(id);
    assert.equal(A.opponents(team,loc,false,()=>i/ids.length+0.001)[0].name,A.monsters[id][0]);
  });
}
for(const [name,ids] of Object.entries(challenges)){
  const loc=A.destination(name);
  ids.forEach((id,i)=>{
    seen.add(id);
    assert.equal(A.opponents(team,loc,false,()=>(i+0.5)/ids.length,name)[0].name,A.monsters[id][0]);
  });
}
assert.equal(A.challenge("Quagmire Cave · South"),A.challenge("Quagmire Cave"));
assert.deepEqual(seen,new Set(Array.from({length:104},(_,i)=>i+1).filter(i=>i!==34&&i!==82)));
assert.equal(A.regionAt(A.spawn),"Tantegel");
assert.equal(A.regionAt(A.destination("Dragonlord's Castle")),"Dragonlord's Castle");
const drill=Ultimax.create(team,[A.fighter(1,1)],{seed:13});
drill.allies[0].hp=1;
Ultimax.turn(drill,[{act:"defend"},{act:"ability",ability:"Heal",target:0}]);
assert(drill.allies[0].hp>1);
assert.equal(drill.allies[1].mp,drill.allies[1].maxMp-3);
const art=key=>require("node:fs").existsSync(require("node:path").join(__dirname,"../assets",key+".png"));
assert(art("world/sprites/dq1hero")&&art("alefgard/hero"));
assert.deepEqual(Object.keys(ALEFGARD_ENCOUNTERS.scripted).map(Number),
  [34,82,105,106,107,108,109,110,111,112,113,114,115,116]);
assert.notEqual(A.fighter(115,1).picture,A.fighter(116,1).picture);
for(const [key,[name,,sprite]] of Object.entries(ALEFGARD_ENCOUNTERS.scripted)){
  assert(!A.monsters[key]);
  assert(art("alefgard/monsters/"+sprite));
  assert.equal(A.fighter(key,1).name,name);
  assert.equal(A.fighter(key,1).picture,"dq-"+sprite);
}
for(const key of Object.keys(A.monsters)){
  const sprite=A.monsters[key][2];
  assert(sprite,"Missing sprite for "+A.monsters[key][0]);
  assert(art("alefgard/monsters/"+sprite));
  assert.equal(A.fighter(key,1).picture,"dq-"+sprite);
  const b=Ultimax.create(team,[A.fighter(key,1)],{seed:23});
  for(let i=0;i<20&&!b.over;i++)Ultimax.turn(b,[{act:"attack"},{act:"attack"}]);
  assert.equal(b.over,"won");
  if(+key>8)continue; // Preserve the eight-fight progression fixture.
  P.finish(p,team,b);
  P.award(p,P.roster(p),b.foes);
}
const saved=reload(p);
assert.equal(saved.realms.ultimaxExp.dq1hero,200);
assert.equal(P.roster(saved)[1].lv,3);
const hero=P.roster(saved)[1];
hero.hp=0;hero.mp=0;
P.saveVitals(saved.realms,[hero]);
A.rest(saved);
const healed=P.roster(saved)[1];
assert.equal(healed.hp,healed.maxHp);
assert.equal(healed.mp,healed.maxMp);
assert(Realms.enter(saved,"hub"));
saved.location={...TIME_MACHINE.hub};
assert(P.toggleCompanion(saved,"dq1hero"));
assert.deepEqual(P.companions(reload(saved).realms,true),["dq1hero"]);
assert.deepEqual(P.companions(reload(saved).realms),[]);
const full=Player.create("BLUE");
assert(Realms.enter(full,"hub"));
const mons=Array.from({length:7},()=>Party.create("Pidgey",5));
full.party=mons.slice(0,6);full.boxes[0][0]=mons[6];
full.realms.ultimaxPokemon=mons.map(m=>m.personality);
const plan=P.planJoin(full,["dq1hero"]);
assert.equal(plan.needed,1);
const join=P.prepareJoin(full,plan.incoming,new Set([plan.candidates[0].key]));
assert.equal(P.selected(full).length,7);
P.commitJoin(full,join);
assert.equal(P.selected(full).length,6);
assert.equal(P.roster(full).length,8);
console.log("Alefgard travel, encounters, cross-realm recruitment, skills and save reload passed.");
