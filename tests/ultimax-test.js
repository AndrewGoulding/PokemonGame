"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/ultimax");
const U=Ultimax;
const mon=Party.create("Bulbasaur",40);
mon.moves=["Tackle","Vine Whip","Growl","Solar Beam"].map(name=>({name,pp:1}));
mon.evs={atk:80};
const raw=JSON.stringify(mon);
const a=U.pokemon(mon);
const other=U.pokemon({...mon,ivs:{atk:31,spa:31,hp:31},nature:"Adamant",hyper:["spa"]});
assert.deepEqual(a,other);
assert.equal(a.str,Stats.calcStat("atk",DEX.Bulbasaur.atk,0,80,40));
assert.equal(a.trait,mon.ability);
assert.equal(a.resource,"Power Points");
assert.deepEqual(Object.keys(a.abilities),mon.moves.map(m=>m.name));
const hero=U.yakuza("Player",40);
const foe={...hero,hp:4000,maxHp:4000,str:1};
const attack={act:"attack"},defend={act:"defend"};
const skill=ability=>({act:"ability",ability});
const b=U.create([{...hero,mp:80},a],[foe],{seed:17,practice:true});
assert.equal(b.allies[0].mp,0);
assert.throws(()=>U.turn(b,[skill("Heavy Strike"),attack]),/unavailable/);
assert.equal(b.turnNo,0);
U.turn(b,[attack,skill("Growl")]);
assert.equal(b.allies[0].mp,25);
assert.equal(b.allies[1].mp,a.maxMp-a.abilities.Growl.mp);
U.turn(b,[skill("Heavy Strike"),skill("Vine Whip")]);
assert.equal(b.allies[0].mp,0);
assert.equal(b.allies[1].mp,a.maxMp-a.abilities.Growl.mp-a.abilities["Vine Whip"].mp);
assert.equal(JSON.stringify(mon),raw);
U.turn(b,[defend,{act:"run"}]);
assert.equal(b.over,"ran");
assert.throws(()=>U.create(Array(9).fill(hero),[foe]),RangeError);
// Defend applies before faster enemies move and only for this round.
const guarded=U.create([hero],[{...hero,spd:999}],{seed:14});
const exposed=U.create([hero],[{...hero,spd:999}],{seed:14});
U.turn(guarded,[defend]);
U.turn(exposed,[attack]);
assert(guarded.allies[0].hp>exposed.allies[0].hp);
assert.equal(guarded.allies[0].mp,0);
const charging=U.create([hero],[foe],{seed:9});
for(let i=0;i<6;i++)U.turn(charging,[attack]);
assert.equal(charging.allies[0].mp,100);
assert.equal(U.create(charging.allies,[foe]).allies[0].mp,0);
const weak=Array.from({length:8},(_,i)=>({...hero,hp:1,name:"Slot "+i}));
const group=U.create(weak,[{...foe,str:500}],{seed:5});
assert.equal(group.allies.length,4);
assert.equal(group.reserve.length,4);
U.turn(group,Array(4).fill(defend));
assert(group.allies.some(f=>f.name==="Slot 4"));
for(let i=0;i<25&&!group.over;i++)U.turn(group,Array(4).fill(defend));
assert.equal(group.over,"lost");
const win=U.create([hero],[{...foe,hp:1}],{seed:1});
U.turn(win,[attack]);
assert.equal(win.over,"won");
const player=Player.create("RED");
player.party=Array.from({length:6},()=>Party.create("Bulbasaur",10));
for(const m of player.party)assert(UltimaxParty.toggle(player,m));
const roster=UltimaxScreen.roster(player);
assert.equal(roster.length,7);
assert.equal(roster[0].race,"Human");
assert(!roster.some(f=>f.key==="partner"));
assert.equal(Object.keys(REALM_RACES).length,17);
const warrior=U.hero({race:"namekian"},25), dragon=U.hero({race:"dragonNamekian"},25);
assert.equal(warrior.race,"Warrior Clan Namekian");
assert.equal(dragon.race,"Dragon Clan Namekian");
assert.deepEqual(warrior.elements,["Grass"]);
assert.deepEqual(dragon.elements,["Light"]);
assert(warrior.str>dragon.str && warrior.def>dragon.def);
assert(dragon.int>warrior.int && dragon.will>warrior.will);
for(const clan of [warrior,dragon]) assert.equal(Object.values(clan.abilities)[0].element, clan.elements[0]);
for(const [race,profile] of Object.entries(REALM_RACES)){
  const saved=Player.load({...JSON.parse(Player.serialize(player)),race,body:"female",realms:{formation:["partner","player"]}}).player;
  assert.equal(saved.body,"female");
  assert.deepEqual(saved.realms.formation,["player"]);
  const unit=U.hero(saved,25);
  assert.equal(unit.race,profile.name);
  assert.notEqual(unit.resource,"Heat");
  for(const s of profile.abilities){
    const battle=U.create([unit],[foe],{seed:5});
    U.turn(battle,[{...skill(s.name),target:0}]);
    assert.equal(battle.allies[0].mp,unit.maxMp-s.mp,s.name);
    assert(battle.allies.concat(battle.foes).every(f=>Number.isFinite(f.hp)),s.name);
  }
}
player.realms.formation=roster.map(f=>f.key).reverse();
const restored=Player.load(JSON.parse(Player.serialize(player))).player;
assert.deepEqual(UltimaxScreen.roster(restored).map(f=>f.key),player.realms.formation);
let adapted=0;
for(const name of Object.keys(MOVES)){
  const unit=U.pokemon({...mon,moves:[{name}]});
  const s=unit.abilities[name];
  if(s.adapted)adapted++;
  assert(s.mp>0,name);
  const match=U.create([{...unit,mp:10000}],[foe],{seed:5});
  U.turn(match,[skill(name)]);
  for(const f of [...match.allies,...match.foes])assert(Number.isFinite(f.hp)&&Number.isFinite(f.mp),name);
}
console.log("Ultimax formation, stats, actions, saves and "+Object.keys(MOVES).length+" move conversions passed, "+adapted+" use the fallback stance");
assert.equal(adapted,0);

