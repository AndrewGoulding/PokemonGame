"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
require("./browser/lib").loadHeadless();
const {rooms,entrances,width}=AlefgardInteriors,S=AlefgardStory;
const p=Player.create("RED");
Realms.enter(p,"hub");Realms.enter(p,"alefgard");
const reload=()=>Player.load(JSON.parse(Player.serialize(p))).player;
assert.equal(Object.keys(rooms).length,57);
const queue=Alefgard.sites.map(l=>entrances[l.name]),seen=new Set(),markers=new Set();
for(const loc of queue){
  const room=rooms[loc.map];
  assert(room);
  assert.equal(room.collision[loc.y*width+loc.x],0);
  assert(!World.signAt(loc.map,loc.x,loc.y));
  if(seen.has(loc.map))continue;
  seen.add(loc.map);
  p.location=loc;
  assert.deepEqual(reload().location,loc);
  for(const suffix of ["","-border"])assert(fs.existsSync("assets/alefgard/rooms/"+loc.map+suffix+".png"));
  if(room.hostile)assert(Alefgard.challenge(room.site)?.length,room.site);
  const open=new Set([loc.y*width+loc.x]);
  for(const i of open){
    const s=World.signAt(loc.map,i%width,Math.floor(i/width));
    if(s?.to)continue;
    for(const n of [i-1,i+1,i-width,i+width])if(room.collision[n]===0)open.add(n);
  }
  for(const s of room.signs){
    assert(open.has(s.y*width+s.x),loc.map+" "+s.kind);
    if(s.id)markers.add(s.id);
    if(!s.to)continue;
    p.location={map:loc.map,x:s.x,y:s.y};
    assert.equal(S.step(p).sign,s);
    const dest=World.signAt(s.to.map,s.to.x,s.to.y);
    if(s.to.map==="Alefgard")assert.equal(entrances[dest.name].map,loc.map);
    else{
      assert(rooms[s.to.map].signs.some(a=>a.to?.map===loc.map));
      queue.push(s.to);
    }
  }
}
assert.equal(seen.size,Object.keys(rooms).length);
p.location=entrances["Faerie Village"];
assert.equal(S.pending(p,S.arrival(p)),"knights");
for(const id of Object.keys(S.events)){
  assert(markers.has(["knights","zombies"].includes(id)?"village":id));
  const hero=Alefgard.fighter(1,10);
  Object.assign(hero,{key:"player",hp:9999,maxHp:9999,str:5000,spd:100});
  const {battle,foes}=S.battle([hero],id,42);
  if(id==="lord")assert.equal(battle.foes.length,1);
  assert(!S.complete(p,id,"ran")&&!S.complete(p,id,"lost"));
  for(let i=0;!battle.over&&i<30;i++)Ultimax.turn(battle,[{act:"attack",target:battle.foes.findIndex(f=>f.hp>0)}]);
  assert.equal(battle.over,"won",id);
  assert.equal(battle.foes.length+battle.bench.length,foes.length);
  assert([...battle.foes,...battle.bench].every(f=>f.hp===0),id);
  assert(S.complete(p,id,battle.over));
  assert(!S.complete(p,id,"won"));
  assert(S.cleared(reload(),id));
  if(id==="knights")assert(!S.arrival(p));
  if(id==="swarm")assert.equal(S.pending(p,S.arrival(p)),"zombies");
}
assert(!S.arrival(p));
const tank=Object.assign(Alefgard.fighter(1,5),{hp:9999,maxHp:9999});
const kol=S.battle([tank],"spiketail",10).battle;
for(let round=1;round<=11;round++){
  if(round===10)kol.foes[1].hp=kol.foes[2].hp=0;
  Ultimax.turn(kol,[{act:"defend"}]);
  assert.equal(kol.foes.filter(f=>f.hp).length,round<4||round===10?1:3);
}
console.log("Alefgard entrances, floors, Ultimax fights, rematches and saves passed.");
