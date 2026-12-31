"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=DuelRun,D=DuelMonsters;
let seed=51;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function player(){
  const p=Player.create("RED");
  Realms.enter(p,"hub");Realms.enter(p,"duel");
  DuelClub.prepare(p.realms);p.realms.dp=9000;
  return p;
}
function claim(r,drops){
  for(let drop of drops)while(drop.choice)drop=R.choose(r,drop,0,rng);
}
const count=r=>Object.values(r.trunk).reduce((s,n)=>s+n,0);
assert.equal(World.signAt("SC_22",5,5).script,"Domino_DuelComputer");
for(const starter of ["yugi","kaiba"]){
  const r=R.start(starter,rng);
  assert.equal(count(r),50);
  assert.equal(DuelClub.mainCount(r.deck.main),50);
  assert.deepEqual([r.lp,r.dp],[8000,0]);
  assert(r.deck.main.every(n=>D.playable(n)));
  assert.equal(r.deck.main[0],D.numberOf(starter==="yugi"?"Dark Magician":"Blue-Eyes White Dragon"));
}
const kinds=new Set(),bosses=new Set();
for(let trial=0;trial<24;trial++){
  let p=player(),r=p.flags.duelRun=R.start(trial%2?"kaiba":"yugi",rng);
  const initial=JSON.stringify(p.realms.decks),before=count(p.realms);
  const original=r.deck.main.slice();
  r.deck.side.push(...r.deck.main.splice(0,5));
  r.deck.main.splice(0,5);
  let clears=0,steps=0;
  while(!r.end){
    const routes=R.routes(r);
    assert(routes.length);
    const node=routes[Math.floor(rng()*routes.length)];
    kinds.add(node.kind);
    assert.throws(()=>R.visit(r,{},rng));
    const lp=r.lp;
    claim(r,R.visit(r,node,rng));
    if(node.kind==="rest")assert.equal(r.lp,Math.min(R.maxLP(r),lp+(r.relics.includes("Coolant cell")?R.maxLP(r):2500)));
    if(r.market){
      const dp=r.dp,n=count(r);
      const cost=R.price(r,650);
      if(dp>=cost){
        claim(r,[R.buy(r,"pack",rng)]);
        assert.equal(r.dp,dp-cost);assert.equal(count(r),n+9);
      }
      delete r.market;
    }
    if(r.encounter){
      const {foe}=r.encounter;
      assert(foe.deck.every(n=>n&&D.playable(n)));
      assert(DuelClub.mainCount(foe.deck)>=40);
      if(node.boss){
        const rival=YUGIOH_DUELISTS[node.boss];
        assert.equal(foe.name,rival.name);
        assert.deepEqual(foe.deck,KameGame.opponentDeck(rival));
        bosses.add(foe.name);clears++;
      }else assert(!Object.values(YUGIOH_DUELISTS).some(v=>v.name===foe.name));
      const lp=Math.max(1,r.lp-350),heal=r.relics.includes("Repair chip")?400:0;
      const oldMax=R.maxLP(r);
      claim(r,R.settle(r,{winner:0,lp:[lp,0],hurt:true},rng));
      assert.equal(r.lp,Math.min(R.maxLP(r),lp+heal+R.maxLP(r)-oldMax));
    }
    assert.equal(count(r),50+r.earned.length);
    assert.equal(count(p.realms),before);
    assert.equal(p.realms.dp,9000);
    assert(++steps<=21);
  }
  assert.equal(clears,3);
  assert.equal(r.end,"won");
  const expected={...p.realms.trunk};
  for(const id of [...original,...r.earned])expected[id]=(expected[id]||0)+1;
  const prize=R.bank(p,r);
  assert.equal(prize.count,50+r.earned.length);
  assert.deepEqual(p.realms.trunk,expected);
  assert.equal(count(p.realms),before+prize.count);
  assert.equal(p.realms.dp,9000+r.dp);
  assert.equal(JSON.stringify(p.realms.decks),initial);
  assert.equal(p.flags.circuitRecord.clears,1);
  assert(!R.bank(p,r));
}
assert.equal(kinds.size,7);assert(bosses.size>=6);
{
  const p=player(),r=p.flags.duelRun=R.start("yugi",rng);
  const before=count(p.realms);
  R.visit(r,R.routes(r)[0],rng);
  R.settle(r,{winner:0,lp:[6500,0]},rng);
  r.end="retired";
  assert.equal(R.bank(p,r).count,r.earned.length);
  assert.equal(count(p.realms),before+r.earned.length);
}
let p=player(),r=p.flags.duelRun=R.start("kaiba",rng);
R.visit(r,R.routes(r)[0],rng);
assert.equal(r.encounter.foe.lp,2000);
R.settle(r,{winner:0,lp:[4200,0]},rng);
R.visit(r,R.routes(r).find(n=>n.kind==="duel"),rng);
p=Player.load(JSON.parse(Player.serialize(p))).player;r=p.flags.duelRun;
assert.equal(r.lp,4200);
const n=count(p.realms);
R.settle(r,{winner:1,lp:[4200,100]},rng);
assert.equal(r.end,"lost");
R.bank(p,r);
assert.equal(count(p.realms),n+r.earned.length);
assert(!p.flags.duelRun);
const opts={decks:[[],[]],controllers:[D.ai(),D.ai()]};
assert.deepEqual(D.create(opts).players.map(p=>p.lp),[8000,8000]);
assert.deepEqual(D.create({...opts,startLP:[4200,2000]}).players.map(p=>p.lp),[4200,2000]);
console.log("24 circuits, all node types, named bosses, isolation, LP, save and payouts passed.");
(async()=>{
  for(const starter of ["yugi","kaiba"]){
    const run=R.start(starter,rng);
    R.visit(run,R.routes(run)[0],rng);
    const foe=run.encounter.foe;
    const duel=D.create({decks:[run.deck.main,foe.deck],controllers:[D.ai(),D.ai()],startLP:[run.lp,foe.lp],rng});
    const result=await duel.run();
    R.settle(run,{...result,lp:duel.players.map(p=>p.lp)},rng);
    assert.equal(run.lp,Math.min(8000,duel.players[0].lp));
    assert.equal(run.wins,result.winner===0?1:0);
  }
  console.log("Both starter decks completed real engine duels.");
})().catch(e=>{console.error(e);process.exitCode=1;});
