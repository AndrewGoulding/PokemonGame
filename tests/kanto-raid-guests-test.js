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
    let outcome="lost",confirm=false,attempts=0;
    const scene=StoryEvents.create({player,confirm:async()=>confirm,canBattle:()=>true,
      show(){},say:async()=>{},battle:async(kind,{foe})=>{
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
    Player.markCaught(player,"Mewtwo");
    assert(!await scene.challengeOak());
    assert.equal(attempts,0);
    confirm=true;
    assert(await scene.challengeOak());
    assert(!has(f,"Professor Oak"));
    outcome="won";
    assert(await scene.challengeOak());
    assert(has(f,"Professor Oak"));
    assert(!await scene.challengeOak());
    assert.equal(attempts,2);
    assert(has(Player.load(JSON.parse(Player.serialize(player))).player.flags,"Professor Oak"));
  }
  const names=["Koichi","Professor Oak"];
  const allies=RaidDens.allies({type:"Rock",map:"Route1"},{stars:5,level:75},names,()=>0);
  assert.deepEqual(allies.slice(0,2).map(a=>a.identity),names);
  assert(["Hitmonlee","Hitmonchan","Hitmontop"].includes(allies[0].record.species));
  assert(RaidDens.oakTeam().some(([n])=>n===allies[1].record.species));
  console.log("Both raid guests, three Yellow teams, incomplete Dex, decline, loss, win and reload passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
