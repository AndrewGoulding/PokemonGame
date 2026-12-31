"use strict";
const assert = require("node:assert/strict");
global.window = global;
for (const f of ["data/duel-cards","data/duel-anime","data/duel-manga","data/duel-video-games","data/duel-toei","data/duel-game-prints",
  "game/duel-engine","game/duel-anime","game/duel-manga","game/duel-video-games","game/duel","game/kame-game"]) require("../"+f);
const D = DuelMonsters, N = D.numberOf;
const ids = YUGIOH_CARDS.videoGames.concat(YUGIOH_CARDS.toei);
assert.deepEqual(ids.slice().sort((a,b)=>a-b), Array.from({length:62}, (_, i) => 2729 + i));
for (const id of ids) {
  assert.equal(N(D.card.name(id)), id);
  assert(D.playable(id) && KameGame.packOf(id));
}
assert.deepEqual(ids.filter(i => D.card.icon(i) === D.ICON.RITUAL).map(D.card.name), ["Contract of Mask"]);
for (const name of ["Puppet Ritual","Zombie Master","Curse of Tri-Horned Dragon","Gate Guardian Ritual","Ultimate Dragon",
  "Icy Snow Crystal","Gremlin"])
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
  {
    const {d,a,b,put}=setup("Soul Scissors");
    const scissors=put("Soul Scissors"), other=card("Soul Scissors");
    await d.destroy(scissors,"effect");
    assert(a.grave.includes(scissors.card));
    a.grave.push(other);
    const victim=put("Dark Magician",1);
    await d.destroy(put("King Rex"),"effect");
    const revived=d.monsters(0)[0];
    assert.equal(revived.card,scissors.card);
    assert(b.grave.includes(victim.card));
    assert(a.grave.includes(other));
    await d.toHand(revived.card);
    assert(a.banished.includes(revived.card));
    const spare=put("Ghost",1);
    await d.specialSummon(0,other);
    assert(d.locate(spare),"second copy cannot use the same effect");
  }
  {
    const {d,a,b,put}=setup("Soul Scissors");
    d.turnPlayer=1;
    d.phase="battle";
    const c=card("Soul Scissors"), attacker=put("Dark Magician",1);
    a.grave.push(c);
    await d.attackWith(1,attacker,put("King Rex"));
    assert.equal(d.monsters(0)[0].card,c);
    assert(b.grave.includes(attacker.card));
    await d.destroy(d.monsters(0)[0],"effect");
    assert(a.banished.includes(c));
  }
  {
    const {d,a,put}=setup();
    const c=card("Soulicer Crystal");
    a.hand.push(c);
    const play=act=>d.mainActions(0).find(o=>o.act===act && (o.card||o.zone?.card)===c);
    put("Dark Magician",1);
    assert(!play("hand-effect"));
    const t=put("Light Law Medium",1);
    await d.doAction(0,play("hand-effect"));
    const crystal=d.monsters(0)[0];
    assert.equal(crystal.card,c);
    await d.doAction(0,play("ignition"));
    assert(t.negated);
    assert(!play("ignition"));
    await d.destroy(crystal,"effect");
    assert(d.locate(crystal));
    await d.destroy(crystal,"battle");
    assert(a.grave.includes(c));
  }
  {
    const {d,a,b,put}=setup("Talons of Shurilane");
    const c=card("Talons of Shurilane"), fiend=put("Kuriboh");
    a.hand.push(c);
    d.turnPlayer=0;
    assert(!d.responses(0,{type:"phase"},[]).some(o=>o.card===c));
    d.turnPlayer=1;
    await d.event({type:"phase"});
    assert(a.hand.includes(fiend.card));
    const talons=d.monsters(0)[0];
    assert.equal(talons.card,c);
    const dragon=put("Blue-Eyes White Dragon",1);
    d.phase="battle";
    await d.attackWith(1,dragon,talons);
    assert(d.locate(talons) && d.locate(dragon));
    assert.equal(a.lp,7100);
    const wolf=put("Silver Fang",1);
    await d.attackWith(1,wolf,talons);
    assert(d.locate(wolf));
    d.phase="main1";
    const spell=card("Change of Heart",1);
    b.hand.push(spell);
    await d.doAction(1,d.mainActions(1).find(o=>o.card===spell && o.act==="activate"));
    assert(a.hand.includes(c) && b.grave.includes(dragon.card));
  }
  {
    const {d,a,b,put}=setup("Light Law Medium");
    d.phase="battle";
    d.turnPlayer=0;
    const attacker=put("Dark Magician"), spare=put("King Rex");
    put("Silver Fang",1);
    const medium=put("Light Law Medium",1);
    await d.addTemp(attacker,{atk:500});
    const choose=d.opts.controllers[0].choose;
    let attacks=0;
    d.opts.controllers[0].choose=(duel,r)=>{
      if(r.type==="zones" && r.max===2) return [0];
      if(r.type==="battle"){
        const end=r.options.findIndex(o=>o.end);
        if(!attacks) { assert.equal(end,-1); return 0; }
        assert(end>=0);
        return end;
      }
      if(r.type==="attack-target"){
        assert.deepEqual(r.options.map(o=>o.zone),[medium]);
        attacks++;
        return 0;
      }
      return choose(duel,r);
    };
    await d.battleActions(0);
    assert.equal(attacks,1);
    assert.equal(a.lp,6750);
    assert.equal(b.lp,8000);
    assert(d.locate(medium) && !spare.data.attackOrder);
    await d.attackWith(0,spare,medium);
    assert(b.grave.includes(medium.card));
  }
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
