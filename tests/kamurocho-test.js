"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();

const fs=require("node:fs"),path=require("node:path");
function pngSize(file){
  const png=fs.readFileSync(path.join(__dirname,"../assets",file));
  return [png.readUInt32BE(16),png.readUInt32BE(20)];
}
for(const id of ["youda","reina","sera","sagawa","nishitani","lee","kazama","makoto"])
  assert(KAMUROCHO.cast[id],"Missing cast member "+id);
assert(Object.keys(KAMUROCHO.cast).length >= 22);
for(const [id,{look,picture}] of Object.entries(KAMUROCHO.cast)){
  assert.equal(WORLD_SPRITES[look.sprite],look);
  assert.deepEqual(pngSize("world/sprites/"+look.sprite+".png"),[look.width*look.frames,look.height]);
  const fighter=Ultimax.yakuza(id,5,picture);
  assert.equal(pngSize("kamurocho/people/"+fighter.picture+".png")[1],84);
}

const p=Player.create("RED");
assert(!Realms.enter(p,"kamurocho"));
assert(Realms.enter(p,"hub"));
assert(Realms.enter(p,"kamurocho"));
assert(!Realms.enter(p,"duel"));
assert.equal(p.realms.arcade,undefined);
p.realms.arcade=KamurochoGames.restore({best:{champion:92},shelf:{Nova:2}});
assert.deepEqual(Player.load(JSON.parse(Player.serialize(p))).player.realms.arcade,p.realms.arcade);
const venues=Object.values(KAMUROCHO.venues);
assert.equal(venues.length,37);
for(const {id,inside,outside,activity} of venues){
  const room=WORLD_MAPS[inside.map];
  if(activity){
    assert(room.signs.some(s=>s.script==="Kamurocho_Play"));
    assert(room.people.some(s=>s.script==="Kamurocho_Play"));
  }
  const [dx,dy]=World.DIRS[outside.facing];
  const door=World.signAt(outside.map,outside.x-dx,outside.y-dy);
  assert.equal(door.destination,inside.map);
  assert.equal(door.text,KAMUROCHO.names[id]);
  assert.equal(door.script,"Kamurocho_Enter");
  assert.equal(World.signAt(inside.map,inside.x,inside.y+1).script,"Kamurocho_Exit");
  assert(!World.blockAt(outside.map,outside.x,outside.y).collision);
  assert(!WORLD_MAPS.Kamurocho.people.some(n=>n.x===outside.x&&n.y===outside.y));
  assert.deepEqual(pngSize("world/maps/"+inside.map+".png"),[240,160]);
  assert.deepEqual(pngSize("world/maps/"+inside.map+"-border.png"),[32,32]);
  for(const n of WORLD_MAPS[inside.map].people)pngSize("world/sprites/"+n.sprite+".png");
}
for(const loc of [KAMUROCHO.sewer,KAMUROCHO.street,...venues.map(v=>v.inside)]){
  p.location={...loc};
  const restored=Player.load(JSON.parse(Player.serialize(p))).player;
  assert.deepEqual(restored.location,loc);
  assert.equal(restored.realms.area,"kamurocho");
  const m=WORLD_MAPS[loc.map],index=({x,y})=>x+y*m.width;
  const occupied=new Set(m.people.map(index));
  const seen=new Set([index(loc)]);
  assert(!m.collision[index(loc)]);
  for(const i of seen){
    const pos={map:m.name,x:i%m.width,y:Math.floor(i/m.width)};
    for(const dir in World.DIRS){
      const step=World.step(pos,dir);
      if(step.ok && !occupied.has(index(step)))seen.add(index(step));
    }
  }
  for(const [i,c] of m.collision.entries())if(!c&&!occupied.has(i))assert(seen.has(i),m.name+" unreachable "+i);
  for(const s of [...m.people,...m.signs]){
    assert([1,-1,m.width,-m.width].some(d=>seen.has(index(s)+d)),s.text||s.script);
  }
}
for(const name of KAMUROCHO.names.slice(1))assert(WORLD_MAPS.Kamurocho.signs.some(s=>s.text===name),name);
assert(Realms.enter(p,"hub"));
console.log("All Kamurocho maps, saves, walkable tiles and 39 landmarks passed.");

