"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const file of ["data/duel-cards","data/duel-anime","data/duel-skill-list","game/duel-engine","game/duel-anime","game/duel","game/kame-game"])require("../"+file);
const D=DuelMonsters,N=D.numberOf,ids=YUGIOH_CARDS.anime;
assert.equal(ids.length,255);
{
  const saved={trunk:{2415:1,2416:2,2417:1,2521:1}};
  DuelClub.restore(saved,{decks:[{main:[2415,2416,2521],side:[2416,2417]}]});
  assert.deepEqual(saved.trunk,{2415:1,2417:1});
  assert.deepEqual(saved.decks[0].main,[2415]);
  assert.deepEqual(saved.decks[0].side,[2417]);
}
const tracker=require("node:fs").readFileSync(__dirname+"/../docs/duel-anime.csv","utf8");
const playable=[...tracker.matchAll(/^(\d+),.*?,Playable,/gm)].map(m=>Number(m[1]));
assert.deepEqual(playable.sort((a,b)=>a-b),Array.from(ids));
for(const student of [true,false]){
  const wallet={trunk:{}};
  const reward=KameGame.award(wallet,{winner:0},student,()=>0);
  assert(!("animeCard" in reward));
  assert.equal(reward.exp,student?60:100);
  assert.equal(wallet.packTokens,1);
  assert.deepEqual(wallet.trunk,{});
}
for(const n of ids){
  assert(D.playable(n));
  assert.equal(N(D.card.name(n)),n);
  const key=KameGame.packOf(n),rank="crsux".indexOf(KameGame.rarityOf(n));
  const list=YUGIOH_SETS[key][["common","rare","super","ultra","secret"][rank]];
  const index=list.indexOf(D.card.name(n));
  assert(index>=0);
  const buyer={area:"duel",exp:999999,trunk:{},packs:{[key]:1}};
  let call=0;
  const pulls=KameGame.open(buyer,key,1,()=>++call===9?[.5,.5,.15,.04,0][rank]:(index+.5)/list.length);
  assert(pulls.some(c=>c.no===n),D.card.name(n));
}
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
    // The triggered spell must pass its target through normal effect resolution.
    const {d,b,put}=setup();
    const penguin=put("Penguin Soldier"),sword=put("Penguin Sword",0,5);
    const target=put("Silver Fang",1);
    d.equip(sword,penguin,{atk:800});
    await d.live(sword).onEvent(d,sword,0,{type:"battle-damage",p:1,dealer:penguin});
    assert(b.hand.includes(target.card));
  }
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
    const snake=card("Rainbow Snake Eingana");a.hand.push(snake);
    await d.discard(0,snake,"cost");assert(!d.monsters(1).length);
    const milled=card("Rainbow Snake Eingana");a.deck.push(milled);put("Silver Fang",1);
    await d.sendToGrave(milled,"effect");assert(!d.monsters(1).length);
    put("Silver Fang",1);
    await d.sendToGrave(put("Rainbow Snake Eingana",0,2).card,"effect");assert(!d.monsters(1).length);
    put("Silver Fang",1);await d.specialSummon(0,card("Forest Hunter"));
    assert.equal(b.banished.length,1);
  }
  {
    const {a,b,d,put}=setup();
    b.hand.push(card("Kuriboh",1));a.deck.push(card("Ashingray"));
    const ash=put("Ashingray");ash.faceUp=false;
    await d.flipUp(ash,"flip-summon");
    assert.equal(b.hand.length,0);assert.equal(a.deck.length,1);
    await d.destroy(ash,"battle");
    assert.equal(b.hand.length,0);assert(!a.zones[0].faceUp);
    const z=put("Necro Soldier",0,1);
    a.hand.push(card("Necro Soldier"));d.turnPlayer=1;
    await d.live(z).standby(d,z,0);assert.equal(d.monsters(0).length,3);
    const red=put("Little Red Riding Hood",0,3);
    a.deck.push(card("Knight of Landstar"));await d.destroy(red,"battle");
    assert.equal(a.zones[3].card.no,N("Knight of Landstar"));
  }
  // Full response windows (including the Damage Step), with an opposing
  // attacker and one selected reaction instead of resolving traps by hand.
  function react(n,fromGrave=false){
    const state=setup(),{d,a,put}=state;
    d.turnPlayer=1;d.phase="battle";
    if(fromGrave)a.grave.push(card(n));
    else put(n,0,5).faceUp=false;
    d.opts.controllers[0]={choose(d,r){
      if(r.type==="respond"){
        const i=r.options.findIndex(o=>o.card?.no===N(n));
        if(i>=0)return i;
      }
      return controller.choose(d,r);
    }};
    return state;
  }
  {
    const {d,put,trap}=setup();
    const z=put("KC-1 Crayton");
    await trap("Tank Corps");
    assert.equal(d.atkOf(z),3000);
    const tanks=d.monsters(0).slice(1);
    assert.equal(tanks.length,3);
    assert(tanks.every(t=>t.card.token&&t.defense&&t.data.noTributeSummon));
    await d.destroy(tanks[0],"battle");assert.equal(d.atkOf(z),2500);
  }
  {
    const {a,d,play}=setup();
    await play("Shield Wall");assert.equal(d.monsters(0).length,4);
    const z=a.zones[0];await d.changePosition(z,false);
    assert(!d.locate(z));assert(!a.grave.some(c=>c.token));
  }
  {
    const {a,d,put,play}=setup();
    const z=put("Tom Thumb");
    a.hand.push(card("Ruby Dragon"));
    await play("Toy Robot Box");
    assert(!d.canBeAttacked(z,0));
    assert(!d.canAttack(a.zones[1],0));
    assert(d.canBeAttacked(a.zones[1],0));
    a.deck.push(card("Air Fortress Ziggurat"));
    await play("Sky Union");
    const boss=d.monsters(0).find(t=>t.card.no===N("Air Fortress Ziggurat"));
    assert(boss);
    await d.live(boss).endPhase(d,boss,0);
    assert.equal(d.monsters(0).length,3);
  }
  {
    const {d,put,play,a}=setup();
    const wall=put("Necro Wall");put("Necro Mannequin",0,1);
    await d.live(wall).endPhase(d,wall,0);
    assert.equal(a.zones[2].card.token.name,"Necro Wall Token");
    a.hand.push(card("Aeris"));
    await play("Bronze Knights");assert.equal(a.zones[3].card.token.name,"Bronze Knight Token");
  }
  {
    const {d,put,play,a}=setup();
    put("Pheromone Wasp");
    await play("Cell Division");assert.equal(a.zones[1].card.token.atk,800);
    assert.equal(a.zones[1].card.no,0);
    assert.equal(a.zones[1].card.token.artNo,D.numberOf("Pheromone Wasp"));
    put("Dark Magician Girl",0,2);
    await play("Magical Pigeon");assert.equal(d.monsters(0).length,4);
    await D.returnPigeons(d,0);assert.equal(d.monsters(0).length,3);
    assert.equal(a.zones[2].card.no,N("Dark Magician Girl"));
  }
  {
    const {d,a,put,play}=setup();
    a.hand.push(card("Globerman"));assert(!d.mainActions(0).some(o=>o.card===a.hand[0]&&o.act==="summon"));
    assert(!await d.specialSummon(0,a.hand[0]));
    put("Tom Thumb");await play("Giant's Training");
    assert.equal(a.zones[0].card.no,N("Globerman"));
    a.grave.push(card("Trap Hole"));a.hand.push(card("Dark Hole"));
    await play("Goddess Erda's Guidance");assert.equal(a.zones[6].card.no,N("Trap Hole"));
    assert(!a.zones[6].faceUp);assert.equal(a.zones[6].placedTurn,d.turn);
  }
  {
    const {d,a,put,play}=setup();
    a.grave.push(card("KC-1 Crayton"),card("Knight of Landstar"));
    await play("Junk Dealer");assert.equal(d.atkOf(a.zones[0]),750);
    assert(!d.canAttack(a.zones[0],0));assert.equal(d.tributable(0).length,2);
    const high=card("Dark Magician");a.hand.push(high);
    assert(!d.mainActions(0).some(o=>o.card===high&&o.act==="summon"));
    d.turn++;
    assert(d.canAttack(a.zones[0],0));assert.equal(d.tributable(0).length,2);
    const angel=put("Command Angel",0,2);assert.equal(d.atkOf(angel),1600);
    assert(!d.canBeAttacked(angel,0));
  }
  {
    const {d,put}=setup();
    d.phase="battle";d.turnPlayer=1;
    put("Narrow Corridor",0,5);
    const first=put("Ruby Dragon",1),second=put("Ruby Dragon",1,1),third=put("Ruby Dragon",1,2);
    await d.attackWith(1,first,null);
    await d.sendToGrave(first.card,"destroy");
    assert(d.canAttack(second,1));
    await d.attackWith(1,second,null);
    assert(!d.canAttack(third,1));
    d.turn+=2;
    assert(d.canAttack(third,1));
  }
  for(const [n,lp] of [["Reduction Barrier",7700],["Dark Wall of Wind",8000],["Command Silencer",8000],
    ["Contagion of Madness",5000],["Wotan's Judgment",8000],["Rescuer from the Grave",8000]]){
    const {d,a,b,put}=react(n,n==="Rescuer from the Grave");
    a.deck.push(card("Ruby Dragon"));a.hand.push(card("Dark Hole"));
    a.grave.push(...Array.from({length:4},()=>card("Tom Thumb")));
    await d.attackWith(1,put("Blue-Eyes White Dragon",1),null);
    assert.equal(a.lp,lp,n);
    if(n==="Contagion of Madness")assert.equal(b.lp,6500);
    if(n==="Rescuer from the Grave")assert.equal(a.banished.length,5);
    if(n==="Command Silencer")assert.equal(a.hand.length,2);
    if(n==="Wotan's Judgment")assert.equal(a.deck[0].no,N("Dark Hole"));
  }
  {
    const {d,a,put}=react("Aura Armor");a.lp=1800;
    await d.attackWith(1,put("Ruby Dragon",1),null);
    assert.equal(a.lp,900);assert.equal(d.atkOf(a.zones[0]),900);
    await d.heal(0,400);assert.equal(d.defOf(a.zones[0]),1300);
  }
  {
    const {d,a,put}=react("Attack Guidance Barrier");
    const t=put("Ancient Giant");t.defense=true;
    await d.attackWith(1,put("Ruby Dragon",1),put("Tom Thumb",0,1));
    assert(d.flags.endBattle);assert.equal(a.lp,8000);assert.equal(d.defOf(t),1700);
  }
  {
    const {d,a,put}=react("Wish of Final Effort");
    await d.attackWith(1,put("Ruby Dragon",1),put("Aeris"));
    await d.destroy(a.zones[0],"effect");
    assert.equal(a.lp,9800);
  }
  {
    const {d,a,put}=react("Rebirth Tablet");
    await d.attackWith(1,put("Ruby Dragon",1),put("Tom Thumb"));
    assert.equal(a.zones[0]?.card.no,N("Tom Thumb"));
  }
  {
    const {d,a,b,put}=setup();
    const att=put("Blue-Eyes White Dragon");
    await d.attackWith(0,att,put("Last Tusk Mammoth",1));
    assert.equal(a.lp,5800);assert.equal(b.lp,5800);
    a.deck.push(...Array.from({length:8},()=>card("Ruby Dragon")));
    await d.attackWith(0,att,put("Necro Jar",1));assert.equal(a.deck.length,2);
    assert.equal(a.lp,5800);
  }
  {
    const {d,a,put,play}=setup();
    const t=put("Ruby Dragon",1);
    a.deck.push(card("Silver Fang"));await play("Energy Drain (DM)");
    assert.notEqual(N("Energy Drain"),N("Energy Drain (DM)"));
    assert.equal(d.atkOf(t),0);assert.equal(a.hand.length,1);
    await play("Card Guard");assert(!await d.destroy(put("Tom Thumb"),"effect"));
    d.turn++;assert(await d.destroy(a.zones[0],"battle"));
  }
  {
    const {d,put,a,b}=react("Parasite Worm");
    put("Silver Fang",1,1);
    await d.attackWith(1,put("Ruby Dragon",1),null);
    assert.equal(d.monsters(1).length,0);assert.equal(b.lp,5200);assert.equal(a.lp,8000);
  }
  {
    const {d,a,put}=react("Energy Drain (DM)");
    const attacker=put("Ruby Dragon",1);
    a.deck.push(card("Glassman"));
    await d.attackWith(1,attacker,null);
    assert.equal(a.lp,8000);assert.equal(d.atkOf(attacker),0);assert.equal(a.hand.length,1);
  }
  {
    const {d,put}=setup();
    const ice=put("Defender Iceberg"),att=put("Silver Fang",1);
    ice.defense=true;
    assert(!d.canBeAttacked(put("7 Colored Fish",0,1),0,att));
    assert(!d.canBeAttacked(put("Sea Serpent Warrior of Darkness",1,1),1,ice));
    assert(d.canBeAttacked(ice,0,att));
    await d.attackWith(1,att,ice);
    assert(!d.log.some(e=>e.type==="damage-calc"));
    await d.attackWith(1,put("Blue-Eyes White Dragon",1,2),ice);assert(!d.locate(ice));
  }
  {
    const {d,put,play}=setup();
    const fusion=put("Kamionwizard");
    await play("Leading Question");
    const values=[];
    d.opts.onEvent=(d,e)=>{if(e.type==="attack")values.push(d.atkOf(fusion));};
    for(let i=0;i<2;i++){
      const target=put("Ruby Dragon",1);
      await d.attackWith(0,fusion,target);
      assert(!d.locate(target));assert.equal(d.atkOf(fusion),1300);
    }
    await d.attackWith(0,fusion,null);
    assert.deepEqual(values,[2100,2100,1300]);
  }
  {
    const {d,put}=react("Harpie Lady Sparrow Formation");
    const target=put("Harpie Lady");put("Cyber Harpie Lady",0,1);
    await d.attackWith(1,put("Blue-Eyes White Dragon",1),target);
    assert(d.locate(target));assert(!d.log.some(e=>e.type==="damage-calc"));
  }
  {
    const {d,put}=react("Jurassic Heart");
    d.phase="main1";
    const target=put("Gilasaurus",1);
    const link={p:0,card:card("Trap Hole"),targets:[target],speed:2,resolve:()=>assert.fail("Trap resolved")};
    await d.buildChain([link],null);
    assert(link.negated);
  }
  {
    const {d,a,put,play}=setup();
    put("Giga-Tech Wolf");
    for(let i=1;i<5;i++)put("Silver Fang",0,i);
    a.grave.push(card("Cannon Soldier"));a.fusion.push(card("Labyrinth Tank"));
    await play("Recycling Plant");
    assert.equal(a.banished.length,2);assert.equal(d.name(a.zones[0].card),"Labyrinth Tank");
  }
  {
    const {d,put,a}=react("Soul Shield");
    const target=put("Silver Fang");
    await d.attackWith(1,put("Ruby Dragon",1),target);
    assert(d.locate(target));assert.equal(a.lp,4000);assert(d.flags.endBattle);
  }
  {
    const {d,a,put}=react("Eye of Ujat");
    const attacker=put("Ruby Dragon",1);
    await d.attackWith(1,attacker,null);
    assert.equal(d.controllerOf(attacker),0);assert.equal(a.lp,8000);assert.equal(attacker.data.returnAtEnd.to,1);
  }
  {
    const {d,put,a}=react("Magician's Selection");
    const mage=put("Dark Magician"),small=put("Tom Thumb",1,1);
    await d.attackWith(1,put("Blue-Eyes White Dragon",1),mage);
    assert(!d.locate(small));assert(d.locate(mage));assert.equal(a.lp,8000);
  }
  {
    const {d,put,a}=react("Vessel of Illusion");
    await d.destroy(put("Inaba White Rabbit"),"effect");
    assert.equal(a.zones[0].card.token.name,"Spirit Token");assert.equal(d.atkOf(a.zones[0]),700);
  }
  {
    const {d,put,a}=setup();
    const target=put("Silver Fang"),block=put("Blocken",0,1);
    a.deck.push(card("Lengard"));
    await d.attackWith(1,put("Ruby Dragon",1),target);
    assert(d.locate(target));assert(!d.locate(block));assert.equal(a.lp,6500);
    assert(d.monsters(0).some(z=>z.card.no===N("Lengard")));
    await d.attackWith(1,put("Ruby Dragon",1,1),target);
    assert.equal(a.lp,6500);assert.equal(d.monsters(0).length,0);
  }
  {
    const {d,a,b,play,trap,put}=setup();
    b.hand.push(card("Blue-Eyes White Dragon",1));
    await trap("Prophecy");assert.equal(a.hand[0].owner,1);
    const z=put("Silver Fang",1);z.defense=true;z.faceUp=false;
    await play("Negate Defense");assert(z.faceUp&&z.data.positionLocked&&!z.defense);
    await play("Beckon to the Dark");assert(!d.locate(z));
    assert(b.grave.includes(z.card));assert.equal(N("Spider Web"),0);assert(!D.playable(2416));
  }
  {
    const {d,put,a,play}=setup();
    const z=put("Silver Fang");
    a.deck.push(card("Ruby Dragon"),card("Blue-Eyes White Dragon"));
    await play("Flying Dragon Whirl");assert.equal(d.atkOf(z),1800);assert.equal(a.deck.length,0);
    a.hand.push(card("Tom Thumb"));
    await play("Spiritualistic Medium");assert.equal(d.atkOf(z),2300);assert.equal(a.hand.length,0);
  }
  {
    const {d,a,b,play,put}=setup();
    const draws=[],emit=d.emit.bind(d);
    d.emit=async e=>{if(e.type==="draw")draws.push(e.card);await emit(e);};
    a.deck.push(card("Ruby Dragon"),card("Dark Hole"));await play("Arduous Decision");
    assert.equal(draws.length,2);assert.equal(a.zones[0].card,draws[0]);assert(a.grave.includes(draws[1]));
    assert.equal(a.zones[0].card.no,N("Ruby Dragon"));assert.equal(a.deck.length,0);
    put("Silver Fang",0,1);await play("Reflect Energy");assert.equal(b.lp,6800);
    await play("Mask of Impregnability");await d.attackWith(0,a.zones[1],null);assert.equal(b.lp,6800);
  }
  {
    const {d,put,play,a,b}=setup();
    put("Dark Magician");put("Dark Magician Girl",0,1);put("Silver Fang",1);
    a.hand.push(card("Silver Fang"));a.deck.push(card("Ruby Dragon"));a.grave.push(card("Tom Thumb"));
    await play("Ragnarok");assert.equal(a.banished.length,3);assert.equal(d.monsters(1).length,0);
    b.banished.push(card("Silver Fang",1));
    const z=put("Valkyrie Zweite",0,2);await play("Rainbow Bridge Bifrost");assert.equal(d.atkOf(z),2100);
    await play("Counterbalance");
    a.deck.push(...Array.from({length:8},()=>card("Silver Fang")));
    await D.effectOf(N("Counterbalance")).endPhase(d);assert.equal(a.deck.length,1);
  }
  {
    const {d,put,play,b}=setup();
    const z=put("Kung Fu Nyan Nyan"),e=D.effectOf(z.card.no);
    e.endPhase(d,z,0);d.turn+=2;e.standby(d,z,0);assert.equal(d.atkOf(z),2000);
    const t=put("Silver Fang",1);t.defense=true;
    await play("Obedience");await d.attackWith(0,z,t);
    assert.equal(b.lp,7200);e.endPhase(d,z,0);assert.equal(d.atkOf(z),1700);
  }
  {
    const {d,a,b,put}=react("Parasite Worm");
    const attacker=put("Kung Fu Nyan Nyan",1);
    const equip=put("Axe of Despair",1,5);
    d.equip(equip,attacker,{atk:1000});
    b.hand.push(card("Snowfall Sword",1));
    d.opts.controllers[1]={choose(d,r){
      if(r.type==="respond"){
        const i=r.options.findIndex(o=>o.card?.no===N("Snowfall Sword"));
        if(i>=0)return i;
      }
      return controller.choose(d,r);
    }};
    await d.attackWith(1,attacker,null);
    assert(d.locate(attacker));assert(b.grave.some(c=>c.no===N("Snowfall Sword")));
    assert(a.lp<8000);assert.equal(b.lp,8000);
  }
  {
    const {d,a,put,play}=setup();
    const shield=card("Advanced Shield");
    a.hand.push(shield);
    assert(!d.mainActions(0).some(o=>o.card===shield&&o.act==="summon"));
    assert(!await d.specialSummon(0,shield));
    put("Armored Centipede");
    assert(!await d.specialSummon(0,shield));
    a.deck.push(...["Advanced Shield","Buster Knuckle","Burning Knuckle","Over Boost","Double Cloth Armor"].map(n=>card(n)));
    await play("Armored Gravitation");
    assert.equal(d.monsters(0).length,5);
    assert.equal(a.deck[0].no,N("Double Cloth Armor"));
    assert.equal(a.zones[2].card.no,N("Advanced Shield"));
    assert(!d.canAttack(a.zones[2],0));
    assert.equal(d.atkOf(a.zones[1]),800);
    assert(d.monsters(0).slice(1).every(z=>!z.defense&&z.data.sendAtEnd===d.turn));
  }
  {
    const {d,a,b,put}=setup();
    const k=put("Buster Knuckle"),other=put("Burning Knuckle",0,1);
    const t=put("Tom Thumb",1);t.defense=true;
    const loss=400-d.defOf(t);
    await d.attackWith(0,k,t);
    assert.equal(b.lp,8000-loss);
    await d.sendToGrave(k.card,"effect");
    assert(!d.canAttack(other,0));
    d.turn+=2;
    assert(d.canAttack(other,0));
    const enemy=put("Ruby Dragon",1);
    await d.attackWith(0,other,enemy);
    assert(!d.locate(other));assert.equal(d.atkOf(enemy),1400);
  }
  {
    const {d,put,a,b}=setup();
    const first=put("Buster Knuckle",1),second=put("Double Cloth Armor",1,1);
    const att=put("Ruby Dragon");
    await d.attackWith(0,att,first);
    assert(d.locate(first));assert(!d.locate(second));assert(!d.locate(att));
    assert.equal(a.lp,7200);assert.equal(b.lp,8000);
  }
  {
    const {d,put,a,b}=setup();
    const pile=put("Buster Pyle");
    await d.attackWith(0,pile,put("Blue-Eyes White Dragon",1));
    assert(d.locate(pile));assert.equal(a.lp,8000);assert.equal(b.lp,7500);
    assert.equal(d.monsters(1).length,0);
  }
  {
    const {d,put,a,b}=setup();
    const blow=put("Big Bang Blow",1);put("Silver Fang",1,1);
    await d.attackWith(0,put("Ruby Dragon"),blow);
    assert.equal(a.lp,5200);assert.equal(b.lp,3600);
    assert.equal(d.monsters(1).length+d.monsters(0).length,0);
  }
  {
    const {d,a,put}=setup();
    const z=put("Psychic Armor Head");
    a.deck.push(card("Silver Fang"),card("Active Guard"));
    assert(await d.replaceNormalDraw(0));assert.equal(a.hand[0].no,N("Active Guard"));
    await d.sendToGrave(z.card,"effect");
    await D.effectOf(z.card.no).graveStandby(d,z.card,0);
    assert.equal(a.zones[0].card,z.card);assert(!a.zones[0].defense);
  }
  {
    const {d,a,put}=setup();
    const guard=put("Active Guard"),jet=put("Jet Gauntlet",0,1);
    const enemy=put("Ruby Dragon",1);
    for(const zone of [guard,jet]){
      const o=d.mainActions(0).find(o=>o.act==="ignition"&&o.zone===zone);
      assert(o);await d.doAction(0,o);
    }
    await d.damage(0,1000,"effect");assert.equal(a.lp,8000);
    assert.equal(guard.data.destroyAtEnd,d.turn);
    assert(!d.locate(jet)&&!d.locate(enemy));
    d.turn++;await d.damage(0,1000,"effect");assert.equal(a.lp,7000);
  }
  {
    const {d,a,put}=setup();
    const shield=put("Black Hole Shield");
    d.opts.controllers[0]={choose(d,r){
      if(r.type==="respond"){
        const i=r.options.findIndex(o=>o.zone===shield);
        if(i>=0)return i;
      }
      return controller.choose(d,r);
    }};
    d.turnPlayer=1;d.phase="battle";
    await d.attackWith(1,put("Ruby Dragon",1),put("Tom Thumb",0,1));
    assert.equal(a.lp,8000);assert(a.grave.includes(shield.card));
  }
  {
    const {d,a,play}=setup();
    a.deck.push(...["Advanced Shield","Buster Knuckle","Silver Fang","Advanced Shield",
      "Over Boost","Buster Pyle","Active Guard","Jet Gauntlet","Ruby Dragon","Tom Thumb","Dark Hole"].map(n=>card(n)));
    await play("Full Armor Gravitation");
    assert.equal(a.deck.length,1);assert.equal(a.banished.length,5);
    assert.equal(d.monsters(0).length,5);assert.equal(a.zones[0].card.no,N("Buster Knuckle"));
    assert.equal(a.zones[1].card.no,N("Advanced Shield"));
  }
  {
    const {d,a,play,trap}=setup();
    a.grave.push(...["Buster Knuckle","Over Boost","Jet Gauntlet","Active Guard","Black Hole Shield"].map(n=>card(n)));
    a.deck.push(card("Silver Fang"));
    d.mainPhase=async()=>{
      await trap("Magnet Armor");await play("Phoenix Gravitation");
      assert.equal(d.monsters(0).length,5);
      assert.equal(a.zones[0].data.destroyAtEnd,d.turn);
      return "end";
    };
    await d.playTurn();
    assert.equal(d.monsters(0).length,0);
    assert.equal(a.grave.filter(c=>c.destroyedTurn===d.turn).length,1);
    assert.equal(a.grave.filter(c=>D.card.isMonster(c.no)).length,5);
  }
  {
    const {d,b,put}=setup();
    const k=put("Buster Knuckle"),source=put("Over Boost",0,1);
    put("Ruby Dragon",1);
    d.opts.controllers[0]={choose(d,r){
      if(r.type==="battle")return r.options.findIndex(o=>k.attacks?o.end:o.zone===k);
      if(r.type==="attack-target")return r.options.findIndex(o=>o.direct);
      return controller.choose(d,r);
    }};
    d.phase="battle";await d.battlePhase(0);
    assert.equal(b.lp,7600);assert.equal(source.data.destroyAtEnd,d.turn);
  }
  {
    // Big Bang Blow destroys both Knuckles at their pre-destruction ATK.
    const {d,a,b,put}=setup();
    const blow=put("Big Bang Blow");
    put("Buster Knuckle",0,1);put("Burning Knuckle",0,2);
    a.lp=b.lp=800;
    await d.destroy(blow,"battle");
    assert.equal(a.lp,0);assert.equal(b.lp,0);assert.equal(d.over.winner,-1);
  }
  {
    const {d,put}=setup();
    const t=put("Over Boost",1),other=put("Over Boost",1,1);
    await d.attackWith(0,put("Ruby Dragon"),t);
    assert(!d.locate(t));assert(d.locate(other));
  }
  {
    const {d,put,trap}=setup();put("Silver Fang");const m=put("Glassman",0,1);
    await trap("Ambush Shield");assert.equal(d.atkOf(m),1900);
    await d.finishTurn();assert.equal(d.atkOf(m),1100);
  }
  {
    const {d,a,put,trap}=setup();put("Cyber Harpie Lady");
    await d.specialSummon(1,card("Silver Fang",1));
    await trap("Nighmare Tri-Mirror");
    assert.equal(d.name(a.zones[1].card),"Cyber Harpie Lady");
    const dragon=put("Harpie's Pet Dragon",0,2);
    assert.equal(d.atkOf(dragon),D.card.atk(dragon.card.no)+600);
  }
  {
    const {d,a,put,play}=setup();
    put("Tom Thumb");a.grave.push(card("Judge Man"),card("Cannon Soldier"));
    a.deck.push(card("Air Fortress Ziggurat"));await play("Junk Dealer");await play("Sky Union");
    assert.equal(d.name(a.zones[0].card),"Air Fortress Ziggurat");
  }
  {
    const {d,a,b,put}=react("Cursebreaker");
    const ally=put("Glassman"),ongoing=put("Banner of Courage",1,6);
    const hidden=put("Sparks",1,7);hidden.faceUp=false;
    const c=card("Dark Hole",1);b.hand.push(c);
    await d.doAction(1,{act:"activate",card:c,from:"hand"});
    assert(d.locate(ally)&&d.locate(hidden));assert(!d.locate(ongoing));assert(!a.zones[5]);
  }
  for(const accept of [true,false]){
    const {d,a,b,put}=setup();put("Orichalcos Tritos",0,10);
    const target=put("Silver Fang"),c=card("Grave Arm",1);b.hand.push(c);
    d.opts.controllers[0]={choose:(d,r)=>r.type==="yesno"?(accept?0:1):controller.choose(d,r)};
    await d.doAction(1,{act:"activate",card:c,from:"hand"});
    assert.equal(!!d.locate(target),accept);
  }
  for(const pile of ["hand","grave"]){
    const {d,a,play}=setup();const c=card("Ancient Gate");a[pile].push(c);
    await play("Ancient Key");const key=a.zones[5];
    assert(!d.mainActions(0).some(o=>o.act==="activate"&&o.card===c));
    for(const z of d.monsters(0)){await d.changePosition(z,true);await d.changePosition(z,false);}
    await use(d,key);assert.equal(a.zones[5].card,c);
  }
  // The six follow-up rulings, including the episode 163 and 222 interactions.
  {
    const {d,a,play}=setup();
    a.deck.push(card("Tom Thumb"));await play("Ancient Tome");
    a.hand.push(card("Silver Fang"));
    await use(d,a.zones[5]);await use(d,a.zones[5]);
    assert.equal(d.name(a.hand[0]),"Silver Fang");
    assert.equal(d.name(a.deck[0]),"Tom Thumb");
    await d.live(a.zones[5]).standby(d,a.zones[5],0);
    assert(!a.hand.length);
  }
  {
    const {d,a,put}=setup();
    const g=put("Backup Gardna"),first=put("Silver Fang",1),second=put("Kuriboh",1,1);
    const eel=put("Plasma Eel",0,5);d.equip(eel,first,null);
    await use(d,g);assert.equal(eel.equippedTo,second);
    assert.deepEqual(d.tributable(1),[first]);
    await use(d,g);assert.equal(eel.equippedTo,first);
    assert.deepEqual(d.tributable(1),[second]);
  }
  {
    const {d,a,b,play}=setup();
    const choices=["More","8"];
    d.opts.controllers[0]={choose(d,r){
      if(r.prompt==="How many Spells will you activate?"){const choice=choices.shift();return r.options.findIndex(o=>o.label===choice);}
      return controller.choose(d,r);
    }};
    await play("Magical Alms");assert(!choices.length);
    assert.equal(a.lp,13000);assert.equal(b.lp,12000);
    const z=a.zones[5];await d.live(z).endPhase(d,z,0);assert.equal(a.lp,5000);
  }
  {
    const {d,a,b,put,play}=setup();
    const m=put("Silver Fang",1);b.deck.push(card("Parasite Paracide",1));
    await play("Reckless Parasite");
    const token=b.zones[5];assert.equal(token.equippedTo,m);
    assert(D.card.isSpell(token.card.no));assert.equal(D.card.icon(token.card.no),D.ICON.EQUIP);
    await d.destroy(token,"effect");assert(d.tributable(1).includes(m));
    assert.notEqual(d.stats(m).type,D.typeNo("Insect"));assert(!b.grave.includes(token.card));
    const next=await d.specialSummon(1,card("Tom Thumb",1));
    assert(!d.tributable(1).includes(next));assert(d.tributable(1).includes(m));
    await d.destroy(b.zones[1],"effect");
    assert(d.tributable(1).includes(next));assert.equal(d.spells(1).length,0);
  }
  {
    const {d,a,b,put}=react("Divine Wind");
    d.phase="main1";
    const turtle=put("Catapult Turtle",1),cost=put("Dark Magician Girl",1,1);
    // Turtle can tribute itself too. Choose the intended 2000 ATK cost.
    d.opts.controllers[1]={choose(d,r){
      if(r.type==="zones" && r.options.some(o=>o.zone===cost)){
        assert(r.options.some(o=>o.zone===turtle));
        return r.options.findIndex(o=>o.zone===cost);
      }
      return controller.choose(d,r);
    }};
    const action=d.mainActions(1).find(o=>o.zone===turtle&&o.act==="ignition");
    assert(action);await d.doAction(1,action);
    assert.equal(a.lp,8000);assert.equal(b.lp,6500);assert(b.grave.includes(cost.card));
  }
  {
    const {d,a,b,put}=react("Divine Wind");
    const germ=put("Giant Germ",1);b.deck.push(card("Giant Germ",1));
    await d.destroy(germ,"battle");
    assert.equal(a.lp,8000);assert.equal(b.lp,7000);assert.equal(b.deck.length,1);
  }
  {
    const {d,a,b,put}=react("Divine Wind");
    const c=card("Sparks",1);b.hand.push(c);
    await d.doAction(1,{act:"activate",card:c,from:"hand"});
    assert.equal(a.lp,7800);assert(a.zones[5]);
    await d.specialSummon(1,card("Gravekeeper's Curse",1),{defense:false});
    assert.equal(a.lp,7800);assert.equal(b.lp,7000);
  }
  for(const [name,amount] of [["Valkyrion the Magna Warrior",2000],["Silver Fang",1200]]){
    const {d,a,put}=react("Mirage Spell");put("Slifer the Sky Dragon",1);
    const m=put(name);const before=d.atkOf(m);
    await d.summoned(0,m,"special");
    assert(d.locate(m));assert.equal(d.atkOf(m),before);assert.equal(a.lp,8000+amount);
  }
  {
    const {d,a,put}=react("Mirage Spell");const m=put("Glassman");
    await d.runEffect({card:card("Dark Jeroid",1),p:1,resolve:async()=>{
      await d.addTemp(m,{atk:-300,def:400});
      assert.equal(d.atkOf(m),1100);assert.equal(d.defOf(m),1000);
      assert.equal(a.lp,8700);
    }});
    await d.finishTurn();assert.equal(d.atkOf(m),1100);
  }
  {
    const {d,a,put}=setup();
    const g=put("Backup Gardna"),m=put("Cannon Soldier",0,1);
    const eq=put("Heavy Mech Support Platform",0,5);eq.data.union=true;
    d.equip(eq,m,{atk:500,def:500});
    put("Silver Fang",0,2);put("Cannon Soldier",1);
    assert(!d.mainActions(0).some(o=>o.zone===g&&o.act==="ignition"));
    const next=put("Jinzo",0,3);await use(d,g);
    assert.equal(eq.equippedTo,next);assert.equal(d.atkOf(next),2900);
  }
  {
    const {d,a,b,put}=react("Divine Wind");
    const victim=put("Silver Fang");
    await d.summoned(1,put("Seven Kid Goats",1),"normal");
    assert(d.locate(victim));assert.equal(a.lp,8000);assert.equal(b.lp,6300);
  }
  {
    const {d,a,b,put}=react("Mirage Spell"),m=put("Glassman");
    const s=put("Metalmorph",1,5);s.faceUp=false;
    await d.doAction(1,{act:"activate",from:"field",zone:s,card:s.card});
    assert.equal(a.lp,8600);assert.equal(d.atkOf(m),1100);assert.equal(d.defOf(m),1000);
    await d.destroy(s,"effect");assert.equal(d.atkOf(m),1100);assert.equal(d.defOf(m),1000);
  }
  async function use(d,z){
    const o=d.mainActions(0).find(o=>o.act==="ignition"&&o.zone===z);
    assert(o,d.name(z.card));await d.doAction(0,o);
  }
  {
    const {d,a,put}=setup();
    const pair=["Ninja Soldier Katana","Ninja Commander Ikusa"];
    const boss=card("Ninja Master Shogun");
    assert(!await d.specialSummon(0,boss));
    a.deck.push(...pair.map(n=>card(n)));a.grave.push(...pair.map(n=>card(n)));
    a.hand.push(card(pair[0]));
    assert(await d.specialSummon(0,boss));assert.equal(d.monsters(0).length,4);
    assert.equal(a.hand.length,0);assert.equal(a.deck.length,0);
    await d.sendToGrave(boss,"effect");
    a.hand.push(card("Kunoichi Ayame the Ninja Girl"));
    await d.specialSummon(0,card("Ninja Commando Kabuki"));
    assert.equal(d.monsters(0).length,5);
  }
  {
    const {d,a,play,put}=setup();
    put("Master Kyonshee");put("Kung Fu Nyan Nyan",0,1);
    a.deck.push(card("Dragon Lady"));
    const back=put("Dark Hole",1,5);
    await play("Luminous Clouds");
    const z=a.zones[0];assert.equal(z.card.no,N("Dragon Lady"));
    assert(!await d.specialSummon(0,card("Tom Thumb")));
    await use(d,z);assert(!d.locate(back));assert(!d.canAttack(z,0));
  }
  {
    const {d,a,play,put}=setup();
    a.deck.push(card("Thorn Princess"));const t=put("Silver Fang",1);
    await play("Curse of Thorns");assert(d.liveWith("sealGrave"));
    a.grave.push(card("Rescuer from the Grave"),...Array.from({length:4},()=>card("Tom Thumb")));
    assert(!d.responses(0,{type:"attack",p:1},[]).some(o=>o.from==="grave"));
    await play("100-Year Awakening");
    assert.equal(d.controllerOf(t),0);assert(!d.liveWith("sealGrave"));
    assert(d.responses(0,{type:"attack",p:1},[]).some(o=>o.from==="grave"));
  }
  {
    const {d,a,trap,put}=setup();
    put("Necro Mannequin");a.deck.push(card("Necro Mannequin"));
    await trap("Necro Cycle");const z=a.zones[5];await use(d,z);
    assert.equal(d.monsters(0).length,2);
    for(const m of d.monsters(0))await d.destroy(m,"effect");
    assert(!d.locate(z));
  }
  {
    const {d,a,put,play}=setup();
    const fang=put("Silver Fang"),k=put("Kuriboh",0,1);
    await play("Rainbow Blessing");await use(d,a.zones[5]);
    assert(!d.locate(k));assert.equal(fang.data.directTurn,d.turn);
    put("Ruby Dragon",0,1);await play("Burning Soul Sword");await use(d,a.zones[5]);
    assert.equal(d.atkOf(fang),2800);
  }
  {
    const {d,a,put,play}=setup();
    const z=put("Silver Fang");a.deck.push(card("Tom Thumb"));
    await play("Excalibur");assert.equal(d.atkOf(z),2400);
    assert(await d.replaceNormalDraw(0));await d.drawCards(0,1);
    assert.equal(d.atkOf(z),1200);
    const dragon=put("Ruby Dragon",1);
    await play("Enchanted Sword Nothung");assert.equal(d.atkOf(z),1600);
    assert(d.players[1].banished.includes(dragon.card));
    const next=put("Blue-Eyes White Dragon",1);await d.attackWith(0,z,next);
    assert(!d.locate(next));assert(d.locate(z));
  }
  {
    const {d,a,put,play}=setup();
    const z=put("Guardian Sphinx");const def=d.defOf(z);
    await play("Guardian Shield");assert.equal(d.defOf(z),def+300);
    await d.attackWith(1,put("Blue-Eyes White Dragon",1),z);
    assert(d.locate(z));assert.equal(d.defOf(z),def);
  }
  {
    const {d,a,b,put,play}=setup();
    a.deck.push(card("Tom Thumb"));await play("Ancient Tome");
    a.hand.push(card("Silver Fang"));await use(d,a.zones[5]);
    assert.equal(a.deck[0].no,N("Silver Fang"));assert.equal(a.hand[0].no,N("Tom Thumb"));
    put("Silver Fang");put("Ruby Dragon",1);
    await play("Twin Bow Centaur");await use(d,a.zones[6]);
    assert.equal(b.banished.length,1);assert.equal(b.lp,6400);assert(!d.canAttack(a.zones[0],0));
  }
  {
    const {d,a,b,put}=react("Mask of Perplexity");
    const friend=put("Silver Fang",1,1),own=put("Tom Thumb");
    await d.attackWith(1,put("Ruby Dragon",1),own);
    assert(!d.locate(friend));assert(d.locate(own));assert.equal(b.lp,7600);
  }
  {
    const {d,a,put}=react("Silver Dollar");
    const t=put("Tom Thumb");await d.attackWith(1,put("Ruby Dragon",1),t);
    assert(!d.locate(t));assert.equal(a.lp,8000);
  }
  {
    const {d,a,b,put}=react("Nightmare Mirror");
    a.hand.push(card("Dark Hole"));await d.attackWith(1,put("Ruby Dragon",1),null);
    assert.equal(b.lp,7000);assert.equal(a.lp,8000);assert.equal(a.hand.length,0);
  }
  {
    const {d,a,b,put}=react("Compensation Mediation");
    b.grave.push(card("Tom Thumb",1),card("Silver Fang",1));
    await d.attackWith(1,put("Ruby Dragon",1),null);
    assert.equal(b.deck.length,1);assert.equal(b.grave.length,1);assert.equal(a.lp,6400);
  }
  {
    const {d,a,put}=react("Mimesis");
    a.hand.push(card("Ruby Dragon"));const t=put("Basic Insect");
    await d.attackWith(1,put("Silver Fang",1),t);
    assert(a.hand.includes(t.card));assert.equal(a.zones[0].card.no,N("Ruby Dragon"));
  }
  {
    const {d,a,put}=react("Dark Magic Retribution");
    const c=card("Dark Magician");c.destroyedTurn=d.turn-1;a.grave.push(c);
    await d.attackWith(1,put("Silver Fang",1),null);assert.equal(a.zones[0].card,c);
    d.battleActions=async()=>{};await d.battlePhase(1);assert(a.grave.includes(c));
  }
  {
    const {d,b,put}=react("Chain of the Underworld");
    b.deck.push(card("Tom Thumb",1));const t=put("Ruby Dragon",1);
    await d.destroy(t,"effect");assert.equal(b.hand.length,1);assert.equal(d.atkOf(b.zones[0]),900);
  }
  {
    const {d,a,put,trap}=setup();
    put("Tom Thumb");await d.specialSummon(1,card("Silver Fang",1));
    await trap("Nighmare Tri-Mirror");assert.equal(a.zones[1].card.token.atk,100);
    assert(!d.canAttack(a.zones[1],0));
    const enemy=put("Ruby Dragon",1,1);enemy.defense=true;d.phase="battle";
    await trap("Spirit Hunting");assert(!d.locate(enemy));assert(a.zones[0].defense);
  }
  {
    const {d,a,play}=setup();
    a.deck.push(card("Tom Thumb"));
    d.mainPhase=async()=>{await play("Ancient Key");return "end";};
    await d.playTurn();assert.equal(a.lp,7000);
    assert(d.monsters(0).every(z=>z.data.noTributeSummon));
  }
  {
    const {d,a,b,put,play}=setup();
    const z=put("Ruby Dragon",1);await play("Nightmare Binding");
    assert.equal(a.lp,8800);assert(!d.tributable(1).includes(z));assert.equal(d.atkOf(z),800);
    await play("Spinning Wheel Spindle");assert(!d.locate(z));
    d.turn+=3;a.deck.push(card("Tom Thumb"));d.mainPhase=async()=>"end";
    await d.playTurn();assert.equal(b.zones[0].card,z.card);
    await play("Spinning Wheel Spindle");await d.toHand(z.card,"effect");
    assert(!z.card.spindle);
  }
  {
    const {d,a,put,play}=setup();
    put("Ruby Dragon",1);a.hand.push(card("Ruby Dragon"));await play("Next World");
    assert.equal(a.zones[0].card.no,N("Ruby Dragon"));
    a.hand.push(card("Armored Centipede"));await play("Star Blaster");
    assert.equal(a.zones[0].card.no,N("Armored Centipede"));
  }
  {
    const {d,a,b,play}=setup();
    b.grave.push(...Array.from({length:4},()=>card("Silver Fang",1)));
    await play("Necromancy");assert.equal(d.monsters(1).length,4);
    await d.destroy(b.zones[0],"effect");assert.equal(d.atkOf(b.zones[1]),600);
  }
  {
    const {d,a,b,put,play}=setup();
    const z=put("Gorlag"),enemy=put("Silver Fang",1);
    assert.equal(d.atkOf(z),1500);
    await d.attackWith(0,z,enemy);
    d.battleActions=async()=>{};await d.battlePhase(0);
    assert.equal(a.zones[1].card,enemy.card);assert.equal(d.atkOf(z),2000);
    assert(!d.canAttack(z,0));await d.destroy(z,"effect");assert(!d.monsters(0).length);
    put("Gorlag");await play("Fire Whip");assert.equal(d.monsters(0).length,3);
    assert(a.zones[1].negated&&a.zones[2].negated);
  }
  {
    const {d,a,put}=react("Adamantine Sword Revival");
    const c=card("Ruby Dragon");a.grave.push(c);a.deck.push(card("Diamond Head Dragon"));
    await d.specialSummon(0,c);
    assert.equal(a.zones[0].card.no,N("Diamond Head Dragon"));assert.equal(d.atkOf(a.zones[0]),2600);
  }
  {
    const {d,a,put,play}=setup();
    a.hand.push(card("Dark Magician"));a.deck.push(card("Mirror Knight Calling"));
    await play("Orichalcos Mirror");
    assert.equal(d.monsters(0).length,5);
    const m=a.zones[1];
    await d.attackWith(1,put("Blue-Eyes White Dragon",1),m);
    assert.equal(m.counters.shield,0);assert(d.locate(m));assert(!d.monsters(1).length);
    await use(d,a.zones[0]);assert.equal(m.counters.shield,1);
  }
  for(const order of [["Temple of the Kings","Seal of Serket","Cup of Sealed Soul"],["Cup of Sealed Soul","Seal of Serket","Temple of the Kings"]]){
    const {d,a,play}=setup();
    a.deck.push(card("Mystical Beast of Serket"));
    for(const n of order)await play(n);
    assert.equal(d.name(a.zones[0].card),"Mystical Beast of Serket");assert.equal(a.grave.length,2);
  }
  {
    const {d,a,put,play}=setup();
    await play("Ancient Key");const key=a.zones[5];
    a.deck.push(card("Ancient Gate"));
    const ready=()=>d.mainActions(0).some(o=>o.zone===key&&o.act==="ignition");
    assert(!ready());
    for(const z of d.monsters(0)){
      assert(!ready());await d.changePosition(z,true);await d.changePosition(z,false);
    }
    await use(d,key);assert(!d.locate(key));assert.equal(d.monsters(0).length,0);
    assert.equal(d.name(a.zones[5].card),"Ancient Gate");
    await play("Ancient Tome");
    put("Ancient Giant",0,2);a.deck.push(card("Ancient Dragon"));
    await play("Ancient City");await use(d,a.zones[10]);
    assert(d.monsters(0).some(z=>d.name(z.card)==="Ancient Dragon"));
  }
  {
    const {d,a,put,play}=setup();
    const m=put("Orichalcos Gigas");
    a.deck.push(card("Kuriboh"));await d.drawCards(0,1);assert.equal(a.hand.length,0);
    await d.destroy(m,"effect");assert.equal(d.atkOf(a.zones[0]),900);assert(!d.canAttack(a.zones[0],0));
    await play("Time Travel");assert(d.closed(0,0));assert.equal(d.freeMonsterZone(0),1);
    d.turnPlayer=1;d.players[1].deck.push(card("Kuriboh",1));
    d.mainPhase=async()=>"end";await d.playTurn();
    assert.equal(a.zones[0].card,m.card);assert(!d.closed(0,0));
  }
  {
    const {d,a,put,play}=setup();
    const z=put("Vampiric Leech"),m=put("Silver Fang",0,1);
    d.turn=0;assert(d.mainActions(0).some(o=>o.act==="battle"));assert(d.canAttack(z,0));assert(!d.canAttack(m,0));
    d.turn=2;
    await play("Lightning Saber");assert.equal(d.atkOf(z),D.card.atk(z.card.no)+300);
    const g=put("Backup Gardna",0,2);await use(d,g);assert.equal(d.atkOf(m),1500);
    await d.attackWith(0,m,put("Kuriboh",1));assert.equal(d.atkOf(m),750);assert(d.canAttack(m,0));
    d.phase="main2";a.flags.battledTurn=d.turn;await play("Impact Revive");
    assert.equal(d.atkOf(d.monsters(1)[0]),800);assert(d.mainActions(0).some(o=>o.act==="battle"));
  }
  {
    const {d,a,b,put,play}=setup();
    const z=put("Silver Fang",1);
    a.deck.push(card("Nibelung's Ring"),...Array.from({length:5},()=>card("Kuriboh")));
    await play("Nibelung's Treasure");
    assert.equal(a.hand.length,5);assert(!d.canAttack(z,1));assert(!d.tributable(1).length);
    b.deck.push(card("Kuriboh",1),card("Silver Fang",1));
    assert(await d.replaceNormalDraw(1));assert.equal(b.hand.length,1);
    await d.destroy(z,"battle");assert.equal(a.deck.length,1);
  }
  {
    const {d,a,put,trap}=setup();
    const m=put("Dark Magician",1);await trap("Ground Erosion");
    const z=a.zones[5];z.counters.time=2;await use(d,z);
    assert(m.negated);assert.equal(d.atkOf(m),1500);
    await d.takeControl(m,0);assert.equal(d.atkOf(m),2500);assert(!m.negated);
  }
  {
    const {d,a,put,play,trap}=setup();
    a.deck.push(card("Kuriboh"),card("Silver Fang"),card("Dark Magician"));
    await play("Graceful Charity");assert.equal(a.hand.length,1);
    await trap("Disgraceful Charity");assert.equal(a.hand.length,3);
    const z=put("Orichalcos Malevolence"),t=put("Silver Fang",1);t.defense=true;
    await use(d,z);assert(!t.defense);
  }
  {
    const {d,a,b,put}=react("Chaos Barrier Field");
    const x=put("Blue-Eyes White Dragon",1),y=put("Silver Fang",1,1),lp=b.lp;
    await d.attackWith(1,x,null);assert(!d.locate(y));assert.equal(b.lp,lp-1800);assert.equal(a.lp,lp);
  }
  {
    const {d,put}=react("Tears of a Mermaid");
    const z=put("Silver Fang",1);z.faceUp=false;await d.flipUp(z,"effect");assert(!d.canAttack(z,1));
  }
  {
    const {d,a,put,play}=setup();
    a.deck.push(card("Orichalcos Mirror"));await play("Altar of Mist");
    const altar=a.zones[5];assert(!await d.destroy(altar,"effect"));
    for(let i=0;i<3;i++)await d.live(altar).standby(d,altar,0);
    assert.equal(d.name(a.hand[0]),"Orichalcos Mirror");
    const m=put("Heavy Metal King",1);m.defense=true;m.faceUp=false;
    await play("Short Circuit");assert(m.faceUp&&!m.defense);d.turn++;
    assert(!d.canAttack(m,1));assert(!d.mainActions(1).some(o=>o.act==="position"));d.turn++;
    assert(d.canAttack(m,1));
  }
  {
    const {d,a,b,put,play}=setup();
    const z=put("Heavy Metal King"),m=put("Blue-Eyes White Dragon",1);
    await d.attackWith(0,z,m);assert(!d.locate(m));assert.equal(d.atkOf(z),2050);
    const lp=a.lp;await play("Magical Alms");assert.equal(a.lp,lp+1000);
  }
  {
    const {d,a,put,play}=setup();
    const z=put("Harpie Lady");await play("Aero Nail");assert.equal(d.atkOf(z),1600);
    await d.destroy(a.zones[5],"effect");assert.equal(d.atkOf(z),1600);
    const eel=put("Plasma Eel",1);await d.summoned(1,eel,"normal");
    assert(!d.tributable(0).length);
    const s=d.players[1].zones[5];d.live(s).endPhase(d,s,1);assert.equal(d.atkOf(z),1100);
  }
  {
    const {d,a,put,play}=setup();
    const m=put("Ninja Master Shogun"),other=put("Kuriboh",0,1);
    await play("Great Kite of Ninja");assert(!d.canBeAttacked(m,0));
    await use(d,a.zones[5]);assert(!d.locate(other));assert.equal(m.data.directTurn,d.turn);
  }
  {
    const {d,a,put,play}=setup();
    const m=put("Silver Fang",1);await play("Mask of Brutality");await play("Masquerade");
    assert.equal(d.controllerOf(m),0);
    const s=put("Lightning Saber",1,5);d.equip(s,m,{atk:300});await play("Cursebreaker");assert(!d.locate(s));
  }
  {
    const {d,a,put}=setup();
    a.hand.push(card("Orichalcos Kyutora"));a.deck.push(card("Orichalcos Shunoros"));
    const lp=a.lp;await d.doAction(0,d.mainActions(0).find(o=>o.act==="special-hand"));
    assert.equal(a.lp,lp-500);const m=a.zones[0];
    await d.attackWith(1,put("Blue-Eyes White Dragon",1),m);
    assert.equal(a.lp,lp-500);assert.equal(d.name(a.zones[0].card),"Orichalcos Shunoros");
  }
  {
    const {d,a,put}=react("Revenge Sacrifice");
    a.hand.push(card("Heavy Metal King"));
    await d.attackWith(1,put("Silver Fang",1),put("Kuriboh"));
    assert(!d.monsters(1).length);assert.equal(d.name(a.zones[0].card),"Heavy Metal King");
  }
  {
    const {d,a,put}=react("Summoning Clock");
    const c=card("Dian Keto the Cure Master",1);d.players[1].hand.push(c);
    await d.doAction(1,{card:c,act:"activate",from:"hand"});
    const clock=a.zones[5];assert(clock.faceUp);
    d.turnPlayer=0;d.phase="main1";put("Silver Fang");
    for(let i=0;i<2;i++){a.hand.push(card("Kuriboh"));d.live(clock).standby(d,clock,0);}
    await use(d,clock);assert.equal(d.monsters(0).length,2);assert(!d.locate(clock));
  }
  {
    const {d,a,put,play}=setup();
    const m=put("Silver Fang");put("Silver Fang",0,1);
    const t=put("Heavy Metal King",1);await play("Brave Attack");
    d.battleActions=async()=>{await d.attackWith(0,m,t);assert(!d.canAttack(a.zones[1],0));};
    await d.battlePhase(0);assert(!d.locate(t));assert(!d.monsters(0).length);
  }
  {
    const {d,a,put,play}=setup();
    await play("Attrition");
    const z=put("Silver Fang"),t=put("Dark Magician",1);t.defense=true;
    await d.attackWith(0,z,t);assert.equal(d.atkOf(z),300);
  }
  {
    const {d,put}=setup();
    const z=put("Forest Wolf"),m=put("Kuriboh",1);await d.attackWith(0,z,m);
    assert.equal(d.players[0].zones[5].card,m.card);await d.destroy(z,"effect");
    assert.equal(d.players[1].zones[0].card,m.card);
  }
  {
    const {d,put,play,a}=setup();
    const m=put("Petit Moth");await play("Lev. 2 Power Boost");await play("Lightning Saber");
    assert.equal(d.atkOf(m),D.card.atk(m.card.no)+900);
    await play("Sinister Justice");const lp=a.lp;
    await d.attackWith(0,put("Rare Fish",0,1),null);assert.equal(a.lp,lp+800);
  }
  for(const n of ["Nightmare's Chains","Trap Displacement"]){
    const {d,put}=react(n);
    const z=put("Dark Magician"),m=put("Silver Fang",1),s=put("Shadow Spell",1,5);s.faceUp=false;
    await d.doAction(1,{act:"activate",card:s.card,zone:s,from:"field"});
    assert.equal(d.atkOf(z),2500);
    if(n==="Trap Displacement")assert.equal(d.atkOf(m),500);
    else {assert(!d.canAttack(z,0));assert(!d.canBeAttacked(z,0,m));}
  }
  for(const n of ["Clone Dragon","Ruklamba the Spirit King"]){
    const {d,a,put}=react(n);a.zones[5]=null;a.hand.push(card(n));
    d.phase="main1";d.turnPlayer=0;
    if(n==="Clone Dragon"){
      await d.summoned(0,put("Silver Fang"),"normal");
      assert.equal(d.atkOf(a.zones[1]),1200);
      const lp=a.lp;await d.attackWith(0,a.zones[1],null);assert.equal(a.lp,lp-1000);
    }else{
      await d.damage(0,1000,"effect");assert.equal(d.name(a.zones[0].card),n);
      a.hand.push(card("Kuriboh"),card("Silver Fang"));
      await use(d,a.zones[0]);assert.equal(d.monsters(0).length,2);
    }
  }
  {
    const {d,a,put,play}=setup();
    a.deck.push(card("Kuriboh"));
    const m=put("Dark Magician");put("Silver Fang",1);
    let battles=0;
    d.mainPhase=async()=>{
      if(d.phase==="main2")await play("Impact Revive");
      return "battle";
    };
    d.battleActions=async()=>{
      battles++;
      assert(d.canAttack(m,0));
      await d.attackWith(0,m,d.monsters(1)[0]);
    };
    await d.playTurn();assert.equal(battles,2);assert.equal(d.phase,"end");
  }
  assert.equal(D.card.atk(N("Glassman")),1100);assert.equal(D.card.def(N("Glassman")),1000);
  assert(!ids.some(i=>["Death Hand","Dragon Revival Ritual"].includes(D.card.name(i))));
  {
    const {d,a,b,put,play}=setup();
    const m=put("Silver Fang",1);b.deck.push(card("Parasite Paracide",1));
    await play("Reckless Parasite");assert.equal(d.stats(m).type,D.typeNo("Insect"));assert(!d.tributable(1).length);
    await d.destroy(a.zones[5],"effect");assert(d.tributable(1).includes(m));
  }
  {
    const {d,a,b,put,play}=setup();
    const m=put("Parasite Caterpillar"),att=put("Silver Fang",1);
    a.deck.push(card("Poison Butterfly"));d.turnPlayer=1;
    await d.attackWith(1,att,m);const s=a.zones[5];
    assert.equal(s.equippedTo,att);assert(!d.canBeAttacked(att,1));assert(!d.tributable(1).length);
    for(let i=0;i<3;i++)await d.live(s).standby(d,s,0);
    assert.equal(d.name(b.zones[0].card),"Poison Butterfly");
  }
  {
    const {d,a,put,play,trap}=setup();
    const z=put("Silver Fang",1);await trap("Crystal Seal");
    assert(!d.canAttack(z,1));assert(!d.tributable(1).length);
    assert(!await d.destroy(a.zones[5],"effect"));await play("Lightning Saber");
    assert(d.tributable(1).includes(z));
  }
  {
    const {d,put,a,trap}=setup();await trap("Limit Tribute");
    const z=put("Silver Fang");put("Glassman",0,1);a.hand.push(card("Dark Magician"));
    assert(!d.mainActions(0).some(o=>o.act==="summon"));
    await d.sendToGrave(z.card,"tribute");assert(!d.tributable(0).length);d.turn++;assert(d.tributable(0).length);
  }
  {
    const {d,a,put,play}=setup();const z=put("Silver Fang");await play("Spirit Sword of Sealing");
    assert(!d.locate(z));assert(!a.banished.length);await d.destroy(put("Glassman"),"effect");
    assert.equal(a.zones[0].card,z.card);
  }
  {
    const {d,a,b,put,play}=setup();a.grave.push(card("Kuriboh"));
    await play("Cursed Twin Dolls");assert.equal(a.banished.length,1);
    const lp=b.lp;await d.destroy(put("Silver Fang",1),"effect");assert.equal(b.lp,lp+200);
    await d.destroy(put("Silver Fang"),"effect");assert.equal(a.banished.length,2);
  }
  {
    const {d,a,b,put,play}=setup();const z=put("Disgraced Mage");
    await d.attackWith(0,z,put("Silver Fang",1));assert.equal(b.deck.length,1);
    a.hand.push(card("Kuriboh"));const lp=a.lp;
    await d.attackWith(1,put("Blue-Eyes White Dragon",1),z);assert.equal(a.lp,lp);assert.equal(a.deck.length,2);
  }
  {
    const {d,a,put,play}=setup();a.banished.push(card("Dian Keto the Cure Master"));
    const lp=a.lp;await play("Aria From Beyond");assert.equal(a.lp,lp+1000);
    a.hand.push(card("Kuriboh"),card("Glassman"),card("Dark Magician Girl"));put("Silver Fang");
    await play("Magical Academy");assert.equal(d.atkOf(a.zones[0]),2500);assert.equal(d.stats(a.zones[0]).level,8);
  }
  {
    const {d,a,put,play}=setup();a.hand.push(card("Glassman"));a.deck.push(card("Dian Keto the Cure Master"));
    const lp=a.lp;await play("Spell Textbook");assert.equal(a.lp,lp+1000);assert.equal(a.hand.length,0);
  }
  {
    const {d,a,b,put,play}=setup();put("Silver Fang");const lp=a.lp;
    for(const n of ["The Seal of Orichalcos","Orichalcos Deuteros","Orichalcos Tritos"]){
      await play(n);
      assert.equal(d.countOnField(N("The Seal of Orichalcos"),0),1);
      assert.equal(d.atkOf(a.zones[0]),1700);
    }
    await use(d,a.zones[10]);assert.equal(a.lp,lp+500);assert.equal(d.atkOf(a.zones[0]),1700);
    const c=card("Dark Hole",1);b.hand.push(c);await d.doAction(1,{act:"activate",card:c,from:"hand"});
    assert(!a.zones[0]);
  }
  {
    const {d,a,put}=setup();const z=put("Orichalcos Shunoros");
    a.deck.push(card("Orichalcos Dexia"),card("Orichalcos Aristeros"));
    await d.summoned(0,z,"special");assert.equal(d.monsters(0).length,3);
    const m=put("Silver Fang",1);assert(!await d.destroy(a.zones[1],"effect"));
    await d.attackWith(0,a.zones[2],m);assert(!d.locate(m));assert.equal(d.atkOf(a.zones[2]),0);
  }
  {
    const {d,a,put}=react("Self Tribute");const z=put("Silver Fang"),lp=a.lp;
    await d.destroy(z,"effect");assert(d.locate(z));assert.equal(a.lp,lp-1000);
  }
  {
    const {d,a,put}=react("Self Tribute"),lp=a.lp;
    const first=put("Silver Fang"),second=put("Glassman",0,1),other=put("Kuriboh",0,2);
    await D.H.destroyAll(d,[first,second]);
    assert(d.locate(first)&&d.locate(second));assert.equal(a.lp,lp-1000);
    assert(await d.destroy(other,"effect"));
    assert(await d.destroy(put("Tom Thumb",0,3),"effect"));
    assert(!await d.destroy(first,"battle"));d.turn++;assert(await d.destroy(first,"effect"));
  }
  {
    const {d,a,b,put}=react("Divine Wind");const lp=a.lp;
    await d.runEffect({card:card("Cannon Soldier",1),p:1,resolve:()=>d.damage(0,500,"effect")});
    assert.equal(a.lp,lp);assert.equal(b.lp,lp-1000);
  }
  {
    const {d,a,put}=react("Thirst for Compensation");a.hand.push(card("Glassman"));
    await d.toHand(card("Dark Magician",1),"effect");assert.equal(d.name(a.zones[0].card),"Glassman");
  }
  {
    const {d,a,b}=react("Thirst for Compensation");
    a.hand.push(card("Glassman"),card("Tom Thumb"));
    for(let i=0;i<3;i++)b.deck.push(card("Silver Fang",1));
    await d.drawCards(1,3);assert.equal(d.monsters(0).length,2);
  }
  {
    const {d,a,b}=react("Thirst for Compensation");
    const choose=d.opts.controllers[0].choose;
    d.opts.controllers[0].choose=(d,r)=>r.prompt==="How many monsters?"?1:choose(d,r);
    a.hand.push(card("Glassman"),card("Tom Thumb"));
    b.deck.push(card("Silver Fang",1),card("Kuriboh",1));
    await d.drawCards(1,2);assert.equal(d.monsters(0).length,1);assert.equal(a.hand.length,1);
  }
  {
    const {d,a,b,put}=react("Zombie's Jewel");b.deck.push(card("Glassman",1));
    const spell=card("Dark Hole",1);await d.sendToGrave(spell,"effect");assert(a.hand.includes(spell));assert(!b.deck.length);
  }
  {
    const {d,a,put,play}=setup();a.grave.push(card("Giga-Tech Wolf"),card("Cannon Soldier"));
    a.fusion.push(card("Labyrinth Tank"));await play("Recycling Plant");
    const z=a.zones[0];assert.equal(d.name(z.card),"Labyrinth Tank");assert.equal(a.banished.length,2);
    assert(d.canAttack(z,0));assert.equal(N("Quick Attack"),0);assert(!D.playable(2521));
  }
  {
    const {d,a,put,play}=setup();const z=put("Glassman");await play("Masked Doll");await play("Mask of Brutality");
    const mask=a.zones[6],lp=a.lp;await d.live(mask).standby(d,mask,0);assert.equal(a.lp,lp);assert.equal(d.atkOf(z),2100);
  }
  {
    const {d,a,put,play}=setup();const m=put("Necro Mannequin");
    await play("Negative Energy");await play("Pump Up");await play("Mask of Brutality");
    const mask=a.zones[5];assert(d.atkOf(m)>1100);
    await play("Magical Neutralizing Force Field");
    assert(d.locate(mask)&&!d.live(mask));assert.equal(d.atkOf(m),500);
    await play("Dark Hole");assert(!d.locate(m));
  }
  {
    const {d,a,b,put,play}=setup();a.deck.push(card("Dark Hole"));b.deck.push(card("Sparks",1));
    await play("Spell Sanctuary");assert.equal(a.hand.length,1);assert.equal(b.hand.length,1);
    assert(d.responses(1,{type:"attack",p:0},[]).some(o=>o.card===b.hand[0]));
  }
  {
    const {d,a,b,put}=react("Joyful Doom");put("Silver Fang",1);
    const c=card("Heavy Metal King",1);b.hand.push(c);d.phase="main1";const lp=a.lp;
    await d.doAction(1,d.mainActions(1).find(o=>o.act==="summon"&&o.card===c));assert.equal(a.lp,lp+1200);
  }
  for(const n of ["Spell Transfer","Bounce Spell","Curse Transfer"]){
    const {d,a,b,put}=react(n),lp=a.lp;
    a.deck.push(card("Kuriboh"));const curse=n==="Curse Transfer";
    const s=put(curse?"Just Desserts":"Sparks",1,5);s.faceUp=false;
    put("Glassman",1);await d.doAction(1,{act:"activate",card:s.card,from:"field",zone:s});
    assert.equal(a.lp,lp);assert.equal(b.lp,lp-(curse?500:200));assert.equal(a.hand.length,n==="Spell Transfer"?1:0);
  }
  {
    const {d,a,b,put}=react("Spell Transfer");
    const choose=d.opts.controllers[0].choose;
    d.opts.controllers[0].choose=(d,r)=>r.type==="yesno"?1:choose(d,r);
    const s=put("Sparks",1,5);s.faceUp=false;
    await d.doAction(1,{act:"activate",card:s.card,from:"field",zone:s});
    assert(!d.over&&!a.flags.deckOut);assert.equal(b.lp,7800);
  }
  {
    const {d,a,put}=react("Class System");const m=put("Disgraced Mage",1),t=put("Dark Magician");
    await d.attackWith(1,m,t);assert(!m.negated);assert(a.zones[5]&&!a.zones[5].faceUp);
  }
  {
    const {d,a,b,put}=react("Class System");
    const m=put("Active Guard",1),t=put("Dark Magician");
    d.opts.controllers[1]={choose(d,r){
      if(r.event?.type==="attack")return r.options.findIndex(o=>o.zone===m);
      return controller.choose(d,r);
    }};
    await d.attackWith(1,m,t);
    assert(!a.zones[5]);assert(d.locate(m));assert(!m.negated);
    assert.notEqual(b.flags.safeThrough,d.turn);
  }
  {
    const {d,a,put}=react("Guardian Formation");const m=put("Guardian Sphinx");
    a.deck.push(card("Axe of Despair"));await d.attackWith(1,put("Blue-Eyes White Dragon",1),m);
    assert.equal(a.zones[1],m);assert.equal(d.atkOf(m),2700);
  }
  {
    const {d,a,b,put}=react("Extinction Fist");const m=put("Labyrinth Tank",1),lp=a.lp;
    m.data.materials=[card("Giga-Tech Wolf",1),card("Cannon Soldier",1)];b.grave.push(...m.data.materials);
    await d.attackWith(1,m,null);assert(!d.locate(m));assert.equal(d.monsters(1).length,2);assert.equal(a.lp,lp);
  }
  {
    const {d,a,b,put}=react("Mirage Ruler");const m=put("Glassman"),lp=a.lp;
    d.battleActions=()=>d.attackWith(1,put("Blue-Eyes White Dragon",1),m);
    await d.battlePhase(1);assert.equal(a.zones[0].card,m.card);assert.equal(a.lp,lp-1000);
  }
  {
    const {d,a,b,put}=react("Mirage Spell");const m=put("Glassman"),lp=a.lp;
    const s=put("Shadow Spell",1,5);s.faceUp=false;
    await d.doAction(1,{act:"activate",from:"field",zone:s,card:s.card});
    assert.equal(d.atkOf(m),1100);assert.equal(a.lp,lp+700);
  }
  {
    const {d,a,b,put}=react("Aid to the Doomed");a.zones[5]=null;
    a.hand.push(card("Aid to the Doomed"),card("Silver Fang"),card("Glassman"));
    await d.destroy(put("Kuriboh"),"effect");assert(d.flags.endBattle);assert(!a.hand.length);
  }
  {
    const {d,a,b,put,play}=setup();const m=put("Brigadier of Landstar"),t=put("Silver Fang",1);
    await play("Landstar Shot");assert.equal(d.atkOf(m),1500);await d.destroy(m,"effect");assert.equal(d.atkOf(t),800);
  }
  {
    const {d,a,b,put,play}=setup();put("Big Bang Blow");put("Silver Fang",1);const lp=b.lp;
    const wearer=put("Glassman",0,1);
    a.deck.push(card("Big Bang Dragon Blow"));
    await play("The Claw of Hermos");const s=a.zones.find(z=>z?.equippedTo===wearer);
    assert(s);assert(!a.zones[0]);assert.equal(s.card.no,N("Big Bang Dragon Blow"));
    assert(d.responses(0,{type:"attack",p:1},[]).some(o=>o.zone===s));
    await use(d,s);assert.equal(b.lp,lp-1200);
  }
  for(const from of ["set","hand"]){
    const {d,a,put,play}=setup();
    const wearer=put("Red-Eyes B. Dragon");
    if(from==="set")put("Big Bang Dragon Blow",0,5).faceUp=false;
    else a.hand.push(card("Big Bang Dragon Blow"));
    a.hand.push(card("Big Bang Blow"));
    assert(!d.mainActions(0).some(o=>o.act==="activate"&&o.card.no===N("Big Bang Dragon Blow")));
    await play("The Claw of Hermos");
    assert(a.zones.some(z=>z?.equippedTo===wearer&&z.card.no===N("Big Bang Dragon Blow")));
    assert(a.grave.some(c=>c.no===N("Big Bang Blow")));
  }
  {
    const {d,a,put,play}=setup();put("Psychic Armor Head");await play("Data Brain");
    d.turnPlayer=1;const c=card("Dark Hole",1);d.players[1].hand.push(c);
    await d.doAction(1,{act:"activate",card:c,from:"hand"});d.turnPlayer=0;d.turn++;
    const z=put("Glassman",1),o=d.mainActions(0).find(o=>o.act==="grave-effect");
    assert(o);await d.doAction(0,o);assert(!d.locate(z));
  }
  {
    const {d,a,put,play}=setup();const z=put("Trap Buster"),m=put("Glassman",0,1);
    const s=put("Mirror Force",1,5);s.faceUp=false;await d.doAction(1,{act:"activate",zone:s,card:s.card,from:"field"});
    assert(d.locate(z)&&d.locate(m));
  }
  {
    const {d,a,put,play}=setup();d.phase="battle";await play("Turn Jump");assert.equal(d.turn,8);assert.equal(d.turnPlayer,0);
  }
  {
    const {d,a,b,put,play}=setup();const lp=a.lp;
    b.hand.push(card("Sparks",1));
    d.opts.controllers[0]={choose(d,r){
      if(r.prompt==="Declare a Spell.")return r.options.findIndex(o=>o.label==="Sparks");
      return controller.choose(d,r);
    }};
    await play("Hand Control");assert.equal(a.lp,lp-200);
  }
  {
    const {d,a,put,trap}=setup();a.grave.push(card("Glassman"));await trap("Take One Chance");
    assert.equal(d.name(a.zones[0].card),"Glassman");
  }
  for(const n of ["Martyr Curse","Mirror Tablet"]){
    const {d,a,put}=react(n);const m=put("Silver Fang",1);
    const ally=put(n==="Martyr Curse"?"Dark Magician":"Glassman",0,1),atk=d.atkOf(ally);
    await d.attackWith(1,m,put("Kuriboh"));assert(!d.locate(m));assert.equal(d.atkOf(ally),atk);
  }
  {
    const {d,a,put,play}=setup();put("The Legendary Gambler",1,5);const z=put("Silver Fang");
    await play("Graceful Dice");assert.equal(d.atkOf(z),1200);
  }
  {
    const {d,a,put,play}=setup();const old=put("Silver Fang"),fresh=put("Glassman",0,1);
    fresh.placedTurn=d.turn;a.deck.push(card("Kuriboh"));let phases=0;
    await d.summoned(0,fresh,"normal");
    d.mainPhase=async()=>{
      if(d.phase==="main1")return "battle";
      await play("Surprise Attack from Beyond");return "end";
    };
    d.battleActions=async()=>{
      phases++;assert(d.canAttack(fresh,0));assert.equal(d.canAttack(old,0),phases===1);
      fresh.attacks++;
    };
    await d.playTurn();assert.equal(phases,2);assert.equal(d.phase,"end");
  }
  for(const [turn,phase,battled] of [[0,"main2",true],[2,"main1",false],[2,"main2",false]]){
    const {d,a,put}=setup();d.turn=turn;d.phase=phase;
    if(battled)a.flags.battledTurn=turn;
    await d.summoned(0,put("Glassman"),"normal");
    const c=card("Surprise Attack from Beyond");a.hand.push(c);
    assert(!d.mainActions(0).some(o=>o.card===c&&o.act==="activate"));
  }
  {
    const {d,put,play}=setup();const m=put("Dark Magician");
    await play("Pump Up");await play("Negative Energy Generator");
    assert.equal(d.atkOf(m),15000);await d.finishTurn();assert.equal(d.atkOf(m),7500);
  }
  {
    const {d,a,put,trap}=setup();await trap("Limit Tribute");
    for(let i=0;i<3;i++)put("Glassman",0,i);
    a.deck.push(card("Air Fortress Ziggurat"));const c=card("Sky Union");a.hand.push(c);
    const available=()=>d.mainActions(0).some(o=>o.act==="activate"&&o.card===c);
    assert(!available());await d.destroy(a.zones[5],"effect");assert(available());
  }
  for(const mode of ["none","opponent","down","up"]){
    const {d,a,b,put}=react("Guardian Force");
    if(mode!=="none")put("Guardian Sphinx",mode==="opponent"?1:0).faceUp=mode!=="down";
    if(mode==="up")a.grave.push(card("Guardian Sphinx"));
    const s=card("Sparks",1),lp=a.lp;b.hand.push(s);
    await d.doAction(1,{act:"activate",from:"hand",card:s});
    assert.equal(a.lp,mode==="up"?lp:lp-200);
  }
  for(const n of ["Lightning Saber","Masked Doll"]){
    const {d,a,b,put}=react("Bounce Spell");
    const mine=put("Silver Fang"),theirs=put("Glassman",1);
    const spell=card(n,1);b.hand.push(spell);
    d.opts.controllers[1]={choose(d,r){return r.type==="zones"?1:controller.choose(d,r);}};
    await d.doAction(1,{act:"activate",from:"hand",card:spell});
    const slot=d.zoneOf(spell);assert.equal(slot.p,0);assert.equal(spell.owner,1);
    if(n==="Lightning Saber"){
      assert.equal(slot.z.equippedTo,mine);assert.equal(d.atkOf(mine),1500);assert.equal(d.atkOf(theirs),1100);
    }else assert.equal(d.liveWith("maskGuard",0),slot.z);
    await d.destroy(slot.z,"effect");assert(b.grave.includes(spell));assert.equal(d.atkOf(mine),1200);
  }
  {
    const {d,a,b,put,play}=setup();
    const m=put("Silver Fang");await play("Time Travel");
    const delayed=card("Glassman");delayed.spindle={p:0,turn:5};a.grave.push(delayed);
    const doomed=put("Kuriboh",0,1);doomed.data.destroyAtEnd=d.turn;
    const poison=put("Poison Butterfly",1),lp=b.lp;
    const deck=card("Dark Magician");a.deck.push(deck);b.flags.skipDraws=2;
    d.phase="battle";await play("Turn Jump");
    assert.equal(d.turn,8);assert.equal(d.phase,"battle");assert.equal(d.turnPlayer,0);
    assert.equal(a.zones[0].card,m.card);assert(!d.closed(0,0));assert(d.zoneOf(delayed));
    assert(a.grave.includes(doomed.card));assert(d.locate(poison));assert.equal(b.lp,lp-1500);
    assert.equal(a.deck[0],deck);assert.equal(b.flags.skipDraws,0);assert(!d.over);
  }
  {
    const {a,b,play}=setup();b.hand.push(card("Glassman",1));
    await play("Card Exchange");assert.equal(a.hand.length,1);assert.equal(b.hand.length,0);
  }
  console.log("Anime cards, effects, booster pulls and duel rewards passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
