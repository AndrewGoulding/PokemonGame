"use strict";
const assert = require("node:assert/strict");
global.window = global;
for (const f of ["data/duel-cards","data/duel-anime","data/duel-manga","data/duel-video-games",
  "game/duel-engine","game/duel-anime","game/duel-manga","game/duel-video-games","game/duel","game/kame-game"]) require("../"+f);
const D = DuelMonsters, N = D.numberOf;
const ids = YUGIOH_CARDS.videoGames;
assert.deepEqual(ids, Array.from({length:35}, (_, i) => 2729 + i));
for (const id of ids) {
  assert.equal(N(D.card.name(id)), id);
  assert(D.playable(id) && KameGame.packOf(id));
}
assert.deepEqual(ids.filter(i => D.card.icon(i) === D.ICON.RITUAL).map(D.card.name), ["Contract of Mask"]);
for (const name of ["Puppet Ritual","Zombie Master","Curse of Tri-Horned Dragon","Gate Guardian Ritual","Ultimate Dragon"])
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
  console.log("Video game boosters, Equip targets, attack traps, removal and Ritual Summons passed.");
})();
