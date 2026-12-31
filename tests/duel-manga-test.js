"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const f of ["data/duel-cards","data/duel-anime","data/duel-manga","game/duel-engine","game/duel-anime","game/duel-manga","game/duel","game/kame-game","ui/kame-game"])require("../"+f);
const D=DuelMonsters,N=D.numberOf;
const ids=YUGIOH_CARDS.manga;
assert.equal(ids.length,93);
assert.deepEqual(ids.slice(74,82),[1102,1072,1103,2106,2165,2107,2108,2164]);
for(const id of ids){
  assert(D.playable(id)&&(D.card.kind(id)==="normal"||D.effectOf(id))&&KameGame.packOf(id));
  assert.equal(N(D.card.name(id)),id);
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
