"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/duel-cards");
require("../game/duel-engine");
const D=DuelMonsters;
function field(spell,own,other,controller=D.ai(),p=1){
  const d=D.create({decks:[[],[]],controllers:[D.ai(),D.ai()],first:p});
  d.opts.controllers[p]=controller;
  d.turn=3;d.phase="main1";
  const card=(name,owner)=>D.newCard(D.numberOf(name),owner);
  for(const [side,name] of [[p,own],[1-p,other]]){
    if(name)d.players[side].zones[0]=D.newZone(card(name,side),{faceUp:true});
  }
  const c=card(spell,p);
  d.players[p].hand.push(c);
  const activation=()=>d.mainActions(p).find(a=>a.act==="activate"&&a.card===c);
  return {d,activation,c};
}
(async()=>{
  // A matching type on the opponent's field alone must not tempt the CPU.
  for(const [spell,own,other] of [["Dragon Treasure","Kuriboh","Blue-Eyes White Dragon"],
    ["Book of Secret Arts","Kuriboh","Dark Magician"],["Dragonic Attack","Kuriboh","Celtic Guardian"],
    ["Axe of Despair",null,"Dark Magician"]]){
    const {d,activation,c}=field(spell,own,other);
    assert(!activation(),spell);
    assert(d.players[1].hand.includes(c));
    assert(field(spell,own,other,{choose:()=>0}).activation(),spell+" remains legal for humans");
  }
  for(const p of [0,1])for(const spell of ["Horn of the Unicorn","Book of Secret Arts","Black Pendant","Axe of Despair","Mask of Brutality","United We Stand","Flint","Mask of the Accursed"]){
    const {d,activation}=field(spell,"Dark Magician",spell==="Book of Secret Arts"?"Dark Magician":"Blue-Eyes White Dragon",D.ai(),p);
    // An unrelated prior activation must not change the target side.
    d.log.push({type:"activate",card:D.newCard(D.numberOf("Fissure"),1-p)});
    const action=activation();
    assert(action,spell);
    const choices=[action,{act:"end"}];
    assert.equal(await d.ask(p,{type:"main",options:choices}),0,spell);
    await d.doAction(p,action);
    const harmful=["Flint","Mask of the Accursed"].includes(spell);
    const target=d.players[harmful?1-p:p].zones[0];
    assert.equal(d.players[p].zones[5]?.equippedTo,target,spell);
  }
  console.log("CPU equip targeting, incompatible monsters, hostile equips and human choices passed");
})();
