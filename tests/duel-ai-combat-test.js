"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/duel-cards");
require("../game/duel-engine");
const DM=DuelMonsters;
async function fight({trick="Reinforcements",own="Celtic Guardian",foe="Battle Ox",defense=false,
                      direct=false,attack=false,lp=4000,play=false,hand=false}={}){
  const p=+!attack,q=1-p;
  const d=DM.create({controllers:[DM.ai(),DM.ai()],decks:[[],[]],first:0});
  d.turn=4;d.turnPlayer=0;d.phase="battle";
  const put=(name,side,i,opts={})=>d.players[side].zones[i]=DM.newZone(DM.newCard(DM.numberOf(name),side),{placedTurn:0,...opts});
  const mine=direct&&!attack?null:put(own,p,0,{defense});
  const theirs=direct&&attack?null:put(foe,q,0);
  // A larger monster should never steal the buff from the actual combatant.
  if(mine)put("Blue-Eyes White Dragon",p,1);
  const c=DM.newCard(DM.numberOf(trick),p);
  if(hand)d.players[p].hand.push(c);
  else d.players[p].zones[5]=DM.newZone(c,{faceUp:false,placedTurn:0});
  d.players[1].lp=lp;
  await d.attackWith(0,attack?mine:theirs,attack?theirs:mine);
  assert.equal(d.players[p].grave.includes(c),play,JSON.stringify({trick,own,foe,defense,direct,attack,lp,play}));
  return d;
}
(async()=>{
  for(const trick of ["Reinforcements","Castle Walls","Rush Recklessly","Shrink","Rising Energy","Waboku","Threatening Roar"]){
    const d=DM.create({controllers:[DM.ai(),DM.ai()],decks:[[],[]],first:0});
    d.turn=3;d.turnPlayer=0;d.phase="main1";
    d.players[0].zones[0]=DM.newZone(DM.newCard(DM.numberOf("Battle Ox"),0));
    d.players[0].zones[5]=DM.newZone(DM.newCard(DM.numberOf(trick),0),{faceUp:false,placedTurn:0});
    const options=d.mainActions(0);
    assert.notEqual(options[await d.ask(0,{type:"main",options})].act,"activate",trick);
  }
  const won=await fight({play:true});
  assert.equal(won.players[0].lp,7800);
  assert(won.players[1].zones[0]);
  await fight({foe:"Blue-Eyes White Dragon"});
  await fight({foe:"Baby Dragon"});
  await fight({defense:true});
  await fight({direct:true});
  await fight({attack:true,own:"Battle Ox",foe:"Celtic Guardian"});
  await fight({attack:true,own:"Battle Ox",foe:"Celtic Guardian",lp:600,play:true});
  await fight({direct:true,attack:true,lp:1700,play:true});
  await fight({lp:1000,foe:"Summoned Skull",play:true});
  await fight({trick:"Castle Walls"});
  await fight({trick:"Castle Walls",defense:true,play:true});
  await fight({trick:"Rush Recklessly",attack:true,hand:true,play:true});
  await fight({trick:"Shrink",play:true});
  await fight({trick:"Waboku",own:"Blue-Eyes White Dragon"});
  await fight({trick:"Waboku",play:true});
  await fight({trick:"Negate Attack",own:"Blue-Eyes White Dragon"});
  console.log("Combat tricks saved for meaningful battles and targeted correctly.");
})().catch(e=>{console.error(e);process.exitCode=1;});
