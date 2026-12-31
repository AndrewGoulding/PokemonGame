"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,S=RescueStory,F=RescueFriends;
const team=()=>R.load({hero:"Charmander",partner:"Squirtle",story:["friends",F.home("Mew").name],cleared:[17,19]});
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
const mews=f=>Object.values(f.objects).filter(n=>n==="Mew").length;
const s=team();
R.begin(s,27,14);
for(const [depth,guardian,part] of [[15,"Regirock","Rock Part"],[25,"Regice","Ice Part"],[35,"Registeel","Steel Part"]]){
  s.run.depth=depth;
  R.install(s.run,s);
  assert.equal(R.floor.target,guardian);
  assert.equal(R.floor.bossHP,450);
  assert.deepEqual(S.encounter(s),["INTRUDER ALERT!","EXTERMINATE!","INTRUDER ALERT!","EXTERMINATE!"]);
  const lines=S.floorEvent(s,s.run);
  if(depth===35){
    assert.match(lines[7],/reacting/);
    assert.match(lines[10],/obtained the Music Box/);
  }
  assert(lines[0].includes(guardian)&&lines[2].includes(part));
  assert.equal(lines.length,depth===35?12:4);
  assert.equal(S.floorEvent(s,s.run),undefined);
  assert.deepEqual(S.relicItems(reload(s)),depth===15?["Rock Part"]:depth===25?["Rock Part","Ice Part"]:["Music Box"]);
  R.advance(s);
  assert.equal(s.run.musicBox,depth===35);
}
// This seed's B37F draws Mew on the initial scan.
const location=R.advance(s);
assert.equal(s.run.depth,37);
assert.equal(mews(R.floor),1);
assert.equal(R.floor.levels[789],40);
assert.equal(mews(R.generate(14,37,27,{...s.run,musicBox:false})),0);
const restored=reload(s);
R.install(restored.run,restored);
assert.equal(mews(R.floor),1);
assert.equal(R.floor.theme,37);
// Force summon rolls into the Mew interval on an occupied and an empty floor.
const pool=RescueData.pools[R.zones[27].floors[36][1]];
const weight=pool.reduce((n,row)=>n+row[2],0);
const before=pool.slice(0,pool.findIndex(row=>row[0]===151)).reduce((n,row)=>n+row[2],0);
const roll=Object.assign(()=>(before+1)/weight,{int:()=>0});
for(const [occupied,enabled] of [[true,true],[false,false],[false,true]]){
  const trial=reload(s),r=trial.run;
  if(!occupied){
    // Seed 1 has no initial Mew on this floor.
    r.seed=1;delete r.mewSpawned;
  }
  const location=R.install(r,trial);
  if(!enabled)RescueItems.consume(trial,122);
  const center=R.floor.tiles.findIndex((t,k)=>t===1&&[56,57].every(offset=>{
    const j=k+offset;
    return R.floor.tiles[j]===1&&!R.floor.objects[j]&&R.floor.loot[j]==null&&j!==R.floor.goal&&Math.abs(j-R.floor.start)>120;
  }));
  assert(center>=0);
  RescueFloor.trap({realms:{rescue:trial},location},R.floor,center,5,roll);
  assert.equal(mews(R.floor),enabled?1:0);
  if(enabled)assert(reload(trial).run.mewSpawned);
}
R.install(restored.run,restored);
const p={realms:{rescue:restored},location};
async function checkBag(){
  let description;
  await RescueScreen.event(p,"bag",{
    choose:async(q,x,y,items)=>{
      assert(!items.includes("Rock Part"));
      assert(items.includes("Music Box"));return items.indexOf("Music Box");
    },
    confirm:async()=>false,say:async text=>description=text
  });
  assert.match(description,/enchanting music box/);
  restored.run.taken.push(789);
  assert(F.accept(restored,"Mew",40));
  const joined=reload(restored);
  R.install(joined.run,joined);
  assert.equal(mews(R.floor),0);
  assert(joined.run.pending.includes("Mew"));
  R.advance(joined);
  assert(!joined.run.mewSpawned);
  assert.equal(joined.run.musicBox,false);
  assert.equal(reload(joined).run.musicBox,false);
  // A full Toolbox must leave a visible, reusable exit after declining.
  const trial=team();
  R.begin(trial,27,14);
  trial.run.depth=15;
  const player={realms:{rescue:trial},location:R.install(trial.run,trial)};
  trial.run.taken.push(R.floor.guardSpawns[0]);
  for(let i=0;i<20&&RescueBag.fits(trial,55);i++)RescueItems.receive(trial,55);
  const actions={confirm:async q=>{assert.match(q,/Leave the part/);return false;},
    say:async()=>{},warp:async dest=>{player.location=dest;}};
  await RescueScreen.event(player,"goal",actions);
  assert(!R.floor.autoClear&&!R.floor.soloBoss);
  assert.equal(trial.run.depth,15);
  const resumed=player.realms.rescue=reload(trial);
  R.install(resumed.run,resumed);
  assert(!R.floor.autoClear&&!R.floor.soloBoss);
  assert.equal(S.floorEvent(resumed,resumed.run),null);
  RescueItems.consume(resumed,55);
  await RescueScreen.event(player,"goal",actions);
  assert.equal(resumed.run.depth,16);
  assert.equal(RescueBag.amount(resumed,121),1);
  assert.match(S.scene(resumed,"musicBox",true)[3].fieldText,/#W\nThey're reacting/);
  console.log("Buried Relic parts, assembly, Toolbox, Mew encounter and recruitment reload passed.");
}
checkBag().catch(e=>{console.error(e);process.exitCode=1;});
