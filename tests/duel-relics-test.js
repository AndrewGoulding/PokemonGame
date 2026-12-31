"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const f of ["data/duel-cards","game/duel-engine","game/duel","game/kame-game","data/duel-draft","game/duel-arena","game/duel-relics","game/duel-run"])require("../"+f);
const D=DuelMonsters,R=DuelRun,L=CircuitRelics;
const card=(name,p=0)=>D.newCard(D.numberOf(name),p);
const zone=(name,p=0)=>D.newZone(card(name,p));
const duel=(...circuitRelics)=>D.create({decks:[[],[]],controllers:[D.ai(),D.ai()],circuitRelics});
const sample=R.start({flags:{},realms:{dp:R.entryFee}},()=>.45);
while(sample.draft)R.draftCard(sample,R.starterChoices(sample)[0],()=>.45);
const run=(...relics)=>({...structuredClone(sample),relics});
const win=(r,kind="duel",roll=.4,hurt=false)=>{
  const node={kind,lane:0,boss:kind==="boss"?"rex":null};
  r.encounter={node,foe:{deck:r.deck.main}};
  return R.settle(r,{winner:0,lp:[r.lp,0],hurt},()=>roll);
};
assert.equal(Object.keys(R.relics).length,42);
const retired=["Monster Beacon","Magician's Manuscript","Fusion Chamber"];
for(const key of retired)assert(!R.relics[key]);
const saved={duelRun:run(...retired,"Coolant cell"),circuitRecord:{clears:1,relics:["Trade pass",...retired]}};
R.refreshRelics(saved);
assert.deepEqual(saved.circuitRecord,{clears:1,relics:["Trade pass"]});
assert.deepEqual(saved.duelRun.relics,["Coolant cell"]);
const rest=saved.duelRun;
rest.lp=1000;rest.map[0][0].kind="rest";
R.visit(rest,rest.map[0][0]);assert.equal(rest.lp,5000);
assert.equal(R.price(run("Trade pass"),650),455);
const counts={};
for(let i=0;i<100;i++){
  const tier=R.rarity[L.roll(run(),0,()=>(i+.5)/100)];
  counts[tier]=(counts[tier]||0)+1;
}
assert.deepEqual(counts,{Common:55,Rare:30,Epic:12,Legendary:3});
for(const [kind,tier] of [["elite","Rare"],["boss","Epic"]]){
  const r=run();win(r,kind,0);
  assert.equal(R.rarity[r.relics[0]],tier);
}
const all=Object.keys(R.relics),exhausted=run(...all);
assert.equal(L.roll(exhausted),null);
assert.equal(L.roll(run(...all.filter(k=>k!=="Dragon Seal")),2),null);
const disk=run(...all.filter(k=>k!=="Reinforced Duel Disk"));
disk.dp=1000;disk.market=R.stock(disk);assert.deepEqual(disk.market.relic,["Reinforced Duel Disk"]);R.buy(disk,"relic",disk.market.relic[0]);
assert.equal(disk.lp,8000);assert.equal(R.maxLP(disk),10000);
assert.equal(R.entryLP(disk),7500);disk.lp=123;assert.equal(R.entryLP(disk),1);
for(const [kind,roll,dp,total] of [["duel",.1,400,3],["duel",.099,400,12],["elite",.9,800,12],["boss",.9,1400,12]]){
  const r=run(),rewards=win(r,kind,roll);
  assert.equal(r.dp,dp);
  assert.equal(rewards[1].cards.length,3);
  assert(rewards[1].cards.every(n=>r.deck.main.includes(n)));
  assert.equal(r.earned.length,total);
}
const lucky=run("Lucky Coin","Gold circuit");
win(lucky,"duel",.19);assert.equal(lucky.dp,1300);
const drops=run("Collector's Binder","Pack Scanner","Treasure Detector","Spare sleeve");
const choices=win(drops);
assert.deepEqual(choices.map(x=>x.choice),[undefined,"card","card","card","card","pack"]);
assert.equal(drops.earned.length,0);
for(const drop of choices.slice(1)){
  const {choice,options}=drop;
  assert.equal(new Set(options).size,3);
  const claim=R.choose(drops,drop,2);
  if(choice==="card")assert.deepEqual(claim.cards,[options[2]]);
  else assert(claim.cards.every(no=>KameGame.packOf(no)===options[2]));
  assert.throws(()=>R.choose(drops,drop,0));
}
assert.equal(drops.earned.length,13);
for(const [i,key] of KameGame.PACK_SETS.entries()){
  const r=run();
  r.dp=650;r.market={pack:[key]};
  const roll=()=>(i+.5)/KameGame.PACK_SETS.length;
  const prize=R.buy(r,"pack",key,roll);
  assert.equal(prize.cards.length,9);
  assert(prize.messages[0].includes(YUGIOH_SETS[key].name));
  assert(prize.cards.every(no=>KameGame.packOf(no)===key&&D.playable(no)));
  assert.deepEqual(r.earned,prize.cards);
  assert.equal(r.dp,0);
}
const shop=run("Pack Scanner","Trade pass");
shop.map[0][0].kind="market";
R.visit(shop,shop.map[0][0],()=>.3);
for(const [type,size] of [["card",9],["pack",5],["relic",3]]){
  const offers=shop.market[type];
  assert.equal(offers.length,size);
  assert.equal(new Set(offers).size,size);
}
assert(shop.market.relic.every(k=>!shop.relics.includes(k)));
const first=shop.market.card[0];
assert(!R.buy(shop,"card",first));
assert.equal(shop.market.card.length,9);
shop.dp=10000;
const resumed=JSON.parse(JSON.stringify(shop));
assert.deepEqual(resumed.market,shop.market);
const chosen=resumed.market.pack[2];
const booster=R.buy(resumed,"pack",chosen);
assert.equal(booster.cards.length,9);
assert(booster.cards.every(n=>KameGame.packOf(n)===chosen));
assert.equal(resumed.dp,9545);
const key=resumed.market.relic[1];
R.buy(resumed,"relic",key);
assert(resumed.relics.includes(key));
assert.equal(resumed.dp,8845);
for(const id of shop.market.card)assert.deepEqual(R.buy(resumed,"card",id).cards,[id]);
assert.equal(resumed.market.card.length,0);
const remaining=resumed.dp;
assert(!R.buy(resumed,"card",first));
assert(!R.buy(resumed,"relic",key));
assert(!R.buy(resumed,"pack",chosen));
assert(!R.buy(resumed,"hp"));
assert.equal(resumed.dp,remaining);
resumed.lp=1000;
R.buy(resumed,"hp");R.buy(resumed,"hp");
assert.equal(resumed.lp,4000);assert.equal(resumed.dp,remaining-560);
const signal=run("Signal Amplifier","Pack Scanner");
signal.map[0][0].kind="event";
const [offer]=R.visit(signal,signal.map[0][0],()=>0);
assert.equal(offer.options.length,2);
const pack=R.choose(signal,offer,0);
assert.equal(pack.choice,"pack");
R.choose(signal,pack,1);assert.equal(signal.earned.length,9);
for(const takeGift of [true,false]){
  const r=run("Signal Amplifier");
  r.map[0][0].kind="event";
  const [offer]=R.visit(r,r.map[0][0],()=>.5);
  const i=offer.options.findIndex(o=>o[1]==="gift");
  assert(i>=0);
  assert.equal(offer.gift.length,3);
  assert.equal(r.earned.length,0);
  R.choose(r,offer,takeGift?i:1-i);
  assert.deepEqual(r.earned,takeGift?offer.gift:[]);
}
const perfect=run("Perfect Victory","Repair chip");perfect.lp=3100;
win(perfect);assert.equal(perfect.lp,4350);win(perfect,"duel",.4,true);assert.equal(perfect.lp,4600);
(async()=>{
  const d=duel("Emergency Shield","Magic Barrier","Vampire Fang","First Strike");
  const hero=d.players[0],foe=d.players[1],att=hero.zones[0]=zone("Dark Magician");
  await d.payLp(0,500);assert(!d.circuit.hurt);
  hero.flags.noBattleDamage=true;
  await d.damage(0,800,"battle");
  hero.flags.noBattleDamage=false;
  await d.damage(0,400,"battle");assert.equal(hero.lp,7500);assert(!d.circuit.hurt);
  await d.damage(0,900,"battle");assert.equal(hero.lp,6600);
  await d.damage(0,800,"effect");assert.equal(hero.lp,5920);assert(d.circuit.hurt);
  const direct={p:0,attacker:att,target:null};
  assert.equal(await d.battleDamage(1,2500,att,null,{...direct,noBattleDamage:true}),0);
  assert.equal(await d.battleDamage(1,2500,att,null,direct),3000);
  assert.equal(foe.lp,5000);assert.equal(hero.lp,6070);
  assert.equal(await d.battleDamage(1,2500,att,null,direct),2500);
  assert.equal(hero.lp,6195);
  await d.damage(1,1000,"battle");assert.equal(hero.lp,6220);
  const buff=duel("Spellcaster Seal","Warrior's Crest","Cursed Amulet","Underdog's Resolve","Fortress Core");
  const m=buff.players[0].zones[0]=zone("Dark Magician");
  assert.equal(buff.atkOf(m),3200);
  buff.players[0].lp=1999;m.defense=true;
  assert.equal(buff.atkOf(m),3500);assert.equal(buff.defOf(m),2600);
  assert.equal(buff.atkOf(buff.players[1].zones[0]=zone("Dark Magician",1)),2500);
  for(const [name,type] of [["Battle Ox","Beast-Warrior"],["Summoned Skull","Fiend"],["Skull Servant","Zombie"]]){
    const test=duel(type+" Seal"),z=test.players[0].zones[0]=zone(name);
    assert.equal(test.atkOf(z),D.card.atk(z.card.no)+200);
    assert.equal(test.defOf(z),D.card.def(z.card.no)+200);
  }
  const hand=duel("Heart of the Cards","Golden Coffin");
  const pl=hand.players[0];
  pl.deck=[...Array.from({length:15},()=>card("Dark Magician")),card("Pot of Greed"),card("Kuriboh")];
  const originals=pl.deck.slice();
  function check(){
    assert.equal(pl.hand.length,6);
    if(prompts===0)assert(pl.hand.every(c=>c.no===D.numberOf("Dark Magician")));
    assert.deepEqual(new Set(pl.deck.concat(pl.hand)),new Set(originals));
  }
  let prompts=0;
  hand.opts.controllers[0]={choose:(_,req)=>{
    if(req.type==="mulligan"){check();prompts++;return 1;}
    assert(!req.options.some(o=>o.id==="fusion-chamber"));
    return req.options.findIndex(o=>o.act==="end");
  }};
  await hand.circuit.opening(hand,5);check();assert.equal(prompts,1);
  hand.phase="main1";await hand.mainPhase(0);await hand.mainPhase(0);
  assert.equal(pl.hand.filter(c=>c.no===D.numberOf("Polymerization")).length,0);
  assert(!duel().circuit);
  console.log("Relic rarity, choices, LP, damage, type bonuses, opening hands and save migration passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
