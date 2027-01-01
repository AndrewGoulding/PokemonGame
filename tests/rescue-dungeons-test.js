"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
require("./browser/lib").loadHeadless();
const {zones,pools,species}=RescueData;
const entrances=Rescue.groups.flatMap(g=>g[1]);
assert.equal(entrances.length,66);
assert.equal(new Set(entrances).size,66);
for(const [name,hp,attack,sheet] of Object.values(species)){
  assert(fs.existsSync(path.join(__dirname,"../assets/world/sprites/follow/"+sheet+".png")),name);
  assert(hp>0&&attack>=0);
  assert(!["Magikarp","Lapras","Aipom","Minun","Porygon2","Decoy"].includes(name));
}
function roster(zone,depth){
  const table=pools[zones[zone].floors[depth-1][1]];
  return table.map(([id])=>species[id][0]);
}
assert.deepEqual(roster(0,1),["Pidgey","Sunkern","Wurmple"]);
assert(!roster(0,2).includes("Exeggcute"));
assert(roster(0,3).includes("Exeggcute"));
assert.deepEqual(roster(1,1),["Rattata","Nidoran♀","Poochyena"]);
assert(roster(1,3).includes("Voltorb"));
assert.deepEqual(roster(1,5),["Voltorb","Elekid","Plusle"]);
assert(roster(27,36).includes("Mew")&&!roster(27,99).includes("Mew"));
assert.equal(Rescue.generate(42,9,2).target,"Skarmory");
assert.equal(Rescue.generate(42,3,6).target,"Zapdos");
assert.equal(Rescue.generate(42,99,62).target,"Celebi");
assert.equal(Rescue.generate(42,99,23).target,"Mewtwo");
for(const pool of Object.values(pools)){
  const total=pool.reduce((a,r)=>a+r[2],0);
  let sum=0;
  for(const row of pool){
    assert(row[2]>0&&species[row[0]]);
    assert.equal(Rescue.pickEnemy(pool,(sum+row[2]/2)/total),row);
    sum+=row[2];
  }
}
// SECONDARY_STRUCTURE_ISLAND places a warp trap on the northwest
// square of a 2x2 island. Wild spawns there need not have a dry path.
function islandSpawn(f,k){
  if(f.layout!=="b24e"||!f.spawns.includes(k))return false;
  return [0,1,56,57].some(offset=>{
    const nw=k-offset;
    if(f.traps[nw]!==7)return false;
    for(let y=-1;y<=2;y++)for(let x=-1;x<=2;x++){
      const tile=f.tiles[nw+x+56*y];
      if(x>=0&&x<=1&&y>=0&&y<=1?tile!==1:![3,4,5].includes(tile))return false;
    }
    return true;
  });
}
const island=Rescue.generate(92,1,28);
assert.equal(island.objects[1364],"Pidgeot");
assert(islandSpawn(island,1364));
assert(!islandSpawn(island,island.goal));
const visited=new Set(),s=Rescue.load();
for(const id of entrances){
  Rescue.begin(s,id);
  let length=0;
  do{
    const {zone,depth}=s.run,f=Rescue.floor;
    const key=zone+"-"+depth;
    assert(!visited.has(key));
    visited.add(key);
    const [,table]=zones[zone].floors[depth-1];
    const seen=new Set([f.start]);
    for(const k of seen)for(const n of [k+1,k-1,k+56,k-56])if([1,2].includes(f.tiles[n]))seen.add(n);
    assert(seen.has(f.goal),key);
    for(const [k,kind] of Object.entries(f.objects)){
      assert(seen.has(+k)||islandSpawn(f,+k),key+" "+k+" "+kind);
      if(kind==="Money"||kind==="Berry")continue;
      if(f.guardSpawns?.includes(+k)){assert.deepEqual(f.guards[f.guardSpawns.indexOf(+k)],[kind,f.levels[k]]);continue;}
      assert(pools[table]?.some(([i,l])=>species[i][0]===kind&&f.levels[k]===l),key+" "+kind);
    }
    assert.deepEqual(Rescue.load(s).run,s.run);
    const rebuilt=Rescue.generate(s.run.seed,depth,zone,s.run);
    // Entry ambushes are live actors layered on the immutable seeded layout.
    if(s.run.ambush){
      assert(rebuilt.house.tiles.includes(rebuilt.start));
      RescueAI.install(Rescue.load(s).run,rebuilt);
    }
    assert.deepEqual(rebuilt,f,key);
    length++;
  }while(Rescue.advance(s));
  assert.equal(length,Rescue.floorCount(id));
  assert(s.cleared.includes(id));
}
assert.equal(visited.size,1491);
assert.equal(Rescue.load({run:{seed:12,depth:2,hp:6}}).run.zone,0);
assert(!Rescue.load({run:{zone:999,seed:12,depth:1,hp:6}}).run);
console.log("All 66 routes and 1491 floors passed reachability, spawn, level, replay and save checks.");

