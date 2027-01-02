"use strict";
const assert = require("node:assert/strict");
global.window = global;
require("../data/duel-cards");
require("../data/duel-anime");
require("../data/duel-manga");
require("../data/duel-video-games");
require("../data/duel-toei");
require("../data/duel-game-prints");
require("../game/duel-engine");
require("../game/duel-anime");
require("../game/duel-manga");
require("../game/duel-video-games");
const D = DuelMonsters, C = D.card;
const card = (name, p = 0) => D.newCard(D.numberOf(name), p);
const set = name => D.newZone(card(name), {faceUp:false, placedTurn:1});
function duel(choose) {
  const d = D.create({decks:[[],[]], controllers:[{choose},D.ai()]});
  d.turn = 3;
  d.phase = "battle";
  d.players[0].zones[0] = D.newZone(card("Blue-Eyes White Dragon"));
  return d;
}
const names = options => options.filter(o => o.card).map(o => C.name(o.card.no)).sort();

async function catalog() {
  let count = 0, actions;
  const d = duel((d, req) => {
    if(req.type==="respond"){
      assert.deepEqual(names(req.options),["Anti-Magic Arrows"]);
      return req.options.findIndex(o=>o.pass);
    }
    assert.equal(req.type,"battle");
    actions = req.options.filter(o => o.act === "activate");
    return req.options.findIndex(o => o.end);
  });
  const me = d.players[0];
  d.players[1].zones[0] = D.newZone(card("Dark Magician",1));
  for (const no of Object.keys(YUGIOH_CARDS.cards).map(Number)) {
    if (!D.playable(no) || !(C.isTrap(no) || C.isSpell(no) && C.icon(no) === D.ICON.QUICK)) continue;
    count++;
    const c = D.newCard(no,0), a = D.effectOf(no).activate;
    const zone = me.zones[5] = D.newZone(c,{faceUp:false,placedTurn:d.turn});
    await d.battlePhase(0);
    assert.equal(actions.length,0,C.name(no));
    zone.placedTurn--;
    await d.battlePhase(0);
    assert.equal(actions.length,Number(d.canActivate(0,c,a,{zone})),C.name(no));
    me.zones[5] = null;
    me.hand.push(c);
    await d.battlePhase(0);
    assert.equal(actions.length,Number(C.isSpell(no) && d.canActivate(0,c,a,{fromHand:true})),C.name(no));
    me.hand.pop();
  }
  assert(count > 300);
  console.log("Checked hand and set-card Battle Phase menus for",count,"playable Traps and Quick-Play Spells.");
}

async function timing() {
  const d = duel(), me = d.players[0];
  me.hand.push(card("Rush Recklessly"),card("Dark Hole"),card("Sebek's Blessing"));
  const choices = (event,chain=[]) => names(d.responses(0,event,chain));
  me.zones.splice(5,4,...["Mirror Force","Draining Shield","Embodiment of Apophis","Waboku"].map(set));
  assert.deepEqual(choices(null),["Rush Recklessly","Waboku"]);
  d.attack = {attacker:me.zones[0],p:0,target:null};
  assert.deepEqual(choices({type:"attack",p:0}),["Rush Recklessly","Waboku"]);
  me.zones[9] = set("Reinforcements");
  assert.deepEqual(choices(null),["Reinforcements","Waboku"]);
  me.zones[5] = null;
  me.zones[6] = set("Mirror Wall");
  assert.deepEqual(choices({type:"before-damage",damageStep:true,p:0}),["Reinforcements","Rush Recklessly"]);
  d.inDamageStep = true;
  assert.deepEqual(choices({type:"before-damage",damageStep:true},[{card:card("Shrink",1),speed:2,p:1}]),["Reinforcements","Rush Recklessly"]);
  assert.deepEqual(choices(null,[{card:card("Magic Jammer",1),speed:3,p:1}]),[]);
  assert.deepEqual(choices({type:"battle-damage",p:1}),[]);
  assert.deepEqual(choices({type:"battle-damage",p:1,direct:true}),["Sebek's Blessing"]);
  d.inDamageStep = false;
  me.zones[5] = set("Trap Jammer");
  assert.deepEqual(choices(null,[{card:card("Mirror Force",1),speed:2,p:1}]),["Mirror Wall","Reinforcements","Trap Jammer","Waboku"]);
  d.players[1].zones[0] = D.newZone(card("Jinzo",1));
  assert.deepEqual(choices(null),[]);
}

