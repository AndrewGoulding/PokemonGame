"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/realms");
const A=DuelArena;
function entrant(dp){
  const p=Player.create("RED");
  Realms.enter(p,"hub");Realms.enter(p,"duel");
  Object.assign(p.flags,{duelTournament:true,duelFaced:["rex","mai","weevil"]});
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
  while(!event.deck)ArenaDraft.pick(event,event.pack[0]);
  ArenaDraft.collect(event,p.realms);
  p=Player.load(JSON.parse(Player.serialize(p))).player;
  event=p.flags.duelLimited;
  assert(!A.settle(p,event,{winner:null}));
  assert.deepEqual(balance(p),[0,0,0]);
  A.settle(p,event,{winner});
  assert(!A.settle(p,event,{winner}));
  const expected=mode==="Draft"?[[1500,150,1],[0,50,0]]:[[1000,100,1],[0,25,0]];
  assert.deepEqual(balance(p),expected[winner]);
  assert.equal(count(p),prior+54);
}
const canvas={classList:{add(){},remove(){}},getContext:()=>({save(){},setTransform(){},restore(){}})};
global.CardShop={results(){},close(){}};
global.Screen={read(){}};
global.TrunkScreen={close(){}};
(async()=>{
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
