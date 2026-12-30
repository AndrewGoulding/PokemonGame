"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/story-events");
global.Overworld={resume:async()=>{}};
const has=(f,name)=>RaidDens.leaders(f).some(t=>t.name===name);
const master="TRAINER_BLACK_BELT_KOICHI";
const flags={gameClear:true,[master]:true,dojoHitmon:"Hitmonlee"};
assert(!has(flags,"Koichi"));
flags.dojoRematch={TRAINER_BLACK_BELT_MIKE:true};
assert(!has(flags,"Koichi"));
flags.dojoRematch[master]=true;
assert(has(flags,"Koichi"));
assert(!has(flags,"Professor Oak"));
(async()=>{
  for(const [starter,last] of [["Bulbasaur","Charizard"],["Squirtle","Venusaur"],["Charmander","Blastoise"]]){
    const player=Player.create("RED"),f=player.flags;
    Object.assign(f,{starter,pokedex:true});
    const maps=()=>Player.itemCount(player,"old-sea-map");
    let outcome="lost",confirm=false,attempts=0,receipts=0;
    const events=[];
    const scene=StoryEvents.create({player,T:()=>["hello","rival","check"],rateDex:async()=>events.push("rating"),
      confirm:async()=>{events.push("offer");return confirm;},canBattle:()=>true,
      show(){},say:async()=>{},sayWithJingle:async(jingle,text)=>{
        assert.equal(jingle,"mus_obtain_key_item");
        assert.match(text,/Old Sea Map/);
        receipts++;
      },battle:async(kind,{foe})=>{
        attempts++;
        assert.equal(kind,"trainer");
        assert.equal(foe.name,"Professor Oak");
        assert.deepEqual(foe.team.map(m=>[m.species,m.level]),[
          ["Tauros",66],["Exeggutor",67],["Arcanine",68],[last,69],["Gyarados",70]]);
        return outcome;
      }});
    for(const [n,d] of Object.entries(DEX))if(d.id>=1&&d.id<=151&&d.id!==150)Player.markCaught(player,n);
    assert(!Player.dexRating(player).complete);
    assert(!await scene.challengeOak());
    assert.deepEqual(events,[]);
    Player.markCaught(player,"Mewtwo");
    assert(await scene.challengeOak());
    assert.deepEqual(events,["rating","offer"]);
    assert.equal(attempts,0);
    assert.equal(maps(),0);
    confirm=true;
    assert(await scene.challengeOak());
    assert(!has(f,"Professor Oak"));
    assert.equal(maps(),0);
    outcome="won";
    // Older saves may already have the map from Celio.
    if(starter==="Charmander"){
      Player.addItem(player,"old-sea-map");
      f.gotOldSeaMap=true;
    }
    assert(await scene.challengeOak());
    assert(has(f,"Professor Oak"));
    assert(!await scene.challengeOak());
    assert.equal(maps(),1);
    assert(f.gotOldSeaMap);
    assert.equal(receipts,starter==="Charmander"?0:1);
    if(starter==="Squirtle"){
      // Before the reward moved, an Oak victory could be saved without a map.
      Player.removeItem(player,"old-sea-map");
      delete f.gotOldSeaMap;
      assert(await scene.challengeOak());
      assert(!await scene.challengeOak());
      assert.equal(maps(),1);
      assert.equal(receipts,2);
    }
    assert.equal(attempts,2);
    assert.equal(Player.itemCount(Player.load(JSON.parse(Player.serialize(player))).player,"old-sea-map"),1);
    assert(has(Player.load(JSON.parse(Player.serialize(player))).player.flags,"Professor Oak"));
  }
  const names=["Koichi","Professor Oak"];
  const allies=RaidDens.allies({type:"Rock",map:"Route1"},{stars:5,level:75},names,()=>0);
  assert.deepEqual(allies.slice(0,2).map(a=>a.identity),names);
  assert(["Hitmonlee","Hitmonchan","Hitmontop"].includes(allies[0].record.species));
  assert(RaidDens.oakTeam().some(([n])=>n===allies[1].record.species));
  console.log("Both raid guests, three Yellow teams, incomplete Dex, decline, loss, win and reload passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
