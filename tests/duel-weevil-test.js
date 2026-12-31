"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/duel-cards");
require("../data/duel-anime");
require("../game/duel-engine");
require("../game/duel-anime");

const D=DuelMonsters, deck=YUGIOH_DUELISTS.weevil.deck;
const count=name=>deck.filter(n=>n===name).length;
assert.equal(deck.length,40);
for(const name of new Set(deck))assert(count(name)<=3,name);
for(const name of ["Petit Moth","Cocoon of Evolution","Great Moth"])assert.equal(count(name),3);
assert.equal(count("Perfectly Ultimate Great Moth"),0);

const card=name=>D.newCard(D.numberOf(name),1);
async function evolve(full){
  const d=D.create({decks:[[],[]],controllers:[D.ai(),D.ai()],first:1});
  const w=d.players[1];
  d.players[0].lp=50000;
  w.hand=["Petit Moth","Cocoon of Evolution","Great Moth","Larvae Moth","Hercules Beetle"].map(card);
  w.deck=["Killer Needle","Hercules Beetle","Basic Insect","Big Insect","Laser Cannon Armor"].map(card);
  const has=name=>d.monsters(1).find(z=>d.name(z.card)===name);
  for(let i=0;i<=4;i++){
    if(full&&i===4)while(d.freeMonsterZone(1)>=0)
      w.zones[d.freeMonsterZone(1)]=D.newZone(card("Kamakiriman"),{faceUp:true});
    d.turn=i*2+1;
    await d.playTurn();
    assert(!has("Larvae Moth"));
    if(i<4){
      const petit=has("Petit Moth");
      assert(petit);
      assert(!petit.attackedThisTurn);
      if(i>0)assert(petit.defense);
      assert.equal(petit.links.find(l=>l.from?.data.cocoon).from.data.turns,i);
      assert(!has("Great Moth"));
    }
  }
  assert(has("Great Moth"));
  assert(!has("Petit Moth"));
  for(const name of ["Petit Moth","Cocoon of Evolution"])assert(w.grave.some(c=>d.name(c)===name));
}
(async()=>{
  // On the summoning turn the equipped moth cannot switch to defense yet.
  const d=D.create({decks:[[],[]],controllers:[D.ai(),D.ai()],first:1});
  d.players[1].hand=["Petit Moth","Cocoon of Evolution","Great Moth","Parasite Worm"].map(card);
  d.players[1].deck=[card("Killer Needle")];
  d.players[0].deck=[D.newCard(D.numberOf("Battle Ox"),0)];
  await d.playTurn();
  d.turn++;d.turnPlayer=0;
  await d.playTurn();
  assert(d.players[0].grave.some(c=>d.name(c)==="Battle Ox"));
  assert(d.players[1].grave.some(c=>d.name(c)==="Parasite Worm"));
  assert(d.monsters(1).some(z=>d.name(z.card)==="Petit Moth"));
  await evolve(false);
  await evolve(true);
  console.log("Weevil deck, Cocoon protection and fourth-turn evolution passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
