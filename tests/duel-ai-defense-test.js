"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/duel-cards");
require("../game/duel-engine");
const D=DuelMonsters;
const card=(name,p)=>D.newCard(D.numberOf(name),p);
function field(p,defender="Giant Soldier of Stone"){
  const d=D.create({decks:[[],[]],controllers:[D.ai(),D.ai()],first:p});
  d.turn=3;d.turnPlayer=p;d.phase="main1";
  d.players[p].zones[0]=D.newZone(card(defender,p),{defense:true});
  d.players[1-p].zones[0]=D.newZone(card("Battle Ox",1-p));
  d.players[p].hand.push(card("Celtic Guardian",p));
  return d;
}
async function action(d,p){
  const options=d.mainActions(p);
  return options[await d.ask(p,{type:"main",options})];
}
(async()=>{
  for(const p of [0,1]){
    for(const defender of ["Giant Soldier of Stone","Spirit Reaper"]){
      const d=field(p,defender);
      const move=await action(d,p);
      assert.equal(move.act,"set-monster");
      await d.doAction(p,move);
      assert(d.monsters(p).every(z=>z.defense));
    }
    for(const block of ["none","main2","skip","protected","noAttack"]){
      const d=field(p),weak=D.newZone(card("Kuriboh",1-p));
      d.players[1-p].zones[1]=weak;
      if(block==="main2")d.phase="main2";
      if(block==="skip")d.players[p].flags.skipBattle=true;
      if(block==="protected")weak.data.cannotBeAttacked=true;
      if(block==="noAttack")d.players[p].flags.noAttack=true;
      const move=await action(d,p);
      if(block!=="none"){
        assert.equal(move.act,"set-monster",block);
        continue;
      }
      assert.equal(move.act,"summon");
      await d.doAction(p,move);
      await d.mainPhase(p);
      assert(d.players[p].zones[0].defense,"Keep the defender while Celtic Guardian can handle the target");
      d.phase="battle";
      await d.battlePhase(p);
      assert(!d.locate(weak));
      assert(d.players[1-p].lp<8000);
    }
    const d=field(p);
    d.players[p].zones[1]=D.newZone(d.players[p].hand.pop());
    const change=await action(d,p);
    assert.equal(change.act,"position");
    assert.equal(change.zone,d.players[p].zones[1]);
    await d.doAction(p,change);
    assert(change.zone.defense);
    const ask=()=>d.choose(p,"Summon Celtic Guardian in which position?",[{value:false},{value:true}]);
    assert.equal((await ask()).value,true);
    d.players[1-p].zones[1]=D.newZone(card("Kuriboh",1-p));
    assert.equal((await ask()).value,false);
  }
  console.log("Guarded summons, legal attacks, position changes and blocked battles passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