// Test a real player save at the last stairs, including a previously collected berry.
const p=Player.create("RED");
p.realms.area="hub";
const state=p.realms.rescue;
// This save jumps straight to a postgame boss without training on the way.
state.levels.Bulbasaur=80;
state.moves.Bulbasaur=["Tackle","Vine Whip"];
Rescue.begin(state,23,351);
state.run.depth=99;
p.location=Rescue.install(state.run);
// Scripted boss rooms have no loose berries. Place one to exercise save removal.
if(Rescue.floor.layout==="b24e")Rescue.floor.objects[Rescue.floor.start]="Berry";
const berry=Number(Object.keys(Rescue.floor.objects).find(k=>Rescue.floor.objects[k]==="Berry"));
p.location.x=berry%56;p.location.y=Math.floor(berry/56);
assert.equal(Rescue.step(p).kind,"Berry");
const loaded=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(loaded.realms.rescue.run,state.run);
assert.equal(Rescue.floor.target,"Mewtwo");
assert(!Rescue.floor.objects[berry]);
global.Image=class {};
require("../ui/rescue");
(async()=>{
  const prompts=[];
  const actions={
    say:async()=>{},confirm:async()=>false,warp:async loc=>{loaded.location=loc;},
    choose:async(q,x,y,options)=>{
      prompts.push(q);
      const rescue=loaded.realms.rescue;
      if(rescue.run.hp<10&&options.includes("Oran Berry"))return options.indexOf("Oran Berry");
      return 0;
    }
  };
  const rescue=loaded.realms.rescue;
  rescue.berries=15;
  rescue.training=2;
  rescue.levels[rescue.partner]=80; // Group encounters can now target the partner.
  const [,bossLevel]=Rescue.floor.guards[0];
  const bossExp=RescueProgress.reward("Mewtwo",bossLevel,"single_move");
  assert(bossExp>0);
  const start=Object.fromEntries(RescueFriends.party(rescue).map(n=>[n,RescueProgress.total(rescue,n)]));
  await require("./rescue-party-helper")(loaded,actions);
  assert(rescue.run.messages.includes("Mewtwo was defeated!"));
  await RescueScreen.event(loaded,"goal",actions);
  for(const n of RescueFriends.party(rescue))assert.equal(RescueProgress.total(rescue,n),start[n]+bossExp);
  assert.equal(prompts[0],"Bulbasaur's moves");
  assert.deepEqual(rescue.cleared,[23]);
  assert.equal(loaded.location.map,Rescue.town);
  for(const [zone,depth,foes] of [[27,15,["Regirock"]],[27,25,["Regice"]],[27,35,["Registeel"]],[3,13,["Gengar","Ekans","Medicham"]],[94,3,["Blastoise","Feraligatr","Swampert"]]]){
    prompts.length=0;
    // Seed 58 exercises held turns between Team Meanies contacts.
    Rescue.begin(rescue,zone,zone===3?58:351);
    rescue.run.depth=depth;
    loaded.location=Rescue.install(rescue.run);
    if(Rescue.floor.guardSpawns){
      assert.deepEqual(Rescue.floor.guardSpawns.map(k=>Rescue.floor.objects[k]),foes);
      await require("./rescue-party-helper")(loaded,actions);
    }
    const run=rescue.run;
    await RescueScreen.event(loaded,"goal",actions);
    assert(run.messages.some(line=>foes.some(n=>line===n+" was defeated!")),foes.join());
    if(zone===27)assert.equal(rescue.run.depth,depth+1);
    else assert(rescue.cleared.includes(zone));
  }
  console.log("Late-floor save, bosses, team battles and intermediate exits passed.");
})();