// Deterministic effect tests. Use a slow, low-strength opponent so the first
// command exercises the intended move even when damage varies by species.
function unit(trait,...moves){
  return {...U.pokemon({...mon,ability:trait,moves:moves.map(name=>({name}))}),spd:200,mp:1000};
}
const training={...foe,spd:1};
function practice(members,enemy=training,opts={}){
  const m=U.create(members,[enemy],{seed:42,...opts});
  m.rand=()=>.2;
  return m;
}
function play(m,ability,target=0){
  return U.turn(m,m.allies.map((f,i)=>i?defend:{...skill(ability),target}));
}
function loss(trait,move,hp=25){
  const m=practice([{...unit(trait,move),hp}]);
  play(m,move);
  return training.hp-m.foes[0].hp;
}
assert(loss("Overgrow","Vine Whip")>loss("","Vine Whip"));
assert.equal(loss("Overgrow","Vine Whip",90),loss("","Vine Whip",90));
assert(loss("Huge Power","Tackle")>loss("","Tackle"));
assert(loss("Technician","Tackle")>loss("","Tackle"));
assert(loss("Adaptability","Vine Whip")>loss("","Vine Whip"));
const intimidate=practice([unit("Intimidate")]);
assert.equal(intimidate.foes[0].boosts.str,-1);
assert.equal(practice([unit("Intimidate")],{...training,trait:"Clear Body"}).foes[0].boosts.str,0);
const staticMatch=practice([unit("Static")]);
U.turn(staticMatch,[defend]);
assert.equal(staticMatch.foes[0].status,"paralysis");
const sturdy=practice([unit("Sturdy")],{...training,str:99999});
U.turn(sturdy,[defend]);assert.equal(sturdy.allies[0].hp,1);
const water=practice([unit("","Surf")],{...training,hp:400,trait:"Water Absorb"});
play(water,"Surf");assert.equal(water.foes[0].hp,1400);
const levitate=practice([unit("","Earthquake","Gravity")],{...training,trait:"Levitate"});
play(levitate,"Earthquake");assert.equal(levitate.foes[0].hp,training.hp);
play(levitate,"Gravity");play(levitate,"Earthquake");assert(levitate.foes[0].hp<training.hp);
const speed=practice([unit("Speed Boost","Rain Dance","Electric Terrain","Tailwind")]);
play(speed,"Rain Dance");assert.equal(speed.weather,"RainDance");
play(speed,"Electric Terrain");assert.equal(speed.terrain,"ElectricTerrain");
play(speed,"Tailwind");assert.equal(speed.sides.ally.Tailwind,3);
assert.equal(speed.allies[0].boosts.spd,3);
U.turn(speed,[defend]);U.turn(speed,[defend]);assert.equal(speed.weather,"");
const screen=practice([unit("","Reflect","Substitute","Tidy Up")]);
play(screen,"Reflect");assert(screen.sides.ally.Reflect);
play(screen,"Substitute");assert(screen.allies[0].substitute>0);
play(screen,"Tidy Up");assert.equal(screen.allies[0].substitute,0);assert.equal(screen.allies[0].boosts.str,1);
const moved=practice([unit("","Power Trick","Skill Swap","Soak")],{...training,trait:"Stamina"});
const {str,def}=moved.allies[0];
play(moved,"Power Trick");assert.deepEqual([moved.allies[0].str,moved.allies[0].def],[def,str]);
play(moved,"Skill Swap");assert.equal(moved.allies[0].trait,"Stamina");
play(moved,"Soak");assert.deepEqual(moved.foes[0].types,["Water"]);
const sleep=practice([unit("","Yawn")]);
play(sleep,"Yawn");assert(!sleep.foes[0].status);
U.turn(sleep,[defend]);assert.equal(sleep.foes[0].status,"sleep");
const wish=practice([unit("","Wish")]);
wish.allies[0].hp=30;play(wish,"Wish");assert(wish.allies[0].hp<30);
U.turn(wish,[defend]);assert(wish.allies[0].hp>30);
const pass=practice([unit("","Swords Dance","Baton Pass"),hero,hero,hero,unit("Drizzle")]);
play(pass,"Swords Dance");play(pass,"Baton Pass");
assert.equal(pass.allies[0].boosts.str,2);assert.equal(pass.weather,"RainDance");
const dance=practice([unit("","Lunar Dance"),hero,hero,hero,{...a,hp:1,mp:0,status:"burn"}]);
play(dance,"Lunar Dance");assert.equal(dance.allies[0].mp,a.maxMp);
assert(!dance.allies[0].status);assert.equal(dance.reserve[0].hp,0);
const rocks=practice([unit("","Stealth Rock","Roar")],training,{bench:[a]});
play(rocks,"Stealth Rock");play(rocks,"Roar");
assert.equal(rocks.foes[0].species,"Bulbasaur");assert(rocks.foes[0].hp<a.maxHp);
const item=unit("","Trick","Recycle");
item.item="leftovers";
const exchange=practice([item]);play(exchange,"Trick");
assert.equal(exchange.foes[0].item,"leftovers");assert.equal(item.item,"leftovers");
const splash=practice([unit("","Splash")]);play(splash,"Splash");
assert.equal(splash.allies[0].boosts.def,0);assert.equal(splash.allies[0].boosts.will,0);
assert.equal(JSON.stringify(mon),raw);
console.log("Ultimax Traits, timed fields, delayed effects, reserve entries and held items passed");
const school=practice([U.pokemon(Party.create("Wishiwashi",40))]);
assert.equal(school.allies[0].species,"Wishiwashi-School");
school.allies[0].hp=Math.floor(school.allies[0].maxHp/4);
U.turn(school,[defend]);
assert.equal(school.allies[0].species,"Wishiwashi");
const reflect=practice([unit("","Thunder Wave")],{...training,trait:"Magic Bounce"});
play(reflect,"Thunder Wave");
assert.equal(reflect.allies[0].status,"paralysis");
const summon=practice([unit("","Helping Hand"),unit("","Tackle")]);
U.turn(summon,[{...skill("Helping Hand"),target:1},skill("Tackle")]);
assert(training.hp-summon.foes[0].hp>loss("","Tackle"));
const gas=practice([unit("Neutralizing Gas")],{...training,trait:"Intimidate"});
assert.equal(gas.allies[0].boosts.str,0);
const pressure=practice([unit("","Tackle")],{...training,trait:"Pressure"});
play(pressure,"Tackle");
assert.equal(pressure.allies[0].mp,999-pressure.allies[0].abilities.Tackle.mp);
const time=practice([unit("","Trick Room")]);
play(time,"Trick Room");
assert.match(U.turn(time,[attack])[0].text,/^Player /);
const nativeMoves=JSON.stringify(MOVES);
for(const trait of Object.keys(ABILITIES)){
  const f=unit(trait,"Vine Whip","Thunderbolt","Rain Dance");
  const battle=practice([f],{...training,trait});
  for(const ability of Object.keys(f.abilities)){
    if(!battle.over&&battle.allies[0].abilities[ability])play(battle,ability);
  }
  for(const actor of [...battle.allies,...battle.foes])assert(Number.isFinite(actor.hp)&&Number.isFinite(actor.mp),trait);
}
assert.equal(JSON.stringify(MOVES)===nativeMoves,true,"native move definitions changed");
console.log("All "+Object.keys(ABILITIES).length+" Trait records passed combat smoke checks");
const exchangePlaces=practice([unit("","Ally Switch"),hero]);
U.turn(exchangePlaces,[{...skill("Ally Switch"),target:1},defend]);
assert.deepEqual(exchangePlaces.allies.map(f=>f.name),["Player","Bulbasaur"]);