const {streetAt,landmarks,landmarkAt}=KAMUROCHO;
// Follow the actual bends, since a flood fill can reach both sides by a detour.
function checkStreet(points) {
  for (const path of [points,points.slice().reverse()]) {
    let [x,y]=path[0];
    for (const [tx,ty] of path.slice(1)) {
      while (x!==tx || y!==ty) {
        const dir=x<tx?"right":x>tx?"left":y<ty?"down":"up";
        const step=World.step({map:"Kamurocho",x:x-72,y},dir);
        assert(step.ok && step.map==="Kamurocho", "Blocked at "+[x,y,dir]);
        x=step.x+72;y=step.y;
      }
    }
  }
}
checkStreet([[164,70],[164,94],[150,94]]);
checkStreet([[163,94],[163,102],[150,102]]);
checkStreet([[86,69],[86,76],[100,76]]);
checkStreet([[160,51],[160,69],[151,69]]);
assert.equal(streetAt(164-72,92),"Senryo Alley");
assert.equal(streetAt(164-72,93),"Senryo Avenue");
assert.equal(landmarks.length,40);
for(const place of landmarks){
  assert.equal(landmarkAt(place.x,place.y),place,place.name);
  if(!place.bounds)continue;
  const {left,top,right,bottom}=place.bounds;
  assert.equal(landmarkAt(Math.floor((left+right)/2),Math.floor((top+bottom)/2)),place,place.name);
}
for(const [x,y] of [...KAMUROCHO.trees,...KAMUROCHO.benches])assert.equal(landmarkAt(x-72,y)?.name,"West Park");
assert.equal(landmarkAt(28,100),undefined);
for(const [x,y,label] of [
  [120,53,"The Empty Lot"],[100,100,"Tenkaichi Street"],[100,89,"Tenkaichi Street"],[100,102,"Showa Street"],
  [116,91,"Nakamichi Street"],[137,88,"Pink Street"],[151,85,"Senryo Avenue"],
  [116,68,"Taihei Boulevard"],[114,37,"Shichifuku Street"],[159,51,"Champion District"],
  [134,21,"West Park"],[99,100,null]
])assert.equal(streetAt(x-72,y),label);
const city=WORLD_MAPS.Kamurocho;
for(const [i,blocked] of city.collision.entries()){
  if(!blocked)assert(streetAt(i%city.width,Math.floor(i/city.width)),"Unlabelled street at "+i);
}

const triggers=city.triggers.filter(t=>t.script==="Kamurocho_Collection");
assert.equal(triggers.length,30);
for(const t of triggers)assert.equal(streetAt(t.x,t.y),"The Empty Lot");
require("../ui/ultimax");
require("../ui/kamurocho-story");
p.realms.area="kamurocho";
assert(!KamurochoStory.companion(p,"Kamurocho"));
assert(!UltimaxScreen.roster(p).some(f=>f.key==="kiryu"));
p.realms.debtCollected=true;
p.location={...KAMUROCHO.street};
p.party=Array.from({length:6},()=>Party.create("Eevee",15));
for(const m of p.party)assert(UltimaxParty.toggle(p,m));
const restored=Player.load(JSON.parse(Player.serialize(p))).player;
assert(restored.realms.debtCollected);
assert.equal(UltimaxScreen.roster(restored).length,7);
assert(!KamurochoStory.companion(restored,"Kamurocho"));
restored.realms.metNishiki=true;
assert.equal(UltimaxScreen.roster(restored).length,8);
assert.equal(UltimaxScreen.roster(restored)[1].resource,"Heat");
assert.equal(KamurochoStory.companion(restored,"Serena").sprite,"kmr_kiryu");
assert(!KamurochoStory.companion(restored,"RealmHub"));
assert(!KamurochoStory.companion(restored,"PalletTown"));

