"use strict";
const assert = require("node:assert/strict");
global.window = global;
require("../data/duel-cards");
require("../game/duel-engine");
require("../game/duel-relics");
const D = DuelMonsters;
function card(name, owner = 0) {
  const no = D.numberOf(name);
  assert(no, name);
  return D.newCard(no, owner);
}
async function check(name, from, extra) {
  let cancel = true, picks = 0;
  const controller = {choose(d, req) {
    if (req.type === "respond") return req.options.findIndex(o => o.pass);
    if (req.type === "zones" && req.prompt.startsWith("Destroy")) {
      assert(req.cancel, name);
      picks++;
      if (cancel) return -1;
      return req.options.findIndex(o => o.p === 1);
    }
    return 0;
  }};
  const d = D.create({decks:[[],[]], controllers:[controller,controller], rng:()=>0});
  d.turn = 2;
  d.phase = "main1";
  const [me, foe] = d.players, c = card(name);
  const action = {act:from === "monster" ? "ignition" : "activate", from, card:c};
  if (from === "hand") me.hand.push(c);
  else action.zone = me.zones[from === "monster" ? 0 : 5] = D.newZone(c, {faceUp:from === "monster"});
  me.hand.push(card("Blue-Eyes White Dragon"));
  foe.zones[0] = D.newZone(card("Kuriboh",1));
  if (extra) extra(me,foe);
  const before = JSON.stringify(d.players);
  await d.doAction(0,action);
  assert.equal(picks,1,name);
  assert.equal(JSON.stringify(d.players),before,name);
  assert.equal(d.log.length,0,name);
  assert.equal(d.chain.length,0,name);
  cancel = false;
  await d.doAction(0,action);
  assert.equal(picks,2,name);
  assert.equal(d.log.filter(e=>e.type==="activate").length,1,name);
  if (name !== "Blowback Dragon") assert(foe.grave.length,name);
  if (name === "Tribute to the Doomed") assert.equal(me.lp,7500);
  if (name === "Raigeki Break") assert.equal(me.hand.length,0);
}
async function cancelResponse() {
  let offers = 0, resolved = 0;
  const player = {choose(d,req) {
    if (req.type === "respond") {
      assert(++offers <= 2);
      return offers === 1 ? 0 : req.options.findIndex(o => o.pass);
    }
    assert.equal(req.prompt,"Destroy which card?");
    assert(req.cancel);
    return -1;
  }};
  const d = D.create({decks:[[],[]],controllers:[player,D.ai()]});
  d.turn = 3;
  const [me,foe] = d.players;
  me.zones[5] = D.newZone(card("Raigeki Break"),{faceUp:false});
  me.hand.push(card("Kuriboh"));
  const z = foe.zones[0] = D.newZone(card("Blowback Dragon",1));
  await d.buildChain([{p:1,card:z.card,zone:z,speed:1,targets:[],data:{},resolve:()=>{resolved++;}}]);
  assert.equal(offers,2);
  assert.equal(resolved,1);
  assert(!me.zones[5].faceUp);
  assert.equal(me.hand.length,1);
  assert(!d.log.some(e=>e.type==="activate"));
}
async function checkEquip(name,from) {
  let cancel=true,picks=0;
  const player={choose(d,req) {
    if(req.type==="respond") return req.options.findIndex(o=>o.pass);
    if(req.type==="zones") {
      assert(req.cancel,name);
      picks++;
      return cancel?-1:0;
    }
    return 0;
  }};
  const d=D.create({decks:[[],[]],controllers:[player,D.ai()]});
  d.turn=2;d.phase="main1";
  const me=d.players[0], c=card(name), target=me.zones[0]=D.newZone(card("Blue-Eyes White Dragon"));
  const action={act:"activate",from,card:c};
  if(from==="hand") me.hand.push(c);
  else action.zone=me.zones[5]=D.newZone(c,{faceUp:false});
  const before=JSON.stringify(d.players);
  await d.doAction(0,action);
  assert.equal(picks,1,name);
  assert.equal(JSON.stringify(d.players),before,name);
  assert.equal(d.log.length,0);
  assert.equal(d.chain.length,0);
  cancel=false;
  await d.doAction(0,action);
  assert.equal(picks,2,name);
  assert.equal(me.zones[5].equippedTo,target,name);
}
async function checkGilfer(cancel) {
  const prompts=[];
  const player={choose(d,req) {
    prompts.push(req.type);
    if(req.type==="yesno") return 0;
    assert.equal(req.type,"zones");
    assert(req.cancel);
    return cancel?-1:0;
  }};
  const d=D.create({decks:[[],[]],controllers:[player,D.ai()]});
  const me=d.players[0], c=card("Archfiend of Gilfer");
  const target=me.zones[0]=D.newZone(card("Blue-Eyes White Dragon"));
  me.hand.push(c);
  await d.sendToGrave(c,"effect");
  assert.deepEqual(prompts,["yesno","zones"]);
  assert.equal(me.grave.includes(c),cancel);
  assert.equal(d.atkOf(target),cancel?3000:2500);
  if(cancel) assert(!me.zones[5]);
  else assert.equal(me.zones[5].equippedTo,target);
}
async function checkAttackCost() {
  let asked = false;
  const player = {choose(d,req) {
    assert.equal(req.type,"zones");
    assert(req.cancel);
    asked = true;
    return -1;
  }};
  const d = D.create({decks:[[],[]], controllers:[player,D.ai()]});
  d.phase = "battle";
  const zones = d.players[0].zones;
  zones[0] = D.newZone(card("Panther Warrior"));
  zones[1] = D.newZone(card("Kuriboh"));
  zones[5] = D.newZone(card("Toll"));
  const before = JSON.stringify(d.players);
  await d.attackWith(0,zones[0],null);
  assert(asked);
  assert.equal(JSON.stringify(d.players),before);
  assert.equal(d.log.length,0);
}
async function checkCosts(circuit) {
  let picks = 0, mandatory = false;
  const events = [];
  const player = {choose(d, req) {
    if (req.type === "respond") return req.options.findIndex(o=>o.pass);
    assert.equal(req.type, "cards");
    if (mandatory) {
      assert(!req.cancel);
      return 0;
    }
    assert(req.cancel);
    return ++picks === 5 ? -1 : 0;
  }};
  const d = D.create({decks:[[],[]], controllers:[player,D.ai()],
    circuitRelics:circuit ? ["Golden Coffin"] : [], onEvent:(_,ev)=>events.push(ev.type)});
  assert.equal(!!d.circuit, circuit);
  d.turn = 3;
  d.phase = "main1";
  const me = d.players[0], spell = card("Final Destiny");
  me.zones[5] = D.newZone(card("Chain Energy"));
  me.hand.push(spell,...Array.from({length:5},()=>card("Kuriboh")));
  const original = me.hand.slice(), before = JSON.stringify(d.players);
  await d.doAction(0,{act:"activate",from:"hand",card:spell});
  assert.equal(picks,5);
  assert.equal(JSON.stringify(d.players),before);
  original.forEach((c,i)=>assert.equal(me.hand[i],c));
  assert.deepEqual(events,[]);
  assert.equal(d.log.length,0);
  mandatory = true;
  assert.equal(await d.pickCard(0,"Mandatory discard",me.hand),spell);
}
(async()=>{
  await checkAttackCost();
  await checkCosts(false);
  await checkCosts(true);
  await checkGilfer(true);
  await checkGilfer(false);
  await checkEquip("Axe of Despair","hand");
  await checkEquip("Black Pendant","field");
  await checkEquip("Metalmorph","field");
  await checkEquip("Kunai with Chain","field");
  console.log("Equip selections cancel cleanly and confirmed targets still equip.");
  await cancelResponse();
  await check("Raigeki Break","field");
  await check("Tribute to the Doomed","hand",me=>{
    me.zones[5]=D.newZone(card("Chain Energy"));
    me.zones[6]=D.newZone(card("Spell Economics"));
  });
  await check("Blowback Dragon","monster");
  await check("Exiled Force","monster");
  await check("XYZ-Dragon Cannon","monster");
  await check("Armed Dragon LV5","monster");
  await check("Orca Mega-Fortress of Darkness","monster",me=>me.zones[1]=D.newZone(card("Torpedo Fish")));
  await check("Blast Magician","monster",me=>me.zones[0].counters.spell=2);
  await check("Mystical Space Typhoon","hand",(me,foe)=>foe.zones[5]=D.newZone(card("Dark Hole",1),{faceUp:false}));
  console.log("Destruction effects cancel cleanly and can be activated again.");
})();