// Ultimax has its own matchups. Test both directions and the live damage path.
const conversions = {
  Normal:"Neutral", Fighting:"Neutral", Fire:"Fire", Water:"Water", Electric:"Electric",
  Grass:"Grass", Bug:"Grass", Ice:"Ice", Poison:"Venom", Ground:"Earth", Rock:"Earth",
  Flying:"Air", Dragon:"Air", Psychic:"Psychic", Ghost:"Dark", Dark:"Dark", Steel:"Steel", Fairy:"Light"
};
for (const [type, element] of Object.entries(conversions)) assert.equal(U.elementOf(type), element);
assert.deepEqual(new Set(U.elements), new Set(Object.values(conversions)));
for (const element of U.elements) {
  const row = U.elements.map(target => U.effectiveness(element, [target]));
  assert.equal(U.effectiveness(element, ["Neutral"]), 1);
  assert.equal(U.effectiveness("Neutral", [element]), 1);
  assert.equal(U.effectiveness(element, [element]), element === "Neutral" ? 1 : 2/3);
  assert.equal(row.filter(n => n === 1.5).length, element === "Neutral" ? 0 : 2);
  for (const target of U.elements) {
    if (element === target) continue;
    assert.equal(U.effectiveness(element, [target]) * U.effectiveness(target, [element]), 1);
  }
}
assert.deepEqual(a.elements, ["Grass","Venom"]);
assert.deepEqual(moved.foes[0].elements, ["Water"]);
assert.deepEqual(U.pokemon(Party.create("Dragonite",40)).elements, ["Air"]);
assert.deepEqual(U.pokemon(Party.create("Geodude",40)).elements, ["Earth"]);
assert.equal(U.effectiveness("Electric", ["Dragon","Flying"]), 1.5);
assert.equal(U.effectiveness("Rock", ["Rock","Ground"]), 2/3);
assert.equal(U.effectiveness("Water", ["Fire","Rock"]), 2.25);
assert.equal(U.effectiveness("Fire", ["Grass","Water"]), 1);
for (const [race, data] of Object.entries(REALM_RACES)) {
  const member = U.hero({race, name:"Test"}, 100);
  assert.deepEqual(member.elements, data.elements);
  for (const s of Object.values(member.abilities)) assert(U.elements.includes(s.element), s.name);
}
function dealt(move, types, actor = unit("", move)) {
  const battle = practice([actor], {...training,types});
  const steps = play(battle,move);
  const damage = training.hp - battle.foes[0].hp;
  assert(damage > 0, move);
  return {damage, text:steps.map(s=>s.text).join(" ")};
}
assert.equal(dealt("Tackle", ["Ghost"]).damage, dealt("Tackle", []).damage);
assert.equal(dealt("Karate Chop", ["Steel"]).damage, dealt("Karate Chop", []).damage);
assert.equal(dealt("Thunderbolt", ["Dragon","Flying"]).damage, Math.round(1.5 * dealt("Thunderbolt", []).damage));
assert.match(dealt("Sludge Bomb", ["Fairy"]).text, /1\.5×/);
assert.match(dealt("Dragon Pulse", ["Flying"]).text, /0\.67×/);
assert.match(dealt("Shell Toss", ["Electric"], U.hero({race:"koopa",name:"Test"},40)).text, /1\.5×/);
assert.equal(Damage.typeEffectiveness("Normal", ["Ghost"]), 0);
assert.equal(Damage.typeEffectiveness("Electric", ["Dragon","Flying"]), 1);
// Keep stats and random rolls identical while changing only elements.
const bolt = unit("", "Thunderbolt");
const baseBolt = dealt("Thunderbolt", [], bolt).damage;
const electric = {...bolt, types:["Electric"]};
for (const [types, factor] of [
  [[], 1], [["Water"], 1.5], [["Water","Flying"], 2.25],
  [["Electric"], 2/3], [["Ground","Psychic"], 4/9], [["Water","Ground"], 1]
]) {
  assert.equal(dealt("Thunderbolt", types, bolt).damage, Math.round(baseBolt * factor));
  assert.equal(dealt("Thunderbolt", types, electric).damage, Math.round(baseBolt * 1.25 * factor));
}
// Check every element on a realm skill, including Neutral on a typeless fighter.
for (const element of U.elements) {
  const ability = {name:"Test Strike", element, kind:"phys", target:"one", power:80, mp:0};
  const actor = {...hero, abilities:{[ability.name]:ability}};
  const hit = types => dealt(ability.name, [], {...actor, types}).damage;
  const offElement = element === "Neutral" ? ["Fire"] : [];
  const matching = element === "Neutral" ? [] : [Object.keys(conversions).find(t => conversions[t] === element)];
  assert.equal(hit(matching), Math.round(hit(offElement) * 1.25), element);
}
// A shared Ultimax element works even when the native types differ.
const pulse = unit("", "Dragon Pulse");
const basePulse = dealt("Dragon Pulse", [], pulse).damage;
for (const types of [["Flying"], ["Water","Dragon"], ["Dragon","Flying"]]) {
  assert.equal(dealt("Dragon Pulse", [], {...pulse, types}).damage, Math.round(basePulse * 1.25));
}
const koopa = U.hero({race:"koopa",name:"Test"},40);
const shell = dealt("Shell Toss", [], {...koopa, types:["Water"]}).damage;
assert.equal(dealt("Shell Toss", ["Electric"], koopa).damage, Math.round(shell * 1.875));
function basic(actor) {
  const battle = practice([actor]);
  U.turn(battle,[attack]);
  return training.hp - battle.foes[0].hp;
}
assert.equal(basic(hero), Math.round(1.25 * basic({...hero,types:["Fire"]})));
assert.equal(dealt("Thunderbolt", [], {...electric,trait:"Adaptability"}).damage, Math.round(baseBolt * 1.5));
console.log("Ultimax type conversions, element chart, live attacks and race skills passed");
