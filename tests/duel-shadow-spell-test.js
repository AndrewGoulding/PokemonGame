"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const file of ["data/duel-cards","game/duel-engine"])require("../"+file);
const D=DuelMonsters;
function setup(timing="attack"){
  const controller={choose(d,r){
    if(r.type==="respond")return r.options.findIndex(o=>r.event?.type===timing ? o.card && d.name(o.card)==="Shadow Spell" : o.pass);
    return 0;
  }};
  const d=D.create({decks:[[],[]],controllers:[controller,controller]});
  d.turn=2;d.turnPlayer=0;d.phase="main1";
  const put=(name,p,i)=>d.players[p].zones[i]=D.newZone(D.newCard(D.numberOf(name),p),{placedTurn:1,faceUp:i<5});
  const target=put("Dark Magician",0,0),trap=put("Shadow Spell",1,5);
  const position=()=>d.mainActions(0).some(a=>a.zone===target && a.act==="position");
  const activate=async(zone=trap)=>d.doAction(1,{act:"activate",card:zone.card,zone,from:"field"});
  return {d,put,target,trap,position,activate};
}
(async()=>{
  {
    const {d,target,trap}=setup();
    d.phase="battle";
    const offered=()=>d.responses(1,{type:"attack",attacker:target,p:0,card:target.card},[]).some(o=>o.zone===trap);
    trap.placedTurn=2;assert(!offered());
    trap.placedTurn=1;target.faceUp=false;assert(!offered());
    target.faceUp=true;assert(offered());
    const lp=d.players[1].lp;
    await d.attackWith(0,target,null);
    assert.equal(d.atkOf(target),1800);
    assert.equal(d.players[1].lp,lp,"Shadow Spell should stop the declared attack");
    assert(target.attackedThisTurn);
    assert(trap.faceUp);
  }
  {
    const {d,target}=setup("before-damage");
    d.phase="battle";
    const lp=d.players[1].lp;
    await d.attackWith(0,target,null);
    assert.equal(d.atkOf(target),1800);
    assert.equal(d.players[1].lp,lp-1800,"Damage Step activation is too late to stop the attack");
  }
  {
    const {d,target,trap,put,position,activate}=setup();
    await activate();
    assert.equal(d.atkOf(target),1800);
    assert(!d.canAttack(target,0));assert(!position());
    const jinzo=put("Jinzo",0,1);
    assert.equal(d.atkOf(target),2500);
    assert(d.canAttack(target,0));assert(position());
    await d.sendToGrave(jinzo.card,"tribute");
    assert.equal(d.atkOf(target),1800);
    assert(!d.canAttack(target,0));assert(!position());
    await d.destroy(trap,"effect");
    assert.equal(d.atkOf(target),2500);
    assert(d.canAttack(target,0));assert(position());
  }
  {
    const {d,target,trap,put,activate}=setup();
    await activate();const second=put("Shadow Spell",1,6);await activate(second);
    assert.equal(d.atkOf(target),1100);
    await d.destroy(second,"effect");
    assert.equal(d.atkOf(target),1800);assert(!d.canAttack(target,0));
    await d.sendToGrave(target.card,"tribute");
    assert(!d.locate(trap));
  }
  {
    const {d,target,trap,activate}=setup();
    await activate();await d.flipDown(target);
    assert(d.locate(trap));target.faceUp=true;target.defense=false;
    assert.equal(d.atkOf(target),2500);assert(d.canAttack(target,0));
    await d.destroy(target,"effect");assert(d.locate(trap));
  }
  console.log("Shadow Spell activation, attack interruption, negation, stacking and removal passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