// Older Pink Street saves pick up at Heroine. A stray flag cannot skip the fight.
const night={debtCollected:true,metNishiki:true,pinkStreetFight:true};
assert(!Realms.load({heroineKaraoke:true}).heroineKaraoke);
assert(!KamurochoStory.nightObjective({metNishiki:true,nishikiLeft:true}));
for(const id of [13,34]){
  const objective=KamurochoStory.nightObjective(Realms.load(night));
  const {x,y}=objective.point;
  assert(objective.contains(x,y));
  assert.equal(World.signAt("Kamurocho",x,y).destination,"KamurochoVenue"+id);
  night.heroineKaraoke=true;
}
night.nishikiLeft=true;
const phone=KamurochoStory.nightObjective(Realms.load(night));
assert.equal(phone.title,"Find A Payphone");
assert.equal(World.signAt("Kamurocho",phone.point.x,phone.point.y).script,"Kamurocho_Payphone");
assert(!World.blockAt("Kamurocho",phone.point.x,phone.point.y+1).collision);

// Replay movement from every possible first step, including saves inside the lot.
(async()=>{
  const alley=city.triggers.filter(t=>t.script==="Kamurocho_Nishiki");
  assert.equal(alley.length,3);
  assert(!KamurochoStory.searching({}));
  assert(!Realms.load({metNishiki:true}).metNishiki);
  const drinks=city.triggers.filter(t=>t.script==="Kamurocho_Drinks");
  assert.equal(drinks.length,3);
  assert(!KamurochoStory.headingForDrinks({debtCollected:true}));
  assert(!KamurochoStory.headingForDrinks({metNishiki:true,nishikiLeft:true}));
  for(const tile of [...triggers,...alley,...drinks]){
    const pink=drinks.includes(tile);
    const meeting=alley.includes(tile);
    const player={location:{map:city.name,x:tile.x,y:tile.y},realms:{yen:350}};
    if(pink){
      assert.equal(streetAt(tile.x,tile.y),"Pink Street");
      Object.assign(player.realms,{debtCollected:true,metNishiki:true});
      assert(KamurochoStory.headingForDrinks(player.realms));
    }
    if(meeting)player.realms.debtCollected=true;
    const actors={player:player.location};
    let hidden=false;
    global.Overworld={
      position:()=>player.location,
      addObject(id,pos,look){
        assert(!city.collision[pos.y*city.width+pos.x]);
        assert(fs.existsSync(path.join(__dirname,"../assets/world/sprites",look.sprite+".png")));
        actors[id]=pos;
      },
      removeObject:id=>delete actors[id],
      clearPatrol(){},showAreaName:()=>{},fadeToBlack(){},fadeFromBlack(){},follower:{refresh(){},hide:on=>{hidden=on;}},
      act(tracks){
        for(const {who,moves} of tracks)for(const move of moves){
          if(!move.startsWith("walk_"))continue;
          if(move.startsWith("walk_in_place"))continue;
          const [dx,dy]=World.DIRS[move.split("_").at(-1)],pos=actors[who];
          pos.x+=dx;pos.y+=dy;
          assert(!city.collision[pos.y*city.width+pos.x],who+" walked through a wall");
          for(const [other,target] of Object.entries(actors)){
            if(other!==who)assert(pos.x!==target.x||pos.y!==target.y,who+" overlaps "+other);
          }
        }
      }
    };
    const lines=[];
    const play=pink?KamurochoStory.pinkStreet:meeting?KamurochoStory.findNishiki:KamurochoStory.collect;
    let won=false;
    const run=()=>play(player,pages=>{
      assert(hidden);
      for(const page of [].concat(pages)){
        assert(!page.includes("{PLAYER}"));
        if(page.startsWith("Loan Shark:")){
          assert(actors.limo);
          assert.equal(actors.kiryu.x+1,actors.president.x);
          assert.equal(actors.kiryu.y,actors.president.y);
        }
        if(page.includes("724106"))assert(!actors.limo&&!actors.president);
        if(page.startsWith("Nishikiyama:")){
          assert(actors.nishiki&&!actors.kenji&&!actors.yocchan);
          assert.equal(!!player.realms.metNishiki,pink);
        }
        if(page.startsWith("Kenji-kun: Hey"))assert(!actors.kiryu&&!actors.nishiki);
        if(page.startsWith("Meek Student: Um"))assert(won&&actors.player.x===actors.student.x-1);
        lines.push(page);
      }
    },(foes,joining)=>{
      assert.deepEqual(joining,["kiryu","nishiki"]);
      assert(actors.kiryu&&actors.nishiki);
      assert(actors.yocchan.x<actors.player.x&&actors.player.x<actors.student.x);
      assert.deepEqual(foes.map(f=>f.name),["Yocchan","Kenji-kun"]);
      return won;
    });
    if(meeting){
      await run();
      assert(KamurochoStory.searching(player.realms));
      assert.deepEqual(Object.keys(actors),["player"]);
      assert(!KAMUROCHO.inAlley(player.location.x,player.location.y));
      Object.assign(player.location,{x:tile.x,y:tile.y});
      lines.length=0;
      won=true;
    }
    await run();
    assert(player.realms.debtCollected);
    assert.equal(player.realms.yen,350);
    assert(!hidden);
    if(pink){
      assert.match(lines.join(" "),/You been trying.*hag salad.*Trendy Youth.*Gah!.*with my fists.*Shoko-chan.*train.*Let’s hit that bar.*Kiryu: Yeah/);
      const restored=Realms.load(player.realms);
      assert(restored.pinkStreetFight);
      assert(!KamurochoStory.headingForDrinks(restored));
    }else if(meeting){
      assert(player.realms.metNishiki);
      assert(!KamurochoStory.searching(player.realms));
      assert.equal(streetAt(player.location.x,player.location.y),"Pink Street");
      assert.match(lines.join(" "),/Yocchan:.*Meek Student:.*Kenji-kun:.*AKIRA NISHIKIYAMA.*Kazama-san.*Pink Street/);
      assert(lines.includes("Kiryu and Nishiki joined your party!"));
      const save=Player.create("RED");
      Object.assign(save.realms,player.realms);
      assert(Player.load(JSON.parse(Player.serialize(save))).player.realms.metNishiki);
    }else{
      assert(KamurochoStory.searching(player.realms));
      assert.match(lines.join(" ").replaceAll("\n"," "),/Businessman:.*Redevelopment Plan Begins.*Yoshio:.*Loan Shark:.*Ten percent.*There’s no turning back/);
      assert.match(lines.at(-1),/Nishiki.*724106/);
    }
    assert.deepEqual(Object.keys(actors),["player"]);
    Object.assign(player.location,{x:tile.x,y:tile.y});
    const count=lines.length;
    await run();
    assert.equal(lines.length,count);
  }
  console.log("All 30 Empty Lot, 3 alley and 3 Pink Street starts, Nishiki meeting, save and replay guards passed.");
})().catch(error=>{console.error(error);process.exitCode=1;});

