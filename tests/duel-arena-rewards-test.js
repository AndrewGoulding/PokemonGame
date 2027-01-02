"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/realms");
const A=DuelArena;
{
  const duel=DuelMonsters.create({decks:[[],[]]});
  duel.players[0].lp=duel.players[1].lp=0;
  duel.checkWin();
  assert.equal(duel.over.winner,-1);
  assert.equal(KameGame.duelExp(duel.over),25);
  assert(!A.decided(duel.over));
  const flags={duelBracket:["yugi"]};
  A.advance(flags,duel.over);
  assert.deepEqual(flags,{duelBracket:["yugi"]});
}
function entrant(dp){
  const p=Player.create("RED");
  Realms.enter(p,"hub");Realms.enter(p,"duel");
  Object.assign(p.flags,{duelTournament:true,duelFaced:["mako","mai","bakura"]});
  const r=p.realms;
  DuelClub.prepare(r);
  const deck=KameGame.classmate("DominoHigh_Person7").nos;
  DuelClub.gain(r,deck);
  r.decks[0].main=deck;
  Object.assign(r,{dp,exp:0,packTokens:0});
  return p;
}
const balance=({realms:r})=>[r.dp,r.exp||0,r.packTokens||0];
const count=p=>Object.values(p.realms.trunk).reduce((s,n)=>s+n,0);
for(const [mode,fee] of [["Tournament",2000],["Draft",4000],["Sealed",3000]]){
  const poor=entrant(fee-1), prior=count(poor);
  assert(!A.register(poor,mode,"LOB"));
  assert.equal(count(poor),prior);
  assert.equal(poor.realms.dp,fee-1);
  const p=entrant(10000);
  const event=A.register(p,mode,"LOB");
  assert(event);
  assert(!A.register(p,mode,"LOB"));
  assert.deepEqual(balance(p),[10000-fee,0,0]);
  if(mode==="Tournament")delete p.flags.duelBracket;
  else delete p.flags.duelLimited;
  assert(!A.settle(p,event,{winner:0}));
  assert.deepEqual(balance(p),[10000-fee,0,0]);
}
for(const mode of ["Draft","Sealed"])for(const winner of [0,1]){
  const fee=A.fees[mode];
  let p=entrant(fee);
  const prior=count(p);
  let event=A.register(p,mode,"LOB");
  while(!event.deck)ArenaDraft.pick(event,ArenaDraft.choices(event)[0]);
  event.deck.main=ArenaDraft.build(event.pools[0],event.code);
  ArenaDraft.collect(event,p.realms);
  p=Player.load(JSON.parse(Player.serialize(p))).player;
  event=p.flags.duelLimited;
  assert(!A.settle(p,event,{winner:null}));
  assert(!A.settle(p,event,{winner:-1}));
  assert.deepEqual(balance(p),[0,0,0]);
  A.settle(p,event,{winner,matchScore:winner?[1,2]:[2,1]});
  assert(!A.settle(p,event,{winner}));
  const expected=mode==="Draft"?[[8000,350,1],[0,250,0]]:[[6000,225,1],[0,150,0]];
  assert.deepEqual(balance(p),expected[winner]);
  assert.equal(count(p),prior+event.pools[0].length);
}
for(const mode of ["Draft","Sealed"]){
  let p=entrant(A.fees[mode]);
  const prior=count(p);
  let event=A.register(p,mode,"LOB",true);
  assert.equal(new Set([...event.field.map(n=>n.name),...event.prelim]).size,8);
  let kept=[],last;
  for(const length of [7,3,1]){
    p=Player.load(JSON.parse(Player.serialize(p))).player;
    event=p.flags.duelLimited;
    assert.equal(event.field.length,length);
    assert(event.field.every(n=>/^Duelist [1-8]$/.test(n.name)));
    while(!event.deck)ArenaDraft.pick(event,ArenaDraft.choices(event)[0]);
    if(last)assert.deepEqual(event.deck,last);
    else{
      assert.deepEqual(event.deck.main,[]);
      event.deck.main=ArenaDraft.build(event.pools[0],event.code).reverse();
    }
    last=event.deck;
    ArenaDraft.collect(event,p.realms);
    assert.deepEqual(event.pools[0].slice(0,kept.length),kept);
    if(mode==="Sealed"){
      const added=event.pools[0].length-kept.length;
      assert(added>=(kept.length?27:63) && added%9===0);
      if(kept.length)assert.equal(added,27);
    }else{
      assert.equal(event.target,kept.length?3:14);
      assert(event.round>=event.target);
    }
    kept=event.pools[0];
    assert.equal(count(p),prior+kept.length);
    assert.equal(event.finishes[0].length,kept.length);
    assert.equal(DuelClub.mainCount(event.foe),40);
    const prize=A.settle(p,event,{winner:0});
    assert.equal(prize.dp,mode==="Draft"?(length===1?7000:3500):(length===1?5500:3000));
    assert(!A.settle(p,event,{winner:0}));
  }
  assert.equal(p.flags.duelArenaTitles,1);
  assert(!p.flags.duelLimited);
  assert.deepEqual(balance(p),mode==="Draft"?[14000,450,3]:[11500,300,3]);
}
const canvas={classList:{add(){},remove(){}},getContext:()=>({save(){},setTransform(){},restore(){}})};
global.CardShop={results(){},close(){}};
global.Screen={read(){}};
global.TrunkScreen={close(){}};
(async()=>{
  const regular=entrant(0);
  global.DuelScreen={close(){}};
  await RealmScreen.open(canvas,regular,"match",A.opponent("yugi"),null,async()=>({winner:0,matchScore:[2,1]}));
  assert.deepEqual(balance(regular).slice(0,2),[3500,225]);
  const totals=[[0,25,0],[2000,125,0],[4000,225,1],[9000,400,3]];
  for(let wins=0;wins<=3;wins++){
    const p=entrant(2000),prior=count(p);
    A.register(p,"Tournament");
    const match=async winner=>{
      const round=p.flags.duelBracket;
      global.DuelScreen={open:()=>({winner}),close(){}};
      await RealmScreen.open(canvas,p,"match",A.opponent(round[0]),round);
      if(winner!=null)assert(!A.settle(p,round,{winner}));
    };
    await match(null);
    assert.deepEqual(balance(p),[0,0,0]);
    for(let i=0;i<wins;i++)await match(0);
    if(wins<3)await match(1);
    assert.deepEqual(balance(p),totals[wins]);
    assert.equal(count(p),prior+3*wins);
    assert(!p.flags.duelBracket);
  }
  console.log("Arena entry, draw, withdrawal, resume, card and payout checks passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
