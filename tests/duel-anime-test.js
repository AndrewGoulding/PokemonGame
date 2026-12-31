"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const file of ["data/duel-cards","data/duel-anime","game/duel-engine","game/duel-anime","game/duel","game/kame-game"])require("../"+file);
const D=DuelMonsters,N=D.numberOf,ids=YUGIOH_CARDS.anime;
assert.equal(ids.length,44);
const wallet={trunk:{}};
const win=()=>KameGame.award(wallet,{winner:0},false,()=>0.42).animeCard;
assert.equal(KameGame.award(wallet,{winner:1}).animeCard,undefined);
for(let i=0;i<3;i++)for(let j=0;j<ids.length;j++){
  const n=win();
  assert(ids.includes(n)&&D.playable(n));
  assert.equal(N(D.card.name(n)),n);
  assert.equal(KameGame.packOf(n),undefined);
  assert.equal(wallet.trunk[n]||0,i);
  DuelClub.gain(wallet,[n]);
}
assert.equal(win(),undefined);
const card=(name,p=0)=>{assert(N(name),name);return D.newCard(N(name),p);};
const controller={choose(d,r){
  if(r.type==="respond")return r.options.findIndex(o=>o.pass);
  return r.max>1?Array.from({length:r.max},(_,i)=>i):0;
}};
function setup(){
  const d=D.create({decks:[[],[]],controllers:[controller,controller],rng:()=>0});
  d.turn=2;d.phase="main1";
  const [a,b]=d.players;
  const put=(n,p=0,i=0)=>d.players[p].zones[i]=D.newZone(card(n,p),{placedTurn:1});
  async function play(n){
    const c=card(n);a.hand.push(c);
    const action=d.mainActions(0).find(o=>o.card===c&&o.act==="activate");
    assert(action,n);await d.doAction(0,action);
  }
  async function trap(n){
    const zone=put(n,0,5);zone.faceUp=false;
    const link=await d.activate(0,{from:"field",zone,card:zone.card},null,null);
    assert(link,n);await d.resolveChain([link]);
  }
  return {d,a,b,put,play,trap};
}
(async()=>{
  {
    const {d,put,play}=setup();
    const z=put("Necro Mannequin");
    await play("Negative Energy Generator");assert.equal(d.atkOf(z),1500);
    await play("Negative Energy");assert.equal(d.atkOf(z),3000);
    await play("Pump Up");assert.equal(d.atkOf(z),6000);
    d.temp=[];assert.equal(d.atkOf(z),3000);
    await play("Grave Arm");assert(!d.locate(z));
  }
  {
    const {a,b,play}=setup();
    a.hand.push(card("Ruby Dragon"));b.hand.push(card("Tom Thumb",1));
    await play("Card Exchange");assert.equal(a.hand[0].no,N("Tom Thumb"));
    assert.equal(b.hand[0].no,N("Ruby Dragon"));
    await play("Pillager");assert.equal(a.hand.length,2);assert(!b.hand.length);
  }
  {
    const {d,a,b,play,put}=setup();
    a.deck.push(...Array.from({length:4},()=>card("Ruby Dragon")));
    await play("Roll of Fate");assert.equal(a.hand.length,1);assert.equal(a.banished.length,1);
    await play("Altar of Restoration");assert.equal(a.banished.length,3);
    assert(a.hand.some(c=>c.no===N("Roll of Fate")));
    put("Forest Hunter");b.hand.push(card("Tom Thumb",1));
    await play("Giant Flood");assert(!d.monsters(0).length);assert.equal(b.grave.length,1);
    b.deck.push(card("Ruby Dragon",1),card("Tom Thumb",1));
    await play("Awakening from Beyond");assert.equal(b.hand.length,2);
  }
  {
    const {d,a,b,play,put}=setup();
    a.lp=1000;const z=put("Ruby Dragon",1);
    await play("Hyper Refresh");assert.equal(a.lp,2000);
    await play("Watch Tranquilizer");assert.equal(d.atkOf(z),1200);
    await play("Deepest Impact");assert.equal(a.lp,1000);assert.equal(b.lp,4000);assert(!d.locate(z));
    put("Ruby Dragon");a.hand.push(...Array.from({length:5},()=>card("Ruby Dragon")));
    await play("Judgment Blaster");assert.equal(a.hand.length,0);assert(!d.monsters(0).length);
  }
  {
    const {d,a,play}=setup();
    a.deck.push(card("Grappler of Landstar"));
    await play("Ice Age Panic");
    a.hand.push(card("Knight of Landstar"),card("Brigadier of Landstar"));
    await play("Landstar Forces");assert.equal(d.monsters(0).length,3);
    a.hand.push(card("Valkyrie Brunhilde"));await play("Swan Maiden");
    assert.equal(d.monsters(0).length,4);
  }
  {
    const {d,put,play}=setup();
    const z=put("Harpie Lady");
    await play("Rose Whip");assert.equal(d.atkOf(z),1600);
    const f=put("Black Skull Dragon",0,1);
    await play("Rare Metal Soul");assert.equal(d.atkOf(f),4200);
  }
  {
    const {d,a,b,trap,put}=setup();
    const z=put("Necro Mannequin");put("Ruby Dragon",1);
    await trap("Infestation");assert.equal(d.atkOf(z),400);assert.equal(a.lp,7900);assert.equal(b.lp,7900);
    await trap("Sun Shower");assert(!d.locate(z));
    a.grave.push(card("Inaba White Rabbit"));
    await trap("Ground Breaking");assert.equal(a.hand[0].no,N("Inaba White Rabbit"));
    await trap("Fearful Earthbound");await d.notify({type:"attack",p:1,attacker:b.zones[0]});
    assert.equal(b.lp,7400);
  }
  {
    const {d,trap,put}=setup();
    const e=D.effectOf(N("Ninja Smoke Ball")).activate;
    assert(!e.can(d,{p:0}));d.phase="battle";
    assert(!e.can(d,{p:0}));d.turnPlayer=1;
    assert(e.can(d,{p:0}));
    const zone=put("Ninja Smoke Ball",0,5);
    zone.faceUp=false;
    assert(d.canActivate(0,zone.card,e,{zone,event:{type:"attack",p:1}}));
    assert(!d.canActivate(0,zone.card,e,{zone,event:{type:"before-damage",damageStep:true}}));
    await trap("Ninja Smoke Ball");assert(d.flags.endBattle);
  }
  {
    const {a,b,d,put}=setup();
    const z=put("Poison Butterfly");
    await d.live(z).endPhase(d,z,0);assert.equal(a.lp,7500);
    const c=put("Armored Centipede",0,1);
    await d.live(c).onDestroyByBattle(d,c,0,z);assert.equal(d.atkOf(c),2100);
    const dragon=put("Ancient Dragon",0,2);
    put("Tom Thumb",1).defense=true;put("Ruby Dragon",1,1);
    await d.live(dragon).onDestroyByBattle(d,dragon,0,z);assert.equal(d.monsters(1).length,1);
    await d.sendToGrave(card("Rainbow Snake Eingana"),"effect");assert(!d.monsters(1).length);
    put("Silver Fang",1);await d.specialSummon(0,card("Forest Hunter"));
    assert.equal(b.banished.length,1);
  }
  {
    const {a,b,d,put}=setup();
    b.hand.push(card("Kuriboh",1));a.deck.push(card("Ashingray"));
    await D.effectOf(N("Ashingray")).flip(d,{p:0});
    assert.equal(b.hand.length,0);assert(!a.zones[0].faceUp);
    const z=put("Necro Soldier",0,1);
    a.hand.push(card("Necro Soldier"));d.turnPlayer=1;
    await d.live(z).standby(d,z,0);assert.equal(d.monsters(0).length,3);
    const red=put("Little Red Riding Hood",0,3);
    a.deck.push(card("Knight of Landstar"));await d.destroy(red,"battle");
    assert.equal(a.zones[3].card.no,N("Knight of Landstar"));
  }
  console.log("Anime cards, effects, win bonuses and duplicate limits passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
