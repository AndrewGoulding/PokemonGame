"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const f of ["data/duel-cards","data/duel-anime","data/duel-manga","game/duel-engine","game/duel-anime","game/duel-manga","game/duel","game/kame-game","ui/kame-game"])require("../"+f);
const D=DuelMonsters,N=D.numberOf;
const ids=YUGIOH_CARDS.manga;
assert.equal(ids.length,174);
assert.deepEqual(ids.slice(74,82),[1102,1072,1103,2106,2165,2107,2108,2164]);
for(const id of ids){
  assert(D.playable(id)&&(D.card.kind(id)==="normal"||D.effectOf(id)));
  assert.equal(N(D.card.name(id)),id);
  if([2165,2624,2625].includes(id)){assert.equal(KameGame.packOf(id),undefined);continue;}
  const set=YUGIOH_SETS[KameGame.packOf(id)],i="crsux".indexOf(KameGame.rarityOf(id));
  const list=set[["common","rare","super","ultra","secret"][i]];
  let k=0;
  const pulls=DuelClub.pullPack(set,()=>++k===9?[0.5,0.5,0.15,0.04,0][i]:(list.indexOf(D.card.name(id))+.5)/list.length);
  assert(pulls.includes(D.card.name(id)),D.card.name(id));
}
function card(n,p=0){assert(N(n),n);return D.newCard(N(n),p);}
function setup(response){
  const ctl={choose(d,r){
    if(r.type==="respond"){
      const i=r.options.findIndex(o=>o.card&&d.name(o.card)===response);
      return i<0?r.options.length-1:i;
    }
    return r.max>1?Array.from({length:r.max},(_,i)=>i):0;
  }};
  const d=D.create({decks:[[],[]],controllers:[ctl,ctl],rng:()=>.25});
  d.turn=2;d.phase="main1";
  const [a,b]=d.players;
  const put=(n,p=0,i=d.freeMonsterZone(p))=>d.players[p].zones[i]=D.newZone(card(n,p),{placedTurn:1});
  async function act(n,kind="activate",f=()=>true){
    const c=card(n);a.hand.push(c);
    const o=d.mainActions(0).find(o=>o.card===c&&o.act===kind&&f(o));
    assert(o,n+" "+kind);await d.doAction(0,o);return d.zoneOf(c)?.z;
  }
  async function use(z){
    const o=d.mainActions(0).find(o=>o.zone===z&&o.act==="ignition");assert(o,d.name(z.card));await d.doAction(0,o);
  }
  return {d,a,b,put,act,use};
}
(async()=>{
  {
    const {d,a,put}=setup();
    const baboon="Green Baboon, Defender of the Forest",lp=a.lp;
    await D.H.destroyAll(d,[put(baboon),put("Silver Fang")]);
    assert.equal(a.lp,lp);
    a.grave.push(card(baboon));
    a.hand.push(card(baboon));
    d.inDamageStep=true;
    await d.destroy(put("Silver Fang"),"effect");
    d.inDamageStep=false;
    assert.equal(a.lp,lp);
    for(let i=1;i<=2;i++){
      await D.H.destroyAll(d,[put("Silver Fang"),put("Silver Fang")]);
      assert.equal(a.lp,lp-1000*i);
      assert.equal(d.monsters(0).length,i);
    }
  }
  {
    const {d,put,act,b}=setup();
    for(let i=0;i<3;i++)put("Silver Fang");
    put("Blue-Eyes White Dragon",1);
    const z=await act("The Wicked Avatar","summon");
    assert.equal(d.atkOf(z),3100);assert.equal(d.defOf(z),3100);
    b.hand.push(card("Dark Hole",1));d.turnPlayer=1;
    for(const t of [3,5,7]){d.turn=t;assert.equal(d.mainActions(1).some(o=>o.act==="activate"),t===7);}
  }
  {
    const {d,put,act,use}=setup();
    for(let i=0;i<3;i++)put("Silver Fang");
    put("Blue-Eyes White Dragon",1);
    const z=await act("The Wicked Eraser","summon");
    assert.equal(d.atkOf(z),1000);await use(z);assert.equal(d.monsters(1).length,0);
  }
  {
    const {d,put,act}=setup();
    const m=put("Silver Fang");put("Dark Magician",1);
    await act("Mist Body");await d.attackWith(1,d.monsters(1)[0],m);assert(d.locate(m));
  }
  {
    const {d,act,a}=setup();
    a.deck.push(card("Toy Box"));
    const z=await act("Toy Soldier","set-spell");
    assert(!z.faceUp);await d.destroy(z,"effect");
    assert.equal(a.zones[0].card.no,N("Toy Soldier"));assert.equal(a.hand[0].no,N("Toy Box"));
  }
  {
    const {d,a,put,use}=setup();
    const m=put("Commander Covington");
    for(const n of ["Machina Soldier","Machina Sniper","Machina Defender"])put(n);
    a.deck.push(card("Machina Force"));await use(m);
    assert.equal(d.monsters(0).length,2);const force=a.zones[1];
    assert.equal(d.atkOf(force),4600);await use(force);assert.equal(d.monsters(0).length,4);
  }
  {
    const {d,a,act}=setup();
    a.hand.push(card("Silver Fang"));a.deck.push(card("Blue-Eyes White Dragon"),card("Blue-Eyes White Dragon"));
    await act("The Melody of Awakening Dragon");assert.equal(a.hand.length,2);assert(!a.deck.length);
  }
  {
    const {d,a,put}=setup();const m=put("Necroface");
    for(const pl of d.players)for(let i=0;i<6;i++)pl.deck.push(card("Silver Fang",pl.id));
    await d.banish(m.card,"effect");assert.equal(a.banished.length,6);
    await d.summoned(0,put("Necroface"),"normal");assert.equal(a.banished.length,0);assert.equal(d.atkOf(a.zones[0]),2300);
  }
  {
    const {d,put,a}=setup();a.hand.push(card("Gorz the Emissary of Darkness"));
    await d.attackWith(1,put("Silver Fang",1),null);
    assert.equal(d.monsters(0).length,2);assert.equal(d.atkOf(a.zones[1]),1200);
  }
  {
    const {d,put,a,act}=setup();
    a.fusion.push(card("Gilti-Gearfried the Magical Steel Knight"));
    put("Puppet Pawn");put("Queen's Knight");
    await act("Polymerization");assert(a.zones[0].data.twice);
  }
  {
    const {d,put,a,act}=setup();
    a.fusion.push(card("Arcana Knight Joker"));
    for(const n of ["King's Knight","Queen's Knight","Jack's Knight"])put(n);
    await act("Polymerization");assert.equal(d.atkOf(a.zones[0]),3800);
  }
  {
    const {a,act}=setup();a.hand.push(card("Lycanthrope"),card("Dark Magician"));
    await act("Earth Chant");assert.equal(a.zones[0].card.no,N("Lycanthrope"));
  }
  {
    const {d,put,a}=setup("The Selection");
    put("The Selection",0,5).faceUp=false;put("Silver Fang");
    const z=put("Silver Fang",1);await d.summoned(1,z,"normal");assert(!d.locate(z));assert.equal(a.lp,7000);
  }
  {
    const {d,put,a}=setup("Card of Last Will");
    put("Card of Last Will",0,5).faceUp=false;
    for(let i=0;i<5;i++)a.deck.push(card("Silver Fang"));
    const m=put("Silver Fang");
    await d.withSource({p:1,card:card("Energy Drain (DM)",1)},()=>d.addTemp(m,{setAtk:0}));
    assert.equal(a.hand.length,5);
  }
  {
    const {d,act}=setup();
    const z=await act("Beast King Barbaros","summon",o=>o.tributes===0);assert.equal(d.atkOf(z),1900);
  }
  {
    const {d,a,act,put}=setup();
    a.hand.push(card("Dark Magician"));put("Silver Fang");
    await act("Angel O1","special-hand");a.normalSummoned=true;
    const o=d.mainActions(0).find(o=>o.act==="summon");assert(o);await d.doAction(0,o);
    assert.equal(a.zones[0].card.no,N("Dark Magician"));
  }
  {
    const {d,put,act,a}=setup();
    const m=put("Trap Master");m.faceUp=false;m.defense=true;
    await d.summoned(0,put("Gaap the Divine Soldier"),"special");
    assert(m.faceUp&&!m.defense);
    await d.changePosition(m,true);assert(!m.defense);
  }
  {
    const {d,put,act}=setup();
    const z=put("The Wicked Dreadroot"),victim=put("Silver Fang",1);
    assert.equal(d.atkOf(victim),600);
    await act("Divine Evolution");assert.equal(d.atkOf(z),5000);
    await d.attackWith(0,z,victim);assert(!d.locate(victim));
  }
  {
    const {d,put,act,a}=setup();
    const m=put("Silver Fang");a.grave.push(card("Mist Body"));
    await act("Arms Regeneration");assert(d.hasEquip(m,"battleProtection"));
  }
  {
    const {d,a,put,act}=setup();
    a.grave.push(card("Mist Body"),card("Mirror Barrier"));
    await act("Armament Reincarnation");assert.equal(d.monsters(0).length,2);
    assert.equal(d.spells(0).length,2);assert(d.spells(0).every(s=>!s.faceUp));
    assert.equal(await d.specialSummon(0,card("Silver Fang")),null);
  }
  {
    const {d,a,put}=setup("Level Resist Wall");
    put("Level Resist Wall",0,5).faceUp=false;
    for(let i=0;i<2;i++)a.deck.push(card("Silver Fang"));
    d.turnPlayer=1;
    await d.attackWith(1,put("Blue-Eyes White Dragon",1),put("Summoned Skull"));
    assert.equal(d.monsters(0).length,2);assert(d.monsters(0).every(z=>z.defense&&z.negated));
  }
  {
    const {d,put,act,a}=setup("Arcana Knight Joker");
    const z=put("Arcana Knight Joker");
    a.hand.push(card("Sparks"));await act("Pump Up");
    assert.equal(d.atkOf(z),3800);assert.equal(a.hand.length,0);
  }
  {
    const {d,put,a,act}=setup();
    const z=await act("Guard Mantis","special-hand");
    assert(z.defense);assert.equal(a.lp,7000);
    assert(!await d.specialSummon(0,card("Silver Fang")));
    assert(await d.specialSummon(0,card("Praying Mantis")));
  }
  {
    const {d,put,a,act}=setup();
    put("Silver Fang");put("Silver Fang",0,1);await act("Angel O7","summon");
    a.hand.push(card("Thunder Dragon"));
    assert(!d.mainActions(0).some(o=>o.act==="hand-effect"));
    const z=put("Summoner Monk",1);await d.summoned(1,z,"normal");assert(!z.defense);
  }
  {
    const {d,put,a,act}=setup();const c=card("Puppet Queen");a.hand.push(c);
    const m=card("Silver Fang",1);d.players[1].deck.push(m);
    await d.toHand(m,"search");assert(d.zoneOf(c));
  }
  {
    const {d,put,b}=setup("Deck Destruction Virus");
    const virus=put("Deck Destruction Virus",0,5);virus.faceUp=false;
    b.deck=Array.from({length:24},()=>card("Silver Fang",1));
    await d.destroy(put("Silver Fang"),"battle");
    assert(!virus.faceUp);
    await d.destroy(put("Peten the Dark Clown"),"battle");
    assert(virus.faceUp);assert.equal(b.deck.length,14);
    await d.destroy(put("Kuriboh"),"effect");assert.equal(b.deck.length,14);
    await d.destroy(put("Kuriboh"),"battle");assert.equal(b.deck.length,4);
    await d.destroy(put("Kuriboh"),"battle");assert.equal(b.grave.length,24);
  }
  {
    const {d,a}=setup("Fallout");
    a.hand.push(card("Fallout"));
    assert(!d.mainActions(0).some(o=>o.act==="activate"));
    const m=await d.specialSummon(0,card("Silver Fang"));
    assert.equal(d.atkOf(m),5200);assert.equal(d.defOf(m),4800);
    const phases=[];
    d.emit=async ev=>{if(ev.type==="phase")phases.push(ev.phase);};
    a.deck=[card("Silver Fang")];
    for(let i=0;i<5;i++){d.turn+=2;await d.playTurn();}
    assert.deepEqual(phases,Array(5).fill(["standby","end"]).flat());
    d.turn+=2;await d.beginTurn();assert.equal(a.hand.length,1);
  }
  {
    const {d,put,act,b}=setup();
    put("Dark Magician",1);
    b.deck=["Dark Magician of Chaos","Dark Magician Girl","Silver Fang"].map(n=>card(n,1));
    b.grave.push(card("Sparks",1));
    await act("Obligatory Summon");
    assert.equal(d.monsters(1).length,3);
    await d.finishTurn();
    assert.equal(b.hand.length,0);
    assert.deepEqual(b.deck.map(c=>d.name(c)),["Silver Fang"]);
    assert(d.monsters(1).every(z=>!z.negated));
  }
  {
    const {d,put,a,b}=setup();
    const rev=put("Reverse of Reverse",0,5);rev.faceUp=false;
    const ret=put("Return from the Different Dimension",1,5);ret.faceUp=false;
    const active=()=>d.mainActions(0).find(o=>o.zone===rev);
    assert(!active());
    a.banished.push(card("Silver Fang"));
    a.hand.push(card("Kuriboh"));assert(!active());a.hand.pop();
    const lp=a.lp;
    assert(active());await d.doAction(0,active());
    assert.equal(a.lp,lp/2);assert.equal(b.lp,lp);
    assert.equal(d.monsters(0).length,1);
    assert(b.grave.includes(ret.card));assert(a.grave.includes(rev.card));
  }
  {
    const {d,put,a,b}=setup();
    const rev=put("Reverse of Reverse",0,5);rev.faceUp=false;
    const spell=put("Sparks",1,5);spell.faceUp=false;
    const other=put("Kuriboh");
    assert(!d.mainActions(0).some(o=>o.zone===rev));
    await d.sendToGrave(other.card,"effect");
    const lp=b.lp;
    await d.doAction(0,d.mainActions(0).find(o=>o.zone===rev));
    assert.equal(b.lp,lp-200);assert.equal(a.lp,lp);
    assert(b.grave.includes(spell.card));
  }
  {
    const {d,put,a,b,act}=setup();
    const fang=put("Silver Fang",1),serpent=put("Aqua Serpent",1),hidden=put("Zombie",1);
    hidden.faceUp=false;hidden.defense=true;
    const revived=card("Kuriboh",1),newcomer=card("Half-Fish Man",1);
    b.grave.push(revived);b.hand.push(newcomer);
    d.turnPlayer=1;await d.beginTurn(true);
    await d.toDeck(fang.card,true);await d.sendToGrave(serpent.card,"effect");
    await d.changePosition(hidden,false);
    await d.specialSummon(1,revived);await d.specialSummon(1,newcomer);
    const back=put("Mirror Force",1,5);back.faceUp=false;
    d.turn++;d.turnPlayer=0;await d.beginTurn(true);d.phase="main1";
    await act("Deja Vu");
    assert.deepEqual(d.monsters(1).map(z=>z.card),[fang.card,serpent.card,hidden.card]);
    assert(!hidden.faceUp&&hidden.defense);assert.equal(b.zones[5],back);
    assert(b.hand.includes(newcomer)&&b.grave.includes(revived));
    assert(!b.deck.includes(fang.card)&&!b.grave.includes(serpent.card));
    const again=card("Deja Vu");a.hand.push(again);
    assert(!d.mainActions(0).some(o=>o.card===again&&o.act==="activate"));
  }
  {
    const {d,put,a,act,use}=setup();
    const ally=put("Aqua Serpent"),dragon=put("Gandora the Dragon of Destruction");
    const foe=put("Silver Fang",1);
    await act("Magic Barrier");await use(dragon);
    assert(d.locate(ally)&&!d.locate(foe));
    await act("Dark Hole");assert(d.locate(ally));
    d.turn+=2;await act("Dark Hole");assert(a.grave.includes(ally.card));
  }
  {
    const {d,put,act}=setup("Mirror Force");
    const m=put("Aqua Serpent"),other=put("Silver Fang");
    const charm=await act("Trap Charm");
    assert.equal(charm.equippedTo,m);
    const bind=put("Gravity Bind",1,5);
    assert(d.canAttack(m,0));
    const mirror=put("Mirror Force",1,6);mirror.faceUp=false;
    d.phase="battle";d.attack={attacker:m,p:0,target:null};await d.event({type:"attack",attacker:m,target:null,p:0,card:m.card});
    assert(d.locate(m)&&!d.locate(other)&&!d.locate(mirror));
    await d.destroy(charm,"effect");assert(!d.canAttack(m,0));
    await d.destroy(bind,"effect");assert(d.canAttack(m,0));
  }
  // Yu-Gi-Oh! R — exercise the actual summon, attack and response paths.
  {
    const {d,put,act}=setup();
    const a=put("Seraphim Blaster"),b=put("Seraphim Gardna"),c=put("Seraphim Saber",1);
    assert.equal(d.atkOf(a),2400);assert.equal(d.defOf(b),2600);assert.equal(d.atkOf(c),2200);
    await act("Alpha-Wave Emission");assert.equal(d.atkOf(a),2100);assert(!d.canAttack(a,0));
    await act("Vaccination");assert.equal(d.atkOf(a),2400);assert(d.canAttack(a,0));
    const m=await act("Krepaal","summon");assert(d.hasEquip(m,"vaccinated"));assert.equal(d.atkOf(m),2200);
  }
  {
    const {d,put,act,use}=setup();
    const giver=put("Lyra the Giver"),m=put("Eva Epsilon"),k=put("Kuriboh",1);
    await act("Cosmic Space");assert.equal(m.counters.life,4);
    await use(giver);assert.equal(m.counters.life,8);
    await d.finishTurn();assert(!d.locate(k));assert.equal(m.counters.life,7);
    const a=await d.specialSummon(0,card("Silver Fang"));assert.equal(a.counters.life,3);
    await d.destroy(m,"effect");assert.equal(a.counters.life,10);
    await d.destroy(d.fieldZone(0),"effect");assert.equal(a.counters.life,undefined);
  }
  {
    const {d,put,act,b}=setup();
    const jaguar=put("Speed Jaguar"),lp=b.lp;
    const z=await act("Krepaal","summon");
    await act("Medicine Eater");assert(!d.locate(jaguar));
    assert.equal(d.atkOf(z),2700);assert.equal(d.defOf(z),2200);
    await d.attackWith(0,z,null);assert.equal(b.lp,lp-5400);
  }
  {
    const {d,put,act,b}=setup();
    const m=put("Silver Fang"),j=put("Speed Jaguar"),lp=b.lp;
    const eq=await act("Synchronic Ability");
    await d.attackWith(0,m,null);assert.equal(b.lp,lp-2400);
    await d.destroy(eq,"effect");assert(!d.live(m)?.battleDamage);assert(d.live(j).battleDamage);
  }
  {
    const {d,put,act}=setup();
    const m=put("Silver Fang");
    await act("Neon Laser Blaster");assert(d.pierces(m,0));assert.equal(d.atkOf(m),1700);
    await act("Double Evolution");assert.equal(d.atkOf(m),2200);
    await act("Sacrifice of Grave Goods");
    const dragon=await act("Blue-Eyes White Dragon","summon",o=>o.goods===m);
    assert.equal(dragon.data.tributes,2);assert(!d.locate(m));
  }
  {
    const {d,put,a,b}=setup("Comparable Level");
    put("Comparable Level",0,5).faceUp=false;
    a.hand.push(card("Kuriboh"),card("Silver Fang"),card("Blue-Eyes White Dragon"));
    const lp=a.lp;await d.specialSummon(1,card("Material Bat",1));
    assert.equal(a.lp,lp/2);assert.equal(d.monsters(0).length,2);
    assert.equal(a.hand.length,1);assert.equal(b.hand.length,0);
  }
  {
    const {d,put,a}=setup("Probability Change");
    put("Probability Change",0,5).faceUp=false;
    const rolled=await D.H.die(d,0);
    assert.notEqual(rolled,2);assert.equal(a.grave.length,1);
  }
  {
    const {d,put,act,b}=setup();
    const m=put("Material Lion",1);
    await act("Teletemporate");assert(b.banished.includes(m.card));
    d.turn++;d.turnPlayer=1;d.mainPhase=async()=>"end";b.deck.push(card("Kuriboh",1));
    await d.playTurn();assert.equal(b.zones[0].card,m.card);assert.equal(b.banished.length,0);
  }
  {
    const {d,put,act,a}=setup();
    const lp=a.lp;await act("Labor Pain");
    await act("Silver Fang","summon");assert.equal(a.lp,lp-1000);
    d.players[1].lp=1000;const c=card("Material Lion",1);d.players[1].hand.push(c);
    assert(!d.mainActions(1).some(o=>o.act==="summon"&&o.card===c));
  }
  {
    const {d,put,a,b}=setup("Forced Withdrawal");
    put("Forced Withdrawal",0,5).faceUp=false;
    const m=put("Material Scorpion",1);
    const lp=a.lp;await d.attackWith(1,m,null);
    assert(b.hand.includes(m.card));assert.equal(lp,a.lp);
  }
  {
    const {d,put,act,a}=setup();
    const wall=card("Sand Fortress");a.hand.push(wall);
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="set-spell"&&o.card===wall));
    assert.equal(a.zones[10].card,wall);d.turn+=2;
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="activate"&&o.card===wall));
    const m=put("Material Lion",1),lp=a.lp;
    await d.attackWith(1,m,null);assert.equal(a.lp,lp);
    await d.attackWith(1,m,null);assert.equal(a.lp,lp-600);assert(a.grave.includes(wall));
  }
  {
    const {d,put,act}=setup();
    const m=put("Material Lion"),a=put("Material Bat",1),b=put("Material Armadillo",1);
    await act("Refracting Prism");assert.equal(d.monsters(0).length,2);
    assert.equal(d.atkOf(m),900);await d.finishTurn();
    assert.equal(d.monsters(0).length,1);assert.equal(d.atkOf(m),1800);
  }
  {
    const {d,put,act,a}=setup();
    const m=put("Material Lion");
    const eq=await act("Engine Tuner");assert.equal(d.atkOf(m),2550);
    await d.changePosition(m,true);assert(!m.defense);
    await d.destroy(m,"effect");assert(d.locate(eq));assert(!eq.equippedTo);
  }
  {
    const {d,put,act,b}=setup();
    const m=put("Mirror Force",1,5);m.faceUp=false;
    await act("Card Hexative");
    const n=put("Forced Withdrawal",1,6);n.faceUp=false;
    const attacker=put("Silver Fang");
    d.attack={p:0,attacker};const opts=d.responses(1,{type:"attack",p:0,attacker},[]);
    assert(opts.some(o=>o.zone===n));assert(!opts.some(o=>o.zone===m));
  }
  {
    const {d,put,a}=setup("Strike Back");
    const trap=put("Strike Back",0,5);trap.faceUp=false;
    const phases=[];
    d.phase="battle";d.turnPlayer=1;
    d.battleActions=async p=>{phases.push(p);await d.event({type:"battle-start",p});};
    await d.battlePhase(1);
    assert.deepEqual(phases,[1,0]);assert.equal(d.turnPlayer,1);
    assert(a.grave.includes(trap.card));assert(!d.flags.striking);
  }
  {
    const {d,put,act,a,b}=setup();
    const thief=put("Eva Abductor"),m=put("Spike Rhinoceros",1);
    a.hand.push(card("Kuriboh"));
    const action=d.mainActions(0).find(o=>o.act==="ignition"&&o.zone===thief);
    await d.doAction(0,action);assert.equal(d.controllerOf(m),0);
    await d.changePosition(thief,true);assert(m.defense);
    await d.destroy(thief,"effect");assert.equal(d.controllerOf(m),1);
  }
  {
    const {d,put,act,b}=setup();
    put("Material Bat");put("Material Scorpion");
    const c=card("Blue-Eyes White Dragon",1);b.hand.push(c);
    await act("Summon Capture");
    assert.equal(d.zoneOf(c).p,0);assert.equal(d.zoneOf(c).z.data.tributes,2);
    await d.destroy(d.zoneOf(c).z,"effect");assert(b.grave.includes(c));
  }
  {
    const {d,put,act}=setup("Theft Whip");
    const m=put("Silver Fang"),op=put("Material Lion",1);
    const e=put("Neon Laser Blaster",1,5);
    await d.equip(e,op,{atk:500});
    const t=put("Theft Whip",0,5);t.faceUp=false;
    await d.doAction(0,d.mainActions(0).find(o=>o.zone===t));
    assert.equal(d.controllerOf(e),0);assert.equal(e.equippedTo,m);
    assert.equal(d.atkOf(m),1700);assert.equal(d.atkOf(op),1800);
  }
  {
    const {d,put,a}=setup("Blood Curse");
    put("Blood Curse",0,5).faceUp=false;
    const c=card("Vampire Lady");a.deck.push(c);
    await d.destroy(put("Material Bat"),"battle");
    assert.equal(d.zoneOf(c).p,0);
  }
  {
    const {d,put,a}=setup("Take Over");
    a.hand.push(card("Take Over"),card("Material Lion"));
    await d.specialSummon(0,card("Silver Fang"));
    assert.equal(d.name(d.monsters(0)[0].card),"Material Lion");
    assert.equal(a.grave.length,2);
  }
  {
    const {d,put,a}=setup("Chronic Déjà Vu");
    put("Chronic Déjà Vu",0,5).faceUp=false;
    await d.specialSummon(1,card("Seraphim Gardna",1));
    const m=d.monsters(0)[0];assert(m.card.token);assert.equal(d.defOf(m),2300);assert.equal(d.defOf(d.monsters(1)[0]),2300);
  }
  {
    const {d,put,a}=setup("Forceful Deal");
    put("Forceful Deal",0,5).faceUp=false;
    const cost=put("Silver Fang"),lp=a.lp;
    const m=put("Material Lion",1);await d.summoned(1,m,"normal");
    assert.equal(d.controllerOf(m),0);assert.equal(a.lp,lp/2);assert(a.grave.includes(cost.card));
  }
  for(const faceUp of [true,false]){
    const {d,put,a}=setup("Holy Sacrifice");
    put("Holy Sacrifice",0,5).faceUp=false;
    const shield=put("Material Lion"),attacker=put("Silver Fang",1),lp=a.lp;
    shield.defense=true;shield.faceUp=faceUp;
    d.turnPlayer=1;d.phase="battle";
    d.battleActions=async p=>{
      await d.event({type:"battle-start",p});
      assert.equal(a.flags.absorb,shield);
      await d.damage(0,100,"effect");assert.equal(a.lp,lp-100);
      assert.equal(await d.battleDamage(0,700,attacker),0);
      if(faceUp)assert.equal(d.atkOf(shield),1100);
      assert.equal(await d.battleDamage(0,1500,attacker),400);
      assert.equal(await d.battleDamage(0,300,attacker),300);
      assert.equal(a.lp,lp-800);assert(d.locate(shield));
    };
    await d.battlePhase(1);await d.finishTurn();
    if(!faceUp)await d.flipUp(shield,"effect");
    assert.equal(d.atkOf(shield),0);assert.equal(d.defOf(shield),1500);
  }
  {
    const {d,put,a}=setup("Holy Sacrifice");
    put("Holy Sacrifice",0,5).faceUp=false;
    const shield=put("Material Lion"),attacker=put("Silver Fang",1),victim=put("Kuriboh"),lp=a.lp;
    d.turnPlayer=1;d.phase="battle";
    d.battleActions=async p=>{
      await d.event({type:"battle-start",p});
      await d.attackWith(p,attacker,victim);
      assert.equal(a.lp,lp);assert(!d.locate(victim));assert(d.locate(shield));
    };
    await d.battlePhase(1);await d.finishTurn();
    assert.equal(d.atkOf(shield),900);assert(!a.flags.absorb);
    assert.equal(await d.battleDamage(0,500,attacker),500);
    assert.equal(d.atkOf(shield),900);
  }
  {
    const {d,put,a}=setup("Shadow Guardsmen");
    put("Shadow Guardsmen",0,5).faceUp=false;
    put("Silver Fang",1);put("Material Lion",1);
    d.turnPlayer=1;d.phase="battle";
    d.battleActions=async p=>{
      await d.event({type:"battle-start",p});
      assert.equal(d.monsters(0).length,2);assert(d.monsters(0).every(m=>m.defense&&d.defOf(m)===1));
    };
    await d.battlePhase(1);assert.equal(d.monsters(0).length,0);
  }
  {
    const {d,put,a}=setup();
    const c=put("Cross Counter Trap",0,5);c.faceUp=false;
    await d.withSource({card:card("Heavy Storm",1),p:1},()=>d.destroy(c,"effect"));
    const draw=card("Jar of Greed");a.hand.push(draw);a.deck.push(card("Silver Fang"));
    await d.doAction(0,d.mainActions(0).find(o=>o.card===draw&&o.act==="activate"));
    assert.equal(a.hand.length,1);assert.equal(a.flags.crossCounter,undefined);
  }
  // Manga hits are persistent ATK losses. Neither position nor reaching zero kills a monster.
  {
    const {d,put,act}=setup();
    const mage=put("Dark Magician"),weak=put("Kuriboh",1),wall=put("Material Armadillo",1),strong=put("Material Lion",1);
    wall.defense=true;
    await act("Flames of the Archfiend");
    await d.finishTurn();
    assert.equal(d.atkOf(mage),2500);assert.equal(d.monsters(1).length,3);
    assert.deepEqual([d.atkOf(weak),d.atkOf(wall),d.defOf(wall),d.atkOf(strong)],[0,0,2000,800]);
  }
  {
    const {d,put}=setup();
    const m=put("Grenadier"),wall=put("Material Armadillo",1),weak=put("Kuriboh",1),other=put("Material Lion",1);
    wall.defense=weak.defense=true;
    await d.attackWith(0,m,wall);await d.finishTurn();
    assert.equal(d.atkOf(wall),500);assert(d.locate(weak));assert.equal(d.atkOf(weak),0);
    assert.equal(d.defOf(weak),200);assert.equal(d.atkOf(other),1300);
  }
  {
    const {d,put}=setup("Polarizing Prism");
    put("Polarizing Prism",0,5).faceUp=false;
    const m=put("Material Lion",1);
    d.turnPlayer=1;d.phase="battle";await d.attackWith(1,m,null);await d.finishTurn();
    assert(d.locate(m));assert.equal(d.atkOf(m),0);
  }
  {
    const {d,put}=setup("Power Collapse");
    put("Power Collapse",0,5).faceUp=false;
    const m=put("Blue-Eyes White Dragon"),wall=put("Material Armadillo",1),other=put("Material Bat",1);
    wall.defense=other.defense=true;
    d.phase="battle";await d.attackWith(0,m,wall);await d.finishTurn();
    assert(d.locate(other));assert.equal(d.atkOf(other),200);assert.equal(d.defOf(other),1700);
  }
  for(const [name,hides] of [["Grenadier",true],["Leprechaun",true],["Material Bat",false],["Silver Fang",true],["Blue-Eyes White Dragon",false]]){
    const {d,put,act}=setup();
    const m=put(name),att=put("Blue-Eyes White Dragon",1);
    await act("Deep Forest");d.turnPlayer=1;d.phase="battle";
    await d.attackWith(1,att,m);assert.equal(!!d.locate(m),hides,name);
  }
  // An earlier attack reaction can remove the target before Deep Forest checks its stats.
  {
    const {d,put,act}=setup();
    const m=put("Arsenal Bug"),att=put("Blue-Eyes White Dragon",1);
    await act("Deep Forest");
    await d.toHand(m.card);
    d.attack={attacker:att,target:m,p:1,negated:false};
    await d.notify({type:"attack",attacker:att,target:m,p:1,card:att.card});
    assert(!d.attack.negated);
  }
  // A Virus can still hit an unprotected monster next to the vaccinated host.
  const viruses=["Tribe-Infecting Virus","Crush Card Virus","Virus Cannon","Deck Devastation Virus","Doom Virus Dragon","Deck Destruction Virus"];
  assert.deepEqual(YUGIOH_CARDS.cards.filter(c=>c&&/virus/i.test(c[0])).map(c=>c[0]).sort(),viruses.slice().sort());
  for(const name of viruses){
    const {d,put,act,a}=setup();
    const low=name==="Deck Devastation Virus";
    const creature=low?"Kuriboh":"Blue-Eyes White Dragon";
    const safe=put(creature),exposed=put(creature);
    const vaccine=await act("Vaccination");
    const hand=card(creature);a.hand.push(hand);
    a.deck.push(card("Dark Hole"),card("Monster Reborn"),card(creature));
    const link={card:card(name,1),p:1,data:{n:2},event:{type:"battle-destroyed",destroyedAtk:500,card:card("Peten the Dark Clown")}};
    const e=D.effectOf(N(name));
    const resolve=async()=>{
      if(name==="Doom Virus Dragon")await e.onSummon(d,put(name,1),1,"special");
      else if(e.ignition)await e.ignition.resolve(d,link);
      else await e.activate.resolve(d,link);
    };
    await resolve();
    assert(d.locate(safe),name);assert(a.hand.includes(hand),name);assert.equal(a.deck.length,3,name);
    assert(!a.flags.virusThrough&&!a.flags.x5Virus);
    if(!["Virus Cannon","Deck Destruction Virus"].includes(name))assert(!d.locate(exposed),name);
    await d.destroy(vaccine,"effect");await resolve();
    if(["Virus Cannon","Deck Destruction Virus"].includes(name))assert(a.deck.length<3,name);
    else assert(!d.locate(safe),name);
  }
  for(const name of ["Deck Devastation Virus","Doom Virus Dragon"]){
    const {d,put,act,a}=setup();
    put("Silver Fang");const eq=await act("Vaccination");
    const doom=name==="Doom Virus Dragon";
    if(doom)a.flags.virusThrough=d.turn+3;else a.flags.x5Virus={by:1,until:d.turn+3};
    const creature=doom?"Dark Magician":"Kuriboh";
    a.deck.push(card(creature),card(creature));await d.drawCards(0,1);
    assert.equal(a.hand.length,1,name);await d.destroy(eq,"effect");await d.drawCards(0,1);
    assert.equal(a.hand.length,1,name);
  }
  // Copy field abilities, including activated effects, summon triggers and stat recalculation.
  {
    const {d,put,act,b}=setup();
    const original=put("Speed Jaguar");for(let i=0;i<3;i++)put("Material Lion",1);
    await act("Refracting Prism");
    assert.equal(d.monsters(0).length,3);
    for(const z of d.monsters(0)){
      assert(d.live(z).battleDamage);assert.equal(d.atkOf(z),333);
      const lp=b.lp;await d.attackWith(0,z,null);assert.equal(lp-b.lp,666);
    }
    await d.finishTurn();assert.deepEqual(d.monsters(0),[original]);
  }
  {
    const {d,put,act}=setup();
    put("Seraphim Gardna");put("Seraphim Saber",1);put("Seraphim Blaster",1);
    await act("Refracting Prism");
    for(const z of d.monsters(0))assert.equal(d.defOf(z),1300);
  }
  {
    const {d,put,act}=setup();
    put("Jinzo");put("Material Lion",1);put("Material Bat",1);
    await act("Refracting Prism");await d.destroy(d.monsters(0)[0],"effect");
    assert(d.stopped("trap",1));assert(d.negated("trap"));
    await d.finishTurn();assert(!d.stopped("trap",1));
  }
  {
    const {d,put,use,a}=setup("Chronic Déjà Vu");
    put("Chronic Déjà Vu",0,5).faceUp=false;
    await d.specialSummon(1,card("Exiled Force",1));
    const m=d.monsters(0)[0];await use(m);
    assert(!d.locate(m));assert(!a.grave.includes(m.card));assert.equal(d.monsters(1).length,0);
  }
  {
    const {d,put}=setup("Chronic Déjà Vu");
    put("Chronic Déjà Vu",0,5).faceUp=false;
    await d.specialSummon(1,card("Dark Jeroid",1));
    assert.equal(d.atkOf(d.monsters(0)[0]),0);
  }
  // Tokens vanish. Only the real cards can satisfy a sent-to-Graveyard condition.
  for(const name of ["Sangan","Witch of the Black Forest","Mystic Tomato","Pyramid Turtle","Newdoria"]){
    const {d,put,act,a}=setup();
    const real=put(name),enemy=put("Material Lion",1);put("Material Bat",1);
    a.deck.push(card(name==="Pyramid Turtle"?"Dragon Zombie":"Kuriboh"));
    await act("Refracting Prism");const copy=d.monsters(0)[1];
    await d.destroy(copy,"battle",enemy);
    assert(!a.grave.includes(copy.card));assert.equal(a.deck.length,1,name);assert(d.locate(enemy));
    await d.destroy(real,"battle",enemy);
    assert(a.grave.includes(real.card));
    if(name==="Newdoria")assert(!d.locate(enemy));else assert.equal(a.deck.length,0,name);
  }
  for(const restriction of ["noSpecialSummon","noSpecialTurn","Jowgen the Spiritualist"]){
    const {d,put,a}=setup();
    const m=put("Material Lion");put("Material Bat",1);put("Material Armadillo",1);
    if(restriction==="Jowgen the Spiritualist")put(restriction,1);
    else a.flags[restriction]=restriction==="noSpecialTurn"?d.turn:true;
    a.hand.push(card("Refracting Prism"));
    assert(!d.mainActions(0).some(o=>o.act==="activate"&&o.card===a.hand[0]));
    assert.equal(d.atkOf(m),1800);
  }
  // Summoning a Token is not a proper Fusion or Ritual Summon of the source.
  for(const name of ["Doom Virus Dragon","Black Luster Soldier","The Wicked Eraser"]){
    const {d,put,act,a}=setup();
    const real=put(name);put("Material Lion",1);put("Material Bat",1);
    await act("Refracting Prism");const copy=d.monsters(0)[1];
    assert(copy.card.token&&!copy.card.proper);
    await d.sendToGrave(real.card,"effect");assert(!await d.specialSummon(0,real.card),name);
    assert(a.grave.includes(real.card));assert(!a.grave.includes(copy.card));
  }
  // Inherited field text expires when its host leaves. The original keeps its
  // own Graveyard trigger and the recipient keeps its own revival conditions.
  {
    const {d,put,act,a}=setup();
    put("Sangan");a.deck.push(card("Kuriboh"),card("Silver Fang"));
    const m=await act("Krepaal","summon");
    assert.equal(a.deck.length,1);
    await act("Medicine Eater");d.turn++;
    await d.destroy(m,"effect");assert.equal(a.deck.length,1);
    const revived=await d.specialSummon(0,m.card);assert(revived);
    assert(!revived.data.medicine);assert.equal(d.atkOf(revived),2200);
  }
  {
    const {d,put,act}=setup();
    put("Jinzo");const m=await act("Krepaal","summon");await act("Medicine Eater");
    assert(!d.negated("spell"));
    assert(d.stopped("trap",1));assert(d.negated("trap"));
    await d.destroy(m,"effect");assert(!d.negated("trap"));
  }
  {
    const {d,put,act}=setup();
    const host=put("Mechanicalchaser"),source=put("Jinzo");
    const eq=await act("Synchronic Ability");await d.destroy(source,"effect");
    assert(d.stopped("trap",1));assert(d.negated("trap"));
    await d.destroy(eq,"effect");assert(!d.negated("trap"));assert(d.locate(host));
  }
  {
    const {d,put,act,a}=setup();
    const host=put("Kuriboh"),source=put("The Wicked Eraser");
    await act("Synchronic Ability");assert(d.live(host).noSpecial);
    await d.sendToGrave(host.card,"effect");await d.sendToGrave(source.card,"effect");
    assert(!await d.specialSummon(0,source.card));
    const revived=await d.specialSummon(0,host.card);assert(revived);
    assert(!d.live(revived)?.noSpecial);
  }
  // Exercise the inventory entry point, including a duplicate request during a skip.
  {
    const r={area:"duel",exp:999999,packs:{},trunk:{},decks:[{main:[],side:[]}],deckSlot:0};
    let open,received=0,closed=0;
    global.TrunkScreen={open:opts=>{open=opts.openPack;}};
    global.CardShop={setup(){},opening:async(k,cards)=>assert.equal(cards.length,891),results:async o=>{
      received+=o.cards.reduce((sum,x)=>sum+x.count,0);
    },close(){closed++;}};
    await KameScreen.trunk(r);
    for(const key of KameGame.PACK_SETS){
      r.packs[key]=198;await Promise.all([open(key,99),open(key,99)]);assert.equal(r.packs[key],99);
    }
    assert.equal(received,9*891);assert.equal(closed,9);assert.equal(Object.values(r.trunk).reduce((s,n)=>s+n,0),received);
  }
  console.log("Manga catalog, summon and effect interactions, and 99-pack inventory checks passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
