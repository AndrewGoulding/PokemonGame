"use strict";
const assert = require("node:assert/strict");
global.window = global;
require("../data/duel-cards");
require("../game/duel-engine");
const D = DuelMonsters;
const controller = { choose(d, r) {
  if (r.type === "respond") return r.options.findIndex(o => o.pass);
  return r.max > 1 ? Array.from({length:r.max}, (_,i) => i) : 0;
}};
const card = (name, p=0) => D.newCard(D.numberOf(name), p);
const zone = (name, p=0) => D.newZone(card(name,p), {faceUp:true});
async function test() {
  const toons = YUGIOH_CARDS.cards.filter(c => c && /Toon|Manga Ryu-Ran/.test(c[0]) && !["spell","trap"].includes(c[2]));
  assert.equal(toons.length,10);
  for (const [name] of toons) {
    const d = D.create({decks:[[],[]], controllers:[controller,controller]});
    d.phase = "main1";
    const [me,them] = d.players, c = card(name);
    const cost = /Blue-Eyes|Manga/.test(name) ? 2 : /Skull|Magician/.test(name) ? 1 : 0;
    me.hand.push(c);
    me.deck.push(card("Kuriboh"));
    const actions = () => d.mainActions(0).filter(a => a.card === c);
    them.zones[5] = zone("Toon World",1);
    me.zones[5] = zone("Toon World");
    me.zones[5].faceUp = false;
    assert.deepEqual(actions(),[],name);
    me.zones[5].faceUp = true;
    for (let i=0;i<cost;i++) {
      assert.deepEqual(actions(),[],name);
      me.zones[i] = zone("Kuriboh");
    }
    const description = YUGIOH_CARDS.cards[c.no][1];
    assert.doesNotMatch(description, /Cannot be Special Summoned|0 Tributes/i, name);
    if (cost) assert(description.includes(cost === 1 ? "(1 Tribute)" : "(2 Tributes)"), name);
    const copy = card(name);
    me.hand.push(copy);
    assert(await d.specialSummon(0,copy),name);
    assert(!me.normalSummoned);
    await d.destroy(d.monsters(0).find(m=>m.card===copy),"effect");
    assert(me.grave.includes(copy));
    const opts = actions();
    assert.deepEqual(opts.map(a=>[a.act,a.tributes]),[["summon",cost],["set-monster",cost]],name);
    await d.doAction(0,opts[0]);
    const z = d.monsters(0).find(m=>m.card===c), e = D.effectOf(c.no);
    assert(me.normalSummoned);
    assert.equal(me.grave.length,cost+1);
    assert(!d.canAttack(z,0),name);
    d.turn+=2;
    assert(d.canAttack(z,0),name);
    them.zones[0] = zone("Kuriboh",1);
    them.zones[1] = zone("Toon Mermaid",1);
    assert(!e.directAttack(d,z,0));
    assert(!d.canBeAttacked(them.zones[0],1,z));
    assert(d.canBeAttacked(them.zones[1],1,z));
    them.zones[1].faceUp = false;
    assert(e.directAttack(d,z,0));
    const lp = me.lp, opposingLP = them.lp;
    await d.attackWith(0,z,null);
    assert.equal(me.lp,lp,name);
    assert(them.lp<opposingLP,name);
    await d.destroy(me.zones[5],"effect");
    assert(me.grave.includes(c),name);
    assert(them.zones[1]);
    me.zones[5] = zone("Toon World");
    const revived = await d.specialSummon(0,c);
    assert(revived,name);
    assert(!d.canAttack(revived,0),name);
    await d.destroy(revived,"effect");

    const set = zone(name);
    me.zones[0] = set;
    set.faceUp = false;
    set.defense = true;
    const flip = () => d.mainActions(0).find(a => a.act==="flip-summon" && a.zone===set);
    me.zones[5].faceUp = false;
    assert(!flip(),name);
    me.zones[5].faceUp = true;
    await d.doAction(0,flip());
    assert(!d.canAttack(set,0),name);
    d.turn+=2;
    assert(d.canAttack(set,0),name);
  }
  console.log("All ten Toon monsters passed summon, tribute, targeting, attack cost and Toon World checks.");
}
test().catch(e=>{ console.error(e); process.exitCode=1; });