async function solemnJudgment(){
  for(const fresh of [true,false]){
    let offered=false;
    const d=duel((d,req)=>{
      assert.equal(req.type,"respond");
      assert.equal(C.name(req.link.card.no),"Mirror Force");
      assert.deepEqual(names(req.options),["Solemn Judgment"]);
      offered=true;
      return 0;
    });
    const [me,foe]=d.players;
    d.phase="main1";
    const c=card("Solemn Judgment");
    me.hand.push(c);
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="set-spell" && o.card===c));
    const judgment=me.zones[5];
    assert.equal(judgment.placedTurn,d.turn);
    if(!fresh)d.turn+=2;
    d.phase="battle";
    foe.zones[5]=D.newZone(card("Mirror Force",1),{faceUp:false,placedTurn:d.turn-1});
    d.opts.controllers[1]={choose(d,req){
      assert.deepEqual(names(req.options),["Mirror Force"]);
      return 0;
    }};
    await d.attackWith(0,me.zones[0],null);
    assert.equal(offered,!fresh);
    assert.equal(me.lp,fresh?8000:4000);
    assert.equal(foe.lp,fresh?8000:5000);
    assert.equal(me.zones[5]===judgment,fresh);
    assert.equal(foe.grave.length,1);
  }
  // A Continuous Trap's initial activation and its later effect are distinct.
  const d=duel();
  d.turnPlayer=1;
  d.players[0].zones[5]=set("Solemn Judgment");
  d.players[0].zones[5].placedTurn=d.turn-1;
  const zone=d.players[1].zones[5]=D.newZone(card("Ultimate Offering",1),{faceUp:false,placedTurn:1});
  const first=await d.activate(1,d.responses(1,null,[]).find(o=>o.zone===zone),null,null);
  assert(names(d.responses(0,null,[first])).includes("Solemn Judgment"));
  await d.resolveChain([first]);
  assert(zone.data.on);
  d.turn++;d.turnPlayer=0;
  d.players[1].hand.push(card("Kuriboh",1));
  const use=d.responses(1,null,[]).find(o=>o.zone===zone);
  assert(use);
  const link=await d.activate(1,use,null,null);
  assert(!names(d.responses(0,null,[link])).includes("Solemn Judgment"));
}

async function attackChain() {
  const d = duel((d,req) => {
    if (req.type === "zones") return 0;
    assert.equal(req.type,"respond");
    const name = req.link ? "Trap Jammer" : "Rush Recklessly";
    return req.options.findIndex(o => o.card && C.name(o.card.no) === name);
  });
  const me = d.players[0], foe = d.players[1];
  me.hand.push(card("Rush Recklessly"));
  me.zones[5] = set("Trap Jammer");
  foe.zones[5] = D.newZone(card("Mirror Force",1),{faceUp:false,placedTurn:2});
  d.opts.controllers[1] = {choose(d,req) {
    assert.equal(req.type,"respond");
    assert.deepEqual(names(req.options),["Mirror Force"]);
    return 0;
  }};
  await d.attackWith(0,me.zones[0],null);
  assert.equal(foe.lp,4300);
  assert.equal(foe.grave.length,1);
  assert.equal(me.grave.length,2);
}

async function restoredCards() {
  const d=duel(), me=d.players[0], foe=d.players[1];
  d.phase="main1";
  me.zones[5]=set("Magic Jammer");
  me.hand.push(card("Night Assailant"));
  const canJam=link=>names(d.responses(0,null,[link])).includes("Magic Jammer");
  const spell={card:card("Silver Bow and Arrow"),p:0,speed:1,spellActivation:true};
  assert(canJam(spell));
  assert(canJam({...spell,p:1}));
  assert(!canJam({...spell,spellActivation:false}));
  assert(!canJam({...spell,card:card("Trap Hole")}));

  me.zones[5]=set("Tragedy");
  const wind={card:card("Windstorm of Etaqua"),p:0};
  const enemy=foe.zones[0]=D.newZone(card("Cannon Soldier",1),{faceUp:true});
  foe.zones[1]=D.newZone(card("Perfect Machine King",1),{faceUp:true});
  foe.zones[2]=D.newZone(card("Spirit Reaper",1),{faceUp:true,defense:true});
  let windows=0;
  d.opts.controllers[0].choose=(state,r)=>{
    assert.equal(r.type,"respond");
    assert.deepEqual(names(r.options),["Tragedy"]);
    windows++;
    return r.options.findIndex(o=>o.pass);
  };
  await d.resolveChain([{...wind,resolve:D.effectOf(wind.card.no).activate.resolve,targets:[],
    data:{},prev:null}]);
  assert(enemy.defense);
  assert(!foe.zones[2].defense);
  await d.changePosition(enemy,false);
  await d.changePosition(me.zones[0],true);
  assert.equal(windows,1);

  const stolen=me.zones[1]=D.newZone(card("Granadora",1),{faceUp:true});
  const lp=[me.lp,foe.lp];
  await d.destroy(stolen,"effect");
  assert(foe.grave.includes(stolen.card));
  assert.deepEqual([me.lp,foe.lp],[lp[0],lp[1]-2000]);
}

