"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
function reach(start,width,tiles){
  const queue=[start],seen=new Set(queue);
  for(const k of queue)for(const n of [k-1,k+1,k-width,k+width]){
    if(!seen.has(n)&&(tiles[n]===1||tiles[n]===2)){seen.add(n);queue.push(n);}
  }
  return seen;
}
const styles=RescueQuiz.names.map(hero=>Rescue.baseStyle({hero}));
assert.deepEqual(styles,[1,2,3,4,4,3,5,5,4,1,2,3,1,2,3,4]);
assert.equal(Rescue.home(Rescue.load()).map,Rescue.town);
assert.equal(Rescue.home(Rescue.load({cleared:[0]})).map,Rescue.base);
assert.equal(Rescue.travel({map:Rescue.base,x:17,y:13}).map,Rescue.room);
assert(!World.blockAt(Rescue.base,19,20).collision);
assert(!World.signAt(Rescue.base,19,20));
const square=WORLD_MAPS.MysteryDungeon;
const town=reach(Rescue.spawn.y*square.width+Rescue.spawn.x,square.width,square.collision.map(t=>1-t));
for(const sign of square.signs){
  const k=sign.y*square.width+sign.x;
  assert(square.collision[k]&&[1,-1,square.width,-square.width].some(d=>town.has(k+d)),sign.script);
}
assert.equal(town.size,square.collision.filter(t=>!t).length);
for(let x=7;x<=52;x++)assert(town.has(20*square.width+x),"bridge and east road");
for(let y=15;y<=33;y++)assert(town.has(y*square.width+32),"woods to hub");
for(const [x,y] of [[9,22],[9,18],[26,23],[30,26],[20,26]])assert(World.blockAt(Rescue.town,x,y).collision);
for(const map of Rescue.places){
  const m=WORLD_MAPS[map],walkable=m.collision.map(t=>1-t);
  const area=RescueFriends.maps[map];
  const seen=reach(area?area.entry[1]*m.width+area.entry[0]:walkable.indexOf(1),m.width,walkable);
  if(area){
    assert(seen.has(area.exit[1]*m.width+area.exit[0]),map);
    assert.deepEqual(m.collision,Array.from(area.rows.join(""),v=>+(v==="#")));
  }else assert.equal(seen.size,walkable.filter(Boolean).length,map);
  for(const sign of m.signs){
    const k=sign.y*m.width+sign.x;
    assert(!walkable[k]&&[1,-1,m.width,-m.width].some(d=>seen.has(k+d)),sign.script);
  }
  for(const k of seen){
    const to=Rescue.travel({map,x:k%m.width,y:Math.floor(k/m.width)});
    if(!to)continue;
    assert(!World.blockAt(to.map,to.x,to.y).collision,map);
    assert(!Rescue.travel(to),"Exit leads straight into another exit");
  }
}
const visitor=Player.create("ASH");
visitor.realms.area="hub";
visitor.location={map:Rescue.town,x:9,y:20,facing:"right"};
assert.deepEqual(Player.load(JSON.parse(Player.serialize(visitor))).player.location,visitor.location);
const layouts=new Set();
// B24E forces bit zero on, so exercise 300 distinct odd preseeds.
assert.deepEqual(Rescue.generate(0,1),Rescue.generate(1,1));
for(let seed=1;seed<600;seed+=2)for(let depth=1;depth<=3;depth++){
  const f=Rescue.generate(seed,depth);
  const reachable=reach(f.start,56,f.tiles);
  assert(reachable.has(f.goal));
  assert.equal(reachable.size,f.tiles.filter(t=>t===1||t===2).length);
  // SpawnNonEnemies excludes objects, but permits starting on the stairs.
  if(f.layout!=="b24e")assert.notEqual(f.start,f.goal);
  else assert.equal(f.tiles[f.start],1);
  for(const k of Object.keys(f.objects)){
    assert(reachable.has(+k)&&+k!==f.start&&+k!==f.goal);
  }
  layouts.add(f.tiles.join(""));
}
assert.equal(layouts.size,900);
const p=Player.create("RED");
p.realms.area="hub";
p.location=Rescue.begin(p.realms.rescue);
// Preserve a pre-mapparam tutorial pickup across a player save.
delete p.realms.rescue.run.mapparam;
p.location=Rescue.install(p.realms.rescue.run);
const f=Rescue.floor;
const k=+Object.keys(f.objects).find(k=>f.objects[k]==="Berry");
p.location.x=k%56;p.location.y=Math.floor(k/56);
assert.equal(Rescue.step(p).kind,"Berry");
const saved=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(saved.location,p.location);
assert.deepEqual(Rescue.floor,f);
assert.equal(saved.realms.rescue.berries,1);
assert.equal(Rescue.step(saved),undefined);
console.log("All storefronts reachable, 900 unique connected floors and save recovery passed.");
const s=saved.realms.rescue;
const C=RescueCombat,M=RescueMoves,leader=RescueFriends.leader(s);
const foe=C.unit("Exeggcute",1,60),exp=RescueProgress.encounter(s,foe.name,1);
const hp=s.run.hp,pp=M.pp(s,leader,"Tackle");
C.round(s,foe,M.use(s,leader,"Tackle"),{Tackle:2},exp,()=>0.5);
assert.equal(M.pp(s,leader,"Tackle"),pp-1);
assert(foe.hp<60&&s.run.hp<hp);
s.link=1;
const before=s.run.hp;
foe.hp=1;
C.round(s,foe,M.use(s,leader,"Tackle"),{Tackle:1},exp,()=>0.5);
assert.equal(foe.hp,0);
assert.equal(s.run.hp,before);
assert.equal(s.link,0);
console.log("Move PP, enemy damage and linked attacks passed.");
