"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const F=RescueFriends,E=RescueEvolution,G=RescueProgress,M=RescueMoves,I=RescueItems,R=Rescue;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
const create=()=>R.load({hero:"Bulbasaur",partner:"Charmander",cleared:[1,3,17],story:["friends","Luminous Cave","Team formation"],leader:"Bulbasaur"});
// Execute the same six inputs for each row as the B24E 0808F468 trace.
// The trace provides an empty owned habitat and uses explicit item slots.
{
  const s=create(),targets=[],stats=G.stats;
  s.story.push(...F.areas.map(a=>a.name));
  for(const row of E.routes){
    const {from,items}=row;
    s.leader=from;
    for(const [lv,iq,attack,offer,roll] of [[100,999,20,items,0],[100,999,21,items,1],
      [100,999,19,items,0],[1,1,20,items,0],[100,999,20,[],0],[100,999,20,items.slice(0,1),0]]){
      G.stats=()=>({atk:attack,def:20});
      s.levels[from]=lv;s.iq={[from]:iq};
      for(const id of items)s[I.key(id)]=1;
      const target=E.result(s,offer,roll).target;
      targets.push(target?RescueLearnsets.species.findIndex(([n])=>n===target):0);
    }
  }
  G.stats=stats;
  assert.equal(targets.length,1104);
  assert.equal(require("node:crypto").createHash("sha256").update(JSON.stringify(targets)).digest("hex"),
    "0adf298463cf22b6f081f6b219dbcb1dec467253de00916f6aeb65f7263328e2");
}
function recruit(n,lv){
  const s=create();
  s.recruits.push(n);s.leader=n;s.levels[n]=lv;
  s.story.push(...F.areas.map(a=>a.name));
  return s;
}
{
  let s=create();
  s.levels.Bulbasaur=15;
  assert(E.evolve(s).error);
  s.levels.Bulbasaur=16;s.exp.Bulbasaur=G.total(s,"Bulbasaur")+3;
  s.iq={Bulbasaur:215};s.gummiStats={Bulbasaur:{atk:2}};
  s.moves.Bulbasaur=["Tackle","Growl"];M.link(s,"Bulbasaur",s.moves.Bulbasaur);
  s.ginseng={Bulbasaur:{Tackle:3}};
  s.hasBow=true;s.bowHolder="Bulbasaur";s.recruits.push("Ivysaur");
  const stats=G.stats("Bulbasaur",16,s);
  const n=E.evolve(s).target;
  assert.equal(n,"Ivysaur #2");
  s=reload(s);
  assert.equal(F.leader(s),n);
  assert(!F.members(s).includes("Bulbasaur"));
  assert.deepEqual(F.party(s),[n]);
  assert.equal(s.ginseng[n].Tackle,3);assert(!s.ginseng.Bulbasaur);
  assert.equal(s.bowHolder,n);assert.equal(RescueIQ.points(s,n),215);
  assert.deepEqual(M.known(s,n),["Tackle","Growl"]);assert.equal(M.links(s,n).length,1);
  assert.equal(G.total(s,n),RescueGrowth.Ivysaur[1][15]);
  for(const k of ["hp","atk","def","spAtk","spDef"])assert.equal(G.stats(n,16,s)[k],stats[k]);
  s.levels[n]=32;
  const before=G.stats(n,32,s);
  assert.equal(E.evolve(s).target,"Venusaur");
  s=reload(s);
  assert.equal(F.leader(s),"Venusaur");
  assert.deepEqual(s.ginseng,{Venusaur:{Tackle:3}});
  assert.equal(G.stats("Venusaur",32,s).hp,before.hp);
  assert.equal(s.evolution.Venusaur.length,2);
  for(const mode of ["story","resources"]){
    const p=Player.create("Red");
    p.realms.rescue=reload(s);
    Realms.reset(p,"rescue",mode);
    const restarted=reload(p.realms.rescue);
    assert.equal(F.leader(restarted),"Venusaur");
    assert.equal(F.level(restarted),mode==="story"?32:5);
    assert.deepEqual(F.party(restarted),mode==="story"?["Venusaur","Charmander"]:["Venusaur"]);
    assert.equal(E.unlocked(restarted),mode==="resources");
  }
  assert(E.evolve(s).error);
  assert(F.join(s,"Charmander"));assert(F.makeLeader(s,"Charmander"));
  assert(F.standBy(s,"Venusaur"));assert(!F.standBy(s,"Charmander"));
  assert(F.residents(s,F.home("Venusaur")).includes("Venusaur"));
  s=reload(s);assert.deepEqual(F.party(s),["Charmander"]);
  R.begin(s,1);assert(!F.makeLeader(s,"Venusaur"));assert(E.evolve(s).error);
}
{
  const s=recruit("Scyther",30);
  s.item115=1;s.item118=1;
  s.gear=115;assert(E.evolve(s,[115,118]).error);delete s.gear;
  assert(E.evolve(s,[115]).error);assert.equal(s.item115,1);
  assert.equal(E.evolve(s,[118,115]).target,"Scizor");
  assert.equal(s.item115+s.item118,0);
  assert.equal(F.leader(reload(s)),"Scizor");
}
{
  const s=recruit("Eevee",10);
  s.item48=1;s.iq={Eevee:99};
  assert(E.evolve(s,[48]).error);
  s.iq.Eevee++;
  const area=F.home("Espeon");
  const owned=F.owned;F.owned=()=>false;
  assert.match(E.evolve(s,[48]).error,/Friend Area/);
  F.owned=owned;
  const old=area.capacity;
  area.capacity=0;assert.match(E.evolve(s,[48]).error,/full/);area.capacity=old;
  assert.equal(E.evolve(s,[48]).target,"Espeon");
  assert.equal(F.leader(reload(s)),"Espeon");assert.equal(s.item48,0);
}
{
  const s=recruit("Nincada",20);
  s.hasBow=true;s.bowHolder="Nincada";
  s.nicknames={Nincada:"Ninja"};
  assert.deepEqual(E.evolve(s),{target:"Ninjask",shed:"Shedinja"});
  const saved=reload(s);
  assert.deepEqual(F.party(saved),["Ninjask"]);
  assert.equal(saved.bowHolder,"Ninjask");
  assert.deepEqual(saved.nicknames,{Ninjask:"Ninja"});
  assert(F.members(saved).includes("Shedinja"));
  assert.equal(G.level(saved,"Shedinja"),20);
}
{
  const s=recruit("Nincada",20);
  const home=F.home("Nincada");
  for(let i=2;i<=home.capacity;i++)s.recruits.push("Nincada #"+i);
  assert.deepEqual(E.evolve(s),{target:"Ninjask",shed:null});
  assert(!F.members(s).includes("Shedinja"));
}
{
  const s=create();
  assert(F.join(s,"Magnemite"));
  assert(F.makeLeader(s,"Magnemite"));
  F.standBy(s,"Bulbasaur");s.levels.Magnemite=30;
  assert.equal(E.evolve(s).target,"Magneton");
  const saved=reload(s);
  assert(!F.members(saved).includes("Magnemite"));
  assert.equal(F.leader(saved),"Magneton");
  assert.deepEqual(F.party(saved),["Magneton"]);
}
for(const [zone,depth,item] of [
  [33,30,"Fly"],[36,15,"Waterfall"],[36,20,"Surf"],[59,50,175],[59,72,209],[60,30,46],
  [27,80,"Cut"],[27,60,"Strength"],[27,70,"Flash"],[27,45,"Rock Smash"],[26,50,54],
  [36,10,"Dive"],[33,20,48],[35,20,49],[23,59,47],[41,15,109],[41,25,110]]){
  const s=create();s.item123=1;
  R.begin(s,zone);s.run.depth=depth;R.install(s.run,s);
  const f=R.floor;
  assert.equal(f.treasure?.item,item);
  if(f.treasure.locked){
    const k=f.treasure.door+56;
    assert.equal(R.step({realms:{rescue:s},location:{x:k%56,y:Math.floor(k/56)}}).kind,"keyDoor");
    assert(E.unlock(s,f));
    assert.equal(s.item123,0);
    assert(!E.unlock(s,f));
  }
  const opened=reload(s);
  R.install(opened.run,opened);
  assert(!R.floor.treasure.locked);
  if(item==="Dive")RescueStory.give(s,item);
  const receipt=E.collect(s,f);
  if(zone===36)assert.equal(receipt,item==="Dive"?"Picked up the Link Cable and put it in the Toolbox.":"Picked up the "+item+".");
  else assert.match(receipt,/Found/);
  if(typeof item==="string"&&item!=="Dive")assert(s.story.includes(item));
  else assert.equal(I.quantity(s,item==="Dive"?118:item),1);
  const saved=reload(s);R.install(saved.run,saved);
  assert(!R.floor.treasure);
}
(async()=>{
  // A fixed HM is separate from random floor loot. Retry it from Ground
  // after a save and a full Toolbox, without walking off the island.
  const full=create();
  RescueStory.give(full,"Southern Island");
  R.begin(full,36,14);full.run.depth=20;R.install(full.run,full);
  for(let i=0;i<20&&RescueBag.fits(full,55);i++)I.receive(full,55);
  const k=R.floor.treasure.k;
  const player={realms:{rescue:full},location:{x:k%56,y:Math.floor(k/56)}};
  const messages=[],actions={say:async text=>messages.push(text)};
  await RescueScreen.event(player,"treasure",actions);
  assert.deepEqual(messages,["The Toolbox is full."]);
  assert(R.floor.treasure&&!full.item226);
  const saved=player.realms.rescue=reload(full);
  R.install(saved.run,saved);
  I.consume(saved,55);
  await RescueScreen.event(player,"ground",actions);
  assert.equal(messages.at(-1),"Picked up the Surf.");
  assert(!R.floor.treasure&&saved.item226===1);
  R.advance(saved);
  assert.equal(RescueStory.pendingMorning(reload(saved)),"Kecleon robbery");
  const locked=create();
  I.receive(locked,123);
  R.begin(locked,36);locked.run.depth=15;R.install(locked.run,locked);
  RescueBag.sticky(locked,RescueBag.slots(locked).find(row=>row[0]===123));
  await RescueScreen.event({realms:{rescue:locked}},"keyDoor",{
    say:async text=>assert.match(text,/sticky/),confirm:async()=>assert.fail("Unusable Key")
  });
  assert(R.floor.treasure.locked&&locked.item123===1);
  const s=R.load({hero:"Bulbasaur",partner:"Charmander",levels:{Bulbasaur:16},cleared:[1,3]});
  const p={location:{map:R.pond,x:12,y:12},realms:{rescue:s}};
  const act=async(name,...choices)=>RescueScreen.event(p,name,{say:async()=>{},confirm:async q=>!q.startsWith("Offer"),choose:async()=>choices.shift()});
  await act("cave");assert(!E.unlocked(s));
  s.cleared.push(17);
  await act("cave");assert(E.unlocked(s));assert(!E.solo(s));
  await act("team",0,1);assert(E.solo(s));
  await act("cave",0);assert.equal(F.leader(s),"Ivysaur");
  console.log("1,104 ROM decisions, evolution saves, team formation, cave and treasure checks passed.");
})();
{
  const s=recruit("Scyther",40);
  const seed=RescueMissions.init(s).seed;
  const [route]=E.requirements(s,"Scyther");
  assert.equal(route.target,"Scizor");
  assert.deepEqual(route.needs,[115,118].map(I.label));
  assert(route.reason);
  assert(E.evolve(s).error);
  for(const id of [115,118])I.receive(s,id);
  assert(!E.requirements(s,"Scyther")[0].reason);
  assert.equal(E.evolve(s,[115,118]).target,"Scizor");
  assert.equal(s.missions.seed,seed);
}
{
  const s=recruit("Wurmple",6);
  RescueMissions.init(s).seed=231;
  assert(E.evolve(s).error);
  assert.equal(s.missions.seed,231);
  s.levels.Wurmple=7;
  assert(E.requirements(s,"Wurmple").every(row=>!row.reason));
  assert.equal(s.missions.seed,231);
  const copy=reload(s);
  assert(["Cascoon","Silcoon"].includes(E.evolve(s).target));
  assert.equal(E.evolve(copy).target,s.leader);
  assert.notEqual(s.missions.seed,231);
}
