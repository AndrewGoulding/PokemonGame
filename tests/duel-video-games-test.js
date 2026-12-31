"use strict";
const assert = require("node:assert/strict");
global.window = global;
for (const f of ["data/duel-cards","data/duel-anime","data/duel-manga","data/duel-video-games","data/duel-toei",
  "game/duel-engine","game/duel-anime","game/duel-manga","game/duel-video-games","game/duel","game/kame-game"]) require("../"+f);
const D = DuelMonsters, N = D.numberOf;
const ids = YUGIOH_CARDS.videoGames.concat(YUGIOH_CARDS.toei);
assert.deepEqual(ids, Array.from({length:58}, (_, i) => 2729 + i));
for (const id of ids) {
  assert.equal(N(D.card.name(id)), id);
  assert(D.playable(id) && KameGame.packOf(id));
}
assert.deepEqual(ids.filter(i => D.card.icon(i) === D.ICON.RITUAL).map(D.card.name), ["Contract of Mask"]);
for (const name of ["Puppet Ritual","Zombie Master","Curse of Tri-Horned Dragon","Gate Guardian Ritual","Ultimate Dragon",
  "Talons of Shurilane","Soul Scissors","Soulicer Crystal","Icy Snow Crystal","Light Law Medium","Gremlin"])
  assert(!ids.includes(N(name)));
function card(name,p=0) {
  assert(N(name),name);
  return D.newCard(N(name),p);
}
function setup(trap) {
  const ctl={choose(d,r) {
    if (r.type==="respond") {
      const index=r.options.findIndex(o=>o.card && d.name(o.card)===trap);
      return index<0 ? r.options.findIndex(o=>o.pass) : index;
    }
    return r.max>1 ? Array.from({length:r.max},(_,i)=>i) : 0;
  }};
  const d=D.create({decks:[[],[]],controllers:[ctl,ctl]});
  d.turn=3; d.phase="main1";
  const [a,b]=d.players;
  const put=(name,p=0)=>d.players[p].zones[d.freeMonsterZone(p)]=D.newZone(card(name,p),{placedTurn:1});
  const action=c=>d.mainActions(0).find(o=>o.card===c && o.act==="activate");
  async function cast(name) {
    const c=card(name);
    a.hand.push(c);
    assert(action(c),name);
    await d.doAction(0,action(c));
  }
  return {d,a,b,put,cast,action};
}
(async()=>{
  for (const [name,monster] of [["Hightide","Angler Fat Fish"],["Hightide","Southern Ocean Diabolos"],
    ["Winged Trumpeter","Legend Nymph"],["Fiend Castle","Spectre"]]) {
    const {d,put,cast,a,action}=setup();
    put("Silver Fang");
    const c=card(name);
    a.hand.push(c);
    assert(!action(c));
    a.hand.pop();
    const z=put(monster),atk=d.atkOf(z),def=d.defOf(z);
    await cast(name);
    assert.equal(d.atkOf(z),atk+500,name);
    assert.equal(d.defOf(z),def+500,name);
  }
  for (const [trap,at,above] of [["Bear Trap","Blackland Fire Dragon","Battle Ox"],["Invisible Wire","Curse of Dragon","Dark Magician"]]) {
    for (const monster of [at,above]) {
      const {d,a,b,put}=setup(trap);
      d.phase="battle";
      const attacker=put(monster);
      b.zones[5]=D.newZone(card(trap,1),{faceUp:false,placedTurn:1});
      await d.attackWith(0,attacker,null);
      assert.equal(a.grave.includes(attacker.card),monster===at,trap);
      assert.equal(b.lp,monster===at?8000:8000-D.card.atk(attacker.card.no));
    }
  }
  for (const tie of [false,true]) {
    const {put,cast,b}=setup();
    put("Blue-Eyes White Dragon");
    put("Silver Fang",1);
    const strong=put("Dark Magician",1);
    if(tie) put("Dark Magician",1);
    await cast("Beckon to Darkness");
    assert.deepEqual(b.grave,[strong.card]);
  }
  for (const [spell,monster,tribute] of [["Contract of Mask","Mask of Shine & Dark","Summoned Skull"],
    ["Contract with the Abyss","Psycho-Puppet","Dark Magician"]]) {
    const {d,a,put,action}=setup(),c=card(spell),m=card(monster);
    a.hand.push(c,m);
    assert(!action(c));
    assert(!d.mainActions(0).some(o=>o.card===m && o.act==="summon"));
    const z=put(tribute);
    assert(action(c));
    await d.doAction(0,action(c));
    assert(a.grave.includes(z.card));
    assert.equal(d.zoneOf(m).z.summonedBy,"ritual");
  }
  const {a,action}=setup(),contract=card("Contract of Mask");
  a.hand.push(contract,card("Psycho-Puppet"),card("Blue-Eyes White Dragon"));
  assert(!action(contract));
  a.hand[0]=card("Contract with the Abyss");
  assert(!action(a.hand[0]));
  {
    const {d,a,b,put}=setup();
    d.phase="battle";
    d.turnPlayer=0;
    const chimera=put("Chimera"), rex=put("King Rex",1);
    await d.attackWith(0,chimera,rex);
    assert(a.grave.includes(chimera.card));
    assert.equal(d.atkOf(rex),1400);
    assert.equal(d.defOf(rex),900);
    await d.destroy(rex,"effect");
    assert.equal(d.atkOf(put("Bloody Zombie",1)),900);
    assert.equal(d.atkOf(put("King Rex",1)),1200);
    assert.equal(d.atkOf(put("King Rex")),1200);
    await d.destroy(b.zones[0],"effect");
    assert.equal(d.atkOf(put("Hellcat",1)),500);
  }
  {
    const {d,a,b}=setup();
    const idol=a.zones[1]=D.newZone(card("Carat Idol"),{defense:true});
    const far=a.zones[4]=D.newZone(card("Ghost"));
    const enemy=b.zones[0]=D.newZone(card("Hellcat",1));
    const trap=b.zones[5]=D.newZone(card("Mirror Force",1),{faceUp:false});
    const pull=D.effectOf(idol.card.no).standby;
    d.turnPlayer=1;
    pull(d,idol,0);
    assert.equal(a.zones[4],far);
    d.turnPlayer=0;
    pull(d,idol,0);
    assert.equal(a.zones[3],far);
    assert.equal(b.zones[1],enemy);
    assert.equal(b.zones[6],trap);
    assert(!trap.faceUp);
    pull(d,idol,0);
    pull(d,idol,0);
    assert.equal(a.zones[2],far);
    assert.equal(b.zones[3],enemy);
    assert.equal(b.zones[8],trap);
  }
  for (const battle of [true,false]) {
    const {d,a,b}=setup();
    const idol=b.zones[1]=D.newZone(card("Carat Idol",1));
    const attacker=a.zones[3]=D.newZone(card("Blue-Eyes White Dragon"),{placedTurn:1});
    const adjacent=b.zones[0]=D.newZone(card("Dark Zora",1));
    const weak=a.zones[4]=D.newZone(card("King Rex"));
    const far=a.zones[0]=D.newZone(card("Dark Magician"));
    d.turnPlayer=0;
    d.phase="battle";
    if (battle) await d.attackWith(0,attacker,idol);
    else await d.destroy(idol,"effect");
    assert(b.grave.includes(idol.card));
    assert.equal(a.grave.includes(attacker.card),battle);
    assert.equal(b.grave.includes(adjacent.card),battle);
    assert(d.locate(far) && d.locate(weak));
  }
  console.log("Video game and Toei boosters, Equip targets, attack traps, removal, Ritual Summons and terrain passed.");
})();