async function attack(from) {
  const d = duel((d,req) => {
    if (req.type === "zones") return 0;
    if (req.type === "respond") return req.options.findIndex(o => o.pass);
    assert.equal(req.type,"battle");
    if (d.atkOf(d.players[0].zones[0]) === 3000)
      return req.options.findIndex(o => o.act === "activate" && o.from === from);
    return req.options.findIndex(o => d.players[0].zones[0].attacks ? o.end : o.zone === d.players[0].zones[0]);
  });
  if (from === "field") d.players[0].zones[5] = set("Rush Recklessly");
  else d.players[0].hand.push(card("Rush Recklessly"));
  await d.battlePhase(0);
  assert.equal(d.players[1].lp,4300);
  assert.equal(d.players[0].grave.length,1);
}
async function absorption() {
  for (const name of ["Relinquished", "Thousand-Eyes Restrict"]) {
    for (const faceUp of [false, true]) {
      const d = duel((_, req) => req.type === "respond" ? req.options.findIndex(o => o.pass) : 0);
      d.phase = "main1";
      const z = d.players[0].zones[0] = D.newZone(card(name));
      const target = d.players[1].zones[0] = D.newZone(card("Blue-Eyes White Dragon", 1), {faceUp, defense:true});
      const action = d.mainActions(0).find(o => o.zone === z && o.act === "ignition");
      assert(action, name);
      await d.doAction(0, action);
      const eq = d.players[0].zones.find(o => o?.equippedTo === z);
      assert.equal(eq.card, target.card);
      assert.equal(eq.faceUp, faceUp);
      assert.deepEqual([d.atkOf(z), d.defOf(z)], faceUp ? [3000, 2500] : [0, 0]);
    }
  }
}
function ritualAndRevivalRequirements() {
  const d = duel(() => 0);
  d.phase = "main1";
  const [me, them] = d.players;
  me.zones[0] = null;
  const available = name => d.mainActions(0).some(o => o.label === "Activate " + name);
  me.hand.push(card("Contract with the Abyss"), card("Relinquished"), card("Dark Magician"));
  assert(!available("Contract with the Abyss"));
  me.hand.push(card("Copycat"));
  assert(available("Contract with the Abyss"));

  me.hand.push(card("The Shallow Grave"));
  me.grave.push(card("Big Koala"));
  assert(!available("The Shallow Grave"));
  them.grave.push(card("Valkyrion the Magna Warrior", 1));
  assert(!available("The Shallow Grave"));
  them.grave.push(card("Blue-Eyes White Dragon", 1));
  assert(available("The Shallow Grave"));
}
function suppressedSpellNegation() {
  const d = duel();
  const order = d.players[0].zones[5] = D.newZone(card("Imperial Order"));
  const jinzo = d.players[1].zones[0] = D.newZone(card("Jinzo",1));
  assert.equal(d.live(order),null);
  assert(!d.negated("spell"));
  jinzo.faceUp = false;
  assert(d.negated("spell"));
  jinzo.faceUp = true;
  assert(!d.negated("spell"));
  jinzo.negated = true;
  assert(d.negated("spell"));
  d.players[1].zones[5] = D.newZone(card("Royal Decree",1));
  assert(!d.negated("spell"));
  d.players[1].zones[1] = D.newZone(card("Spell Canceller",1));
  assert(d.negated("spell"));
}
(async()=>{
  suppressedSpellNegation();
  ritualAndRevivalRequirements();
  await absorption();
  await catalog();
  await timing();
  await attackChain();
  await solemnJudgment();
  await restoredCards();
  await attack("hand");
  await attack("field");
  console.log("Battle timing, restrictions, chains and attack damage passed.");
})();
