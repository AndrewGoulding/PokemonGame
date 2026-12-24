"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
require("./browser/lib").loadHeadless();
const p=Player.create("ASH"),s=p.realms.rescue,F=RescueFriends;
Object.assign(s,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2]});
p.realms.area="hub";
assert.equal(F.areas.length,57);
assert.equal(new Set(F.areas.map(a=>a.name)).size,57);
const hit={attacker:"Pikachu",dx:1,dy:-1};
Rescue.begin(s,1);
const offer=(roll,flags={})=>F.offer(s,"Rattata",{...hit,...flags},roll);
assert(!offer(0));
s.story.push("awake","friends");
assert(offer(94));assert(!offer(95));
for(const flags of [{dx:2},{dy:0,dx:0},{attacker:"Squirtle"},{status:true},{locked:true},{boss:true}])assert(!offer(0,flags));
assert(!F.offer(s,"Geodude",hit,0));
for(const [l,b] of [[1,0],[29,0],[30,50],[40,75],[50,100],[60,125],[70,150],[80,175],[90,240],[100,240]]){
  s.levels.Pikachu=l;
  assert(offer(94+b));assert(!offer(95+b));
}
s.hasBow=true;s.bowHolder="Squirtle";assert(!offer(335));
s.bowHolder="Pikachu";assert(offer(434));assert(!offer(435));
assert.equal(F.rate(s,"Kecleon"),1);
F.accept(s,"Rattata",7);
assert(!offer(0));assert(!s.recruits.includes("Rattata"));
assert.deepEqual(Rescue.load(s).run,s.run);
s.run.depth=Rescue.zones[1].floors.length;
Rescue.advance(s);
assert(s.recruits.includes("Rattata"));assert.equal(F.level(s,"Rattata"),7);
assert.deepEqual(F.residents(s,F.home("Magnemite")),["Magnemite"]);
assert.equal(F.areas.filter(a=>F.owned(s,a)).length,5);
assert(F.join(s,"Rattata"));
p.location=Rescue.visit(s,F.home("Rattata"));
const save=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(save.location,p.location);
assert.deepEqual(save.realms.rescue.team,["Rattata"]);
assert(WORLD_MAPS[p.location.map].signs.some(v=>v.name==="Rattata"));
const boss={...hit,boss:true,dx:8};
Rescue.begin(s,6);s.run.depth=3;
assert(!F.offer(s,"Zapdos",boss,0));
s.cleared.push(5,17);
assert(!F.offer(s,"Zapdos",boss,0)); // seven stars
F.standBy(s,"Rattata");
assert(F.offer(s,"Zapdos",boss,0));
F.accept(s,"Zapdos",20);assert(!F.join(s,"Rattata"));
delete s.run;
assert(!F.owned(s,F.home("Zapdos")));
assert(F.join(s,"Rattata"));assert(F.join(s,"Magnemite"));
Rescue.begin(s,1);assert.equal(F.party(s).length,3);F.accept(s,"Pidgey",1);assert(!F.offer(s,"Poochyena",hit,0));
assert(!F.farewell(s,"Magnemite"));assert(F.farewell(s,"Rattata"));
const meadow=F.areas[39];
assert.equal(meadow.capacity,11);
const species=F.species.filter(n=>F.home(n)===meadow);
s.recruits=species.slice(0,11);
assert(!F.eligible(s,species[11],hit));
assert.equal(F.species.length,413);
const full={...s,recruits:F.species};
for(const a of F.areas){
  const png=fs.readFileSync("assets/world/rescue/friends/"+a.id+".png");
  const m=WORLD_MAPS[a.map];
  assert.equal(m.width*8,png.readUInt32BE(16));assert.equal(m.height*8,png.readUInt32BE(20));
  const entry=Rescue.visit(full,a);
  assert.equal(m.signs.length,F.residents(full,a).length,a.name);
  for(let i=0;i<4;i++){
    Rescue.wander(a,entry,performance.now()+5000*i);
    assert.equal(new Set(m.signs.map(n=>n.y*m.width+n.x)).size,m.signs.length);
    for(const npc of m.signs){
      assert.equal(a.rows[npc.y][npc.x],".",a.name);
      assert(World.blockAt(a.map,npc.x,npc.y).collision);
      const id=Rescue.stats[npc.name]?.[2]??DEX[npc.name].id;
      assert(fs.existsSync("assets/world/sprites/follow/"+id+".png"),npc.name);
    }
    assert(!World.blockAt(a.map,entry.x,entry.y).collision);
    assert(!World.blockAt(a.map,...a.exit).collision);
  }
  assert.equal(Rescue.travel({map:a.map,x:a.exit[0],y:a.exit[1]}).map,Rescue.base);
}
console.log("All 57 maps, resident movement, recruitment thresholds, team limits and save recovery passed.");

// Exercise the actual collision-to-combat handoff, including a declined offer.
global.Image=class {};
require("../ui/rescue");
(async()=>{
  const player=Player.create("BLUE"),state=player.realms.rescue;
  Object.assign(state,{hero:"Bulbasaur",partner:"Charmander",story:["friends"],training:2});
  Rescue.begin(state,1);
  const original=Math.random;
  let prompts=0;
  try{
    Math.random=()=>0;
    for(const dx of [2,1,1]){
      const k=Rescue.floor.start;
      Rescue.floor.objects[k]="Rattata";
      Rescue.floor.levels[k]=3;
      const x=k%56,y=Math.floor(k/56);
      player.location={map:Rescue.woods,x,y,facing:"right"};
      const ev=Rescue.step(player,{x:x-dx,y});
      await RescueScreen.event(player,ev.kind,{say:async()=>{},choose:async()=>0,
        confirm:async()=>++prompts===2},ev.level,ev.offset);
    }
    assert.equal(prompts,2);
    assert.deepEqual(state.run.pending,["Rattata"]);
    assert(!state.recruits.includes("Rattata"));
    console.log("Combat range, decline and acceptance passed.");
  }finally{Math.random=original;}
})();
