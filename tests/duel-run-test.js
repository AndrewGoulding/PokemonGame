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
assert.equal(World.signAt("SC_41",7,4).script,"Domino_LevelA");
for(const y of [5,6]){
  const lab=World.step({map:"SC_41",x:14,y},"right").warp;
  assert.equal(lab.map,"SC_40");
  assert.equal(World.step(lab,"left").warp.map,"SC_41");
  for(let x=0;x<9;x++)assert(World.step({map:lab.map,x,y},"right").ok);
  assert(!World.step({map:lab.map,x:9,y},"right").ok);
  assert.equal(World.signAt(lab.map,10,y).script,"Domino_DuelComputer");
}
function drafted(p){
  const r=R.start(p,rng);
  assert.equal(p.realms.dp,4000);
  assert.deepEqual([r.lp,r.dp],[8000,0]);
  assert.equal(count(r),0);
  assert(!R.start(p,rng));
  assert.equal(p.realms.dp,4000);
  while(r.draft){
    const {key,pack}=r.draft;
    assert.equal(pack.length,9);
    assert(pack.every(n=>KameGame.packOf(n)===key));
    assert.deepEqual(R.routes(r),[]);
    const options=R.starterChoices(r);
    const take=options.find(ArenaDraft.starter)||options[0];
    R.draftCard(r,take,rng);
    assert.equal(r.starter.at(-1),take);
    assert.equal(count(r),r.starter.length);
    assert(r.trunk[take]<=3);
  }
  assert.equal(DuelClub.mainCount(r.deck.main),40);
  assert.deepEqual(r.deck.main,r.starter);
  assert.equal(r.earned.length,0);
  return r;
}
{
  const poor=player();poor.realms.dp=R.entryFee-1;
  assert(!R.start(poor,rng));assert(!poor.flags.duelRun);
  assert.equal(poor.realms.dp,R.entryFee-1);
  const p=player(),r=R.start(p,rng);
  assert.throws(()=>R.draftCard(r,-1,rng));
  R.draftCard(r,R.starterChoices(r)[0],rng);
  const loaded=Player.load(JSON.parse(Player.serialize(p))).player;
  assert.deepEqual(loaded.flags.duelRun.draft,r.draft);
  assert.deepEqual(loaded.flags.duelRun.starter,r.starter);
  assert.equal(loaded.realms.dp,4000);
  const fusion=Number(Object.keys(YUGIOH_CARDS.packById).find(n=>D.card.kind(n)==="fusion"));
  r.draft.pack=[fusion];R.draftCard(r,fusion,rng);
  assert.equal(DuelClub.mainCount(r.deck.main),DuelClub.mainCount(r.starter.slice(0,1)));
  r.trunk[fusion]=3;r.draft.pack=[fusion];
  assert.throws(()=>R.draftCard(r,fusion,rng));
}
const kinds=new Set(),bosses=new Set();
for(let trial=0;trial<24;trial++){
  let p=player(),r=drafted(p);
  const initial=JSON.stringify(p.realms.decks),before=count(p.realms);
  const original=r.deck.main.slice();
  r.deck.side.push(...r.deck.main.splice(0,5));
  r.deck.main.splice(0,5);
  let clears=0,steps=0,spent=0;
  while(!r.end){
    const routes=R.routes(r);
    assert(routes.length);
    const node=routes[Math.floor(rng()*routes.length)];
    kinds.add(node.kind);
    assert.throws(()=>R.visit(r,{},rng));
    const lp=r.lp;
    claim(r,R.visit(r,node,rng));
    if(node.kind==="rest")assert.equal(r.lp,Math.min(R.maxLP(r),lp+(r.relics.includes("Coolant cell")?4000:2500)));
    if(r.market){
      const dp=r.dp,n=count(r);
      const cost=R.price(r,650);
      if(dp>=cost){
        claim(r,[R.buy(r,"pack",r.market.pack[0],rng)]);
        spent+=cost;
        assert.equal(r.dp,dp-cost);assert.equal(count(r),n+9);
      }
      delete r.market;
    }
    if(r.encounter){
      const {foe}=r.encounter;
      assert(foe.deck.every(n=>n&&D.playable(n)));
      assert(DuelClub.mainCount(foe.deck)>=40);
      for(const id of new Set(foe.deck))assert(foe.deck.filter(n=>n===id).length<=3,foe.name);
      if(node.boss){
        const rival=YUGIOH_DUELISTS[node.boss];
        assert.equal(foe.name,rival.name);
        assert.deepEqual(foe.deck,KameGame.opponentDeck(rival));
        bosses.add(foe.name);clears++;
      }else assert(!Object.values(YUGIOH_DUELISTS).some(v=>v.name===foe.name));
      const lp=Math.max(1,r.lp-350),heal=r.relics.includes("Repair chip")?250:0;
      const oldMax=R.maxLP(r);
      const duel=R.finishDuel(p,r,{winner:0,lp:[lp,0],hurt:true},rng);
      assert.equal(duel.progress.exp,node.boss?125:node.kind==="elite"?75:40);
      claim(r,duel.drops);
      assert.equal(r.lp,Math.min(oldMax,lp+heal));
    }
    assert.equal(count(r),original.length+r.earned.length);
    assert.equal(count(p.realms),before);
    assert.equal(p.realms.dp,4000);
    assert(++steps<=21);
  }
  assert.equal(clears,3);
  assert.equal(r.end,"won");
  const expected={...p.realms.trunk};
  for(const id of [...original,...r.earned])expected[id]=(expected[id]||0)+1;
  const prize=R.bank(p,r);
  assert.equal(prize.progress.exp,10*r.wins+250);
  assert.equal(prize.count,original.length+r.earned.length);
  assert.deepEqual(p.realms.trunk,expected);
  assert.equal(count(p.realms),before+prize.count);
  assert.equal(prize.refund,R.entryFee);
  assert.equal(prize.dp,R.entryFee+r.dp+spent);
  assert.equal(p.realms.dp,9000+r.dp+spent);
  assert.equal(JSON.stringify(p.realms.decks),initial);
  assert.equal(p.flags.circuitRecord.clears,1);
  assert(!R.bank(p,r));
}
assert.equal(kinds.size,7);assert(bosses.size>=6);
{
  const p=player(),r=drafted(p);
  const before=count(p.realms);
  R.visit(r,R.routes(r)[0],rng);
  R.settle(r,{winner:0,lp:[6500,0]},rng);
  r.end="retired";
  assert.equal(R.bank(p,r).count,r.earned.length);
  assert.equal(p.realms.dp,4000+r.dp);
  assert.equal(count(p.realms),before+r.earned.length);
}
let p=player(),r=drafted(p);
R.visit(r,R.routes(r)[0],rng);
assert.equal(r.encounter.foe.lp,2000);
assert(!R.finishDuel(p,r,{winner:null,lp:[4200,100]},rng).progress);
assert.equal(R.finishDuel(p,r,{winner:0,lp:[4200,0]},rng).progress.exp,40);
assert(!R.finishDuel(p,r,{winner:0,lp:[4200,0]},rng));
const earnedDP=r.dp;
r.market=R.stock(r,rng);
assert(R.buy(r,"hp",null,rng));
assert.equal(r.dp,earnedDP-400);
delete r.market;
R.visit(r,R.routes(r).find(n=>n.kind==="duel"),rng);
p=Player.load(JSON.parse(Player.serialize(p))).player;r=p.flags.duelRun;
assert.equal(r.lp,5700);
const n=count(p.realms);
const expectedLoss={...p.realms.trunk};
for(const id of r.earned)expectedLoss[id]=(expectedLoss[id]||0)+1;
r.deck.main.splice(0,3);
assert.equal(R.finishDuel(p,r,{winner:1,lp:[4200,100]},rng).progress.exp,15);
assert.equal(r.end,"lost");
assert.equal(R.bank(p,r).refund,0);
assert.equal(p.realms.exp,65);
assert.equal(p.realms.dp,4000+earnedDP);
assert.equal(count(p.realms),n+r.earned.length);
assert.deepEqual(p.realms.trunk,expectedLoss);
assert(!p.flags.duelRun);
assert(!R.bank(p,r));
{
  const p=player(),r=R.start(p,rng);
  delete r.entryFee;
  r.end="won";
  p.realms.dp=Player.MAX_REALM_BALANCE-100;
  const prize=R.bank(p,r);
  assert.equal(prize.refund,5000);
  assert(prize.capped);
  assert.equal(prize.dp,100);
  assert.equal(p.realms.dp,Player.MAX_REALM_BALANCE);
}
const opts={decks:[[],[]],controllers:[D.ai(),D.ai()]};
assert.deepEqual(D.create(opts).players.map(p=>p.lp),[8000,8000]);
assert.deepEqual(D.create({...opts,startLP:[4200,2000]}).players.map(p=>p.lp),[4200,2000]);
console.log("24 circuits, all node types, named bosses, isolation, LP, save and payouts passed.");
(async()=>{
  for(let i=0;i<2;i++){
    const run=drafted(player());
    R.visit(run,R.routes(run)[0],rng);
    const foe=run.encounter.foe;
    const duel=D.create({decks:[run.deck.main,foe.deck],controllers:[D.ai(),D.ai()],startLP:[run.lp,foe.lp],rng});
    const result=await duel.run();
    R.settle(run,{...result,lp:duel.players.map(p=>p.lp)},rng);
    assert.equal(run.lp,Math.min(8000,duel.players[0].lp));
    assert.equal(run.wins,result.winner===0?1:0);
  }
  console.log("Two drafted decks completed real engine duels.");
})().catch(e=>{console.error(e);process.exitCode=1;});