// Every Orchid Palace table offers a seat. Yen settles independently of Kanto Coins.
const palace=KAMUROCHO.venues.KamurochoVenue31;
assert.equal(palace.activity,"mahjong");
const tables=palace.layout.filter(t=>t[4]==="tiles");
assert.equal(tables.length,4);
for(const [x,y,w,h] of tables)assert(WORLD_MAPS[palace.inside.map].signs.some(s=>
  s.script==="Kamurocho_Play"&&s.x>=x&&s.x<x+w&&s.y>=y&&s.y<y+h));
const wallet={yen:2499},games=KamurochoGames;
assert(!games.pay(wallet,"mahjong"));assert.equal(wallet.yen,2499);
wallet.yen++;
assert(games.pay(wallet,"mahjong"));assert.equal(wallet.yen,0);
assert.equal(games.cashOutMahjong(wallet,null),0);
assert.equal(games.cashOutMahjong(wallet,-100),0);
assert.equal(games.cashOutMahjong(wallet,25000),2500);
assert.equal(games.cashOutMahjong(wallet,32200),3220);
assert.equal(wallet.yen,5720);
wallet.yen=Realms.MAX_YEN-1;
assert.equal(games.cashOutMahjong(wallet,25000),1);
assert.equal(wallet.yen,Realms.MAX_YEN);
console.log("Orchid Palace seats and yen settlement passed.");
