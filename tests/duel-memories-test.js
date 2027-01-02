"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/duel-cards");
require("../game/duel-engine");
require("../game/duel");
require("../game/kame-game");
const D=DuelMonsters,N=D.numberOf;
// Check the published audit against the actual save IDs and shop inventory.
const rows=require("node:fs").readFileSync(require("node:path").join(__dirname,"../docs/duel-card-audit.csv"),"utf8").trimEnd().split("\n").slice(1);
const ids=new Set(),added=[];
for(const row of rows){
  const id=Number(row.split(",",1)[0]),name=YUGIOH_CARDS.cards[id][0],pack=KameGame.packOf(id);
  const quoted=/[",]/.test(name)?'"'+name.replaceAll('"','""')+'"':name;
  const status=YUGIOH_CARDS.memories.includes(id)?"added":"existing";
  assert(row.startsWith([id,quoted,pack,status,""].join(",")),name);
  assert(!ids.has(id)&&D.playable(id)&&N(name)===id,name);
  ids.add(id);
  if(status==="added"){
    added.push(id);assert(D.effectOf(id),name);
    assert(row.includes("https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Episode_"),name);
  }
}
assert.equal(added.length,143);
assert.equal(ids.size,1968+added.length);
assert.deepEqual(ids,new Set([...Object.keys(YUGIOH_CARDS.packById).map(Number),996,999,1000,1001,1956,1957,1958,2181,2213]));
const card=(name,p=0)=>{assert(N(name),name);return D.newCard(N(name),p);};
const controller={choose(d,r){
  if(r.type==="respond")return r.options.findIndex(o=>o.pass);
  if(r.type==="main")return r.options.findIndex(o=>o.act==="end");
  if(r.type==="yesno")return 0;
  return r.max>1?Array.from({length:r.max},(_,i)=>i):0;
}};
function setup(){
  const d=D.create({decks:[[],[]],controllers:[controller,controller],rng:()=>0});
  d.turn=2;d.phase="main1";
  const [a,b]=d.players;
  function put(name,i=0,p=0){return d.players[p].zones[i]=D.newZone(card(name,p),{placedTurn:d.turn});}
  async function play(name){
    const c=card(name);a.hand.push(c);
    const action=d.mainActions(0).find(o=>o.card===c&&o.act==="activate");
    assert(action,name);await d.doAction(0,action);
  }
  return {a,b,d,put,play};
}
(async()=>{
  for(const n of added){
    const key=KameGame.packOf(n);
    assert(D.playable(n));
    if(n===2181||n===2213){assert.equal(key,undefined);continue;}
    assert(key);
    assert.deepEqual(KameGame.sources(n).packs,[key]);
  }
  {
    const {a,d}=setup();
    a.deck.push(card("Kuriboh"),card("Kuriboh"));
    for(let i=0;i<2;i++)await d.specialSummon(0,card("Ipiria"));
    assert.equal(a.hand.length,1);
  }
  {
    const {a,b,d,put}=setup();
    const z=put("Silent Magician LV4");
    b.deck.push(...Array.from({length:7},()=>card("Kuriboh",1)));
    a.deck.push(card("Silent Magician LV8"));
    await d.drawCards(1,2);
    assert.equal(d.atkOf(z),1500);
    for(let i=0;i<5;i++)await d.drawCards(1,1);
    assert.equal(d.atkOf(z),3500);
    d.turn+=2;await d.live(z).standby(d,z,0);
    assert.equal(a.zones[0]?.card.no,N("Silent Magician LV8"));
  }
  {
    const {a,d}=setup();
    a.banished.push(card("Giant Rex"));
    await d.banish(card("Giant Rex"),"effect");
    assert.equal(d.atkOf(a.zones[0]),2200);
    assert(!d.canAttack(a.zones[0],0));
  }
  {
    const {a,b,play}=setup();
    a.hand.push(card("Kuriboh"),card("Giant Rex"));
    a.deck.push(card("Dark Hole"),card("Raigeki"));
    await play("Gold Moon Coin");
    assert.equal(a.hand.length,2);assert.equal(b.hand.length,2);
    assert(b.hand.every(c=>c.owner===0));
  }
  {
    const {a,d,put,play}=setup();
    const z=put("Dark Magician"),m=put("Magician of Faith",1);
    await play("Magicians Unite");
    assert.equal(d.atkOf(z),3000);assert(!d.canAttack(m,0));assert(d.canAttack(z,0));
    const t=put("Toon Goblin Attack Force",2);t.attacks=1;t.placedTurn=1;
    put("Toon World",5);
    await play("Toon Rollback");
    assert(d.canAttack(t,0));t.attacks++;assert(!d.canAttack(t,0));
  }
  {
    const {a,d,play}=setup();a.hand.push(card("Kuriboh"),card("Dark Magician"));a.deck.push(card("Raigeki"));
    await play("Left Arm Offering");
    assert.equal(a.banished.length,2);assert.equal(a.hand[0].no,N("Raigeki"));
    assert(!d.mainActions(0).some(o=>o.act==="set-spell"));
  }
  {
    const {a,d,put}=setup();
    for(const [i,name] of ["Slifer the Sky Dragon","Obelisk the Tormentor","The Winged Dragon of Ra"].entries())put(name,i);
    const c=card("Holactie the Creator of Light");a.hand.push(c);
    const action=d.mainActions(0).find(o=>o.act==="special-hand"&&o.card===c);
    assert(action);await d.doAction(0,action);
    assert.equal(d.over?.winner,0);assert.equal(a.grave.length,3);
  }
  {
    const {d,a,play}=setup();
    const lp=a.lp;
    a.grave.push(card("Kuriboh"),card("Dark Magician"),card("Silent Magician LV8"));
    await play("Soul Charge");
    assert.equal(a.lp,lp-2000);assert.equal(d.monsters(0).length,2);
    assert(!d.mainActions(0).some(o=>o.act==="battle"));
    a.hand.push(card("Soul Charge"));
    assert(!d.mainActions(0).some(o=>o.act==="activate"));
  }
  {
    const {d,a,b,play,put}=setup();
    const lp=a.lp,m=put("Kuriboh",0,1);put("Dark Magician",1,1);
    await play("Gingerbread House");
    const house=a.zones[5];d.turnPlayer=1;
    await d.live(house).standby(d,house,0);
    await d.live(house).standby(d,house,0);
    assert.equal(b.grave.length,1);assert.equal(a.lp,lp+500);
    await d.destroy(house,"effect");assert.equal(d.atkOf(m),900);
  }
  {
    const {d,a,put}=setup();
    const z=put("Orgoth the Relentless");
    const base=d.atkOf(z);a.deck.push(card("Kuriboh"),card("Kuriboh"));
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="ignition"));
    assert.equal(d.atkOf(z),base+300);assert.equal(z.data.directTurn,d.turn);
    assert.equal(a.hand.length,2);assert(!await d.destroy(z,"battle"));
    d.turn++;assert(!await d.destroy(z,"effect"));
    d.turn++;assert(await d.destroy(z,"effect"));
  }
  {
    const {d,a,b,put,play}=setup();
    b.banished.push(card("Kuriboh",1));
    a.deck.push(card("Valkyrie Brunhilde"));
    a.grave.push(card("Valkyrie Dritte"));b.grave.push(card("Kuriboh",1));
    const lp=a.lp;await play("Final Light");
    assert.equal(a.lp,lp-1000);assert.equal(a.hand[0].no,N("Valkyrie Brunhilde"));
    assert.equal(d.atkOf(a.zones[0]),D.card.atk(N("Valkyrie Dritte"))+200);
    assert.equal(b.zones[0].card.no,N("Kuriboh"));
    await d.specialSummon(0,card("Valkyrie Zweite"));assert(!b.zones[0]);
    const z=put("Valkyrie Brunhilde",2);await d.notify({type:"attack",p:1});
    assert.equal(d.defOf(z),D.card.def(z.card.no)-1000);
    assert(!await d.destroy(a.zones[0],"battle"));
  }
  {
    const {d,a,put}=setup();const z=put("Kuribandit");
    a.deck.push(card("Raigeki"),...Array.from({length:4},()=>card("Kuriboh")));
    await d.summoned(0,z,"normal");await d.live(z).endPhase(d,z,0);
    assert.equal(a.hand[0].no,N("Raigeki"));assert.equal(a.grave.length,5);
  }
  {
    const {d,a,b,put}=setup();const z=put("Gandora the Dragon of Destruction");
    put("Kuriboh",0,1);const lp=a.lp;
    await d.summoned(0,z,"normal");await d.doAction(0,d.mainActions(0).find(o=>o.act==="ignition"));
    assert.equal(a.lp,lp/2);assert.equal(b.banished.length,1);assert.equal(d.atkOf(z),300);
    await d.live(z).endPhase(d,z,0);assert.equal(a.grave[0],z.card);
  }
  {
    const {d,a,b,play,put}=setup();
    const c="Golden Castle of Stromberg";
    a.deck.push(card("Iron Hans"),card("Iron Knight"),...Array.from({length:10},()=>card("Giant Rex")));
    await play(c);
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="ignition"));
    const z=a.zones[10];
    assert.equal(d.atkOf(a.zones[0]),2200);assert.equal(d.atkOf(a.zones[1]),700);
    assert(a.normalSummoned);
    const attacker=put("Dark Magician",0,1),lp=b.lp;
    await d.notify({type:"attack",attacker,p:1});
    assert.equal(b.lp,lp-1250);
    await d.live(z).standby(d,z,0);assert.equal(a.banished.length,10);
    assert(a.banished.every(c=>c.faceDown));
    d.turn+=2;await d.live(z).standby(d,z,0);assert(!a.zones[10]);
  }
  {
    const {d,a,put,play}=setup();
    await d.specialSummon(0,card("Kuriboh"));
    const m=put("Dark Magician",1),w=put("Iron Knight",2);
    await play("The Seal of Orichalcos");
    const z=a.zones[10];assert(!a.zones[0]);assert.equal(d.atkOf(m),3000);
    assert(!d.canBeAttacked(w,0));assert(d.canBeAttacked(m,0));
    assert(!await d.destroy(z,"effect"));assert(await d.destroy(z,"effect"));
    a.hand.push(card("The Seal of Orichalcos"));assert(!d.mainActions(0).some(o=>o.act==="activate"));
  }
  {
    const {d,a,b,play,put}=setup();
    const z=put("Dark Magician"),f=card("Amulet Dragon");
    a.fusion.push(f);b.grave.push(card("Raigeki",1));
    assert(!await d.specialSummon(0,f));
    assert(!D.fusionsFrom(d,0,[z.card,card("Kuriboh")]).length);
    assert.equal(D.fusionsFrom(d,0,[z.card,card("Blue-Eyes White Dragon")]).length,1);
    await play("The Eye of Timaeus");
    const dragon=a.zones[0];assert.equal(dragon.card,f);
    assert.equal(d.atkOf(dragon),D.card.atk(f.no)+100);
    await d.destroy(dragon,"effect");assert.equal(a.zones[0].card,z.card);
    assert(!await d.specialSummon(0,f));
  }
  {
    const {d,a,b,play,put}=setup();
    const f=card("Doom Virus Dragon");a.fusion.push(f);
    a.hand.push(card("Crush Card Virus"));b.hand.push(card("Dark Magician",1));
    put("Kuriboh",0,1);put("Dark Magician",1,1);
    assert(!await d.specialSummon(0,f));
    await play("The Fang of Critias");assert.equal(a.zones[0].card,f);
    assert.equal(b.grave.length,2);b.deck.push(card("Dark Magician",1),card("Dark Magician",1));
    d.turn+=5;await d.drawCards(1,1);assert(!b.hand.length);
    d.turn++;await d.drawCards(1,1);assert.equal(b.hand.length,1);
  }
  {
    const {d,a,play,put}=setup();
    a.fusion.push(card("Mirror Force Dragon"));put("Mirror Force",5).faceUp=false;
    await play("The Fang of Critias");
    const attacker=put("Kuriboh",0,1);
    assert(!d.responses(0,{type:"attack",p:1,attacker,target:null},[]).length);
    const ev={type:"attack",p:1,attacker,target:a.zones[0]};
    const o=d.responses(0,ev,[])[0];assert(o);
    await d.buildChain([await d.activate(0,o,null,ev)],ev);
    assert(!d.locate(attacker));
  }
  for(const [name,material] of [["Red-Eyes Black Dragon Sword","Blue-Eyes White Dragon"],["Rocket Hermos Cannon","Iron Hans"],["Time Magic Hammer","Dark Magician"],["Goddess Bow","Iron Knight"]]){
    const {a,b,d,put,play}=setup();
    const m=put("Kuriboh"),enemy=put("Dark Magician",0,1);
    a.hand.push(card(material));a.fusion.push(card(name));
    await play("The Claw of Hermos");
    const eq=m.links[0]?.from;assert.equal(eq?.card.no,N(name),name);
    assert.equal(eq.equippedTo,m);
    d.phase="battle";
    if(name==="Red-Eyes Black Dragon Sword")assert.equal(d.atkOf(m),1800);
    if(name==="Time Magic Hammer"){
      await d.attackWith(0,m,enemy);assert.equal(b.banished[0],enemy.card);assert.equal(enemy.card.hammer.turn,3);
    }
    if(name==="Goddess Bow"){
      const link={};await d.notify({type:"activated",p:1,link,card:card("Kuriboh",1)});
      assert(link.negated);
    }
    if(material.startsWith("Iron")){
      m.attacks=1;assert(d.canAttack(m,0));m.attacks++;assert(!d.canAttack(m,0));
    }
  }
  {
    const {d,a,b,put}=setup();
    const ra="The Winged Dragon of Ra",sphere=card(ra+" - Sphere Mode"),bird=card(ra+" - Immortal Phoenix");
    a.hand.push(sphere);a.deck.push(card(ra));a.grave.push(bird);
    for(let i=0;i<3;i++)put("Kuriboh",i,1);
    const act=d.mainActions(0).find(o=>o.act==="summon");assert(act);
    await d.doAction(0,act);assert.equal(b.grave.length,3);
    const z=b.zones[0];assert.equal(z.card,sphere);
    assert(!d.canAttack(z,1));assert(!d.canBeAttacked(z,1));
    assert.equal(z.data.returnAtEnd.turn,3);await d.takeControl(z,0);
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="ignition"));
    const god=a.zones[0];assert.equal(d.atkOf(god),4000);assert.equal(d.defOf(god),4000);
    await d.destroy(god,"effect");assert.equal(a.zones[0].card,bird);
    await d.live(a.zones[0]).endPhase(d,a.zones[0],0);assert.equal(a.zones[0].card,sphere);
  }
  {
    const {a,b,d,play,put}=setup();
    a.hand.push(card("Paladin of Dark Dragon"),card("Iron Hans"));
    a.deck.push(card("Red-Eyes Transmigration"));
    await play("Dark Dragon Ritual");assert.equal(a.zones[0].card.no,N("Paladin of Dark Dragon"));
    assert(!d.mainActions(0).some(o=>o.act==="grave-effect"));
    d.turn+=2;
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="grave-effect"));
    assert.equal(a.hand[0].no,N("Red-Eyes Transmigration"));
    a.grave.push(card("Holding Legs"));
    const mirror=put("Mirror Force",5,1);mirror.faceUp=false;mirror.placedTurn=1;
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="grave-effect"));
    assert.equal(mirror.data.lockedThrough,d.turn+1);
    b.grave.push(card("Electromagnetic Turtle",1));d.phase="battle";
    const ev={type:"battle-start",p:0};
    const response=d.responses(1,ev,[]).find(o=>o.from==="grave");
    assert(response);await d.buildChain([await d.activate(1,response,null,ev)],ev);
    assert(d.flags.endBattle);
  }
  {
    const {a,b,d,play,put}=setup();
    a.hand.push(card("Lord of the Red"));a.grave.push(card("Red-Eyes B. Dragon"),card("Red-Eyes B. Dragon"));
    await play("Red-Eyes Transmigration");assert.equal(a.banished.length,2);
    const m=a.zones[0];assert.equal(m.card.no,N("Lord of the Red"));
    await play("Clockwork Night");assert.equal(d.stats(m).type,D.typeNo("Machine"));
    assert.equal(d.atkOf(m),2900);
    const c=card("Berserker Soul");
    a.hand.push(c,card("Kuriboh"));a.deck.push(card("Kuriboh"),card("Iron Hans"),card("Dark Hole"));
    const ev={type:"battle-damage",p:1,direct:true,amount:1000};
    d.phase="battle";d.inDamageStep=true;
    const o=d.responses(0,ev,[]).find(o=>o.card===c);assert(o);
    const lp=b.lp;await d.buildChain([await d.activate(0,o,null,ev)],ev);assert.equal(b.lp,lp-1000);
    assert.equal(a.deck[0].no,N("Dark Hole"));assert.equal(a.hand.length,0);
  }
  {
    const {d,a,b,put,play}=setup();
    const victim=put("Kuriboh",0,1),own=put("Dark Magician");
    a.hand.push(card("Rebellion"));d.phase="battle";
    const action=d.responses(0,null,[]).find(o=>o.card===a.hand[0]);
    assert(action);await d.doAction(0,{...action,act:"activate"});
    assert(!d.canAttack(own,0));assert.equal(d.controllerOf(victim),0);
    a.hand.push(card("Anti-Magic Arrows"));
    assert(!d.responses(0,null,[]).some(o=>o.card===a.hand[0]));
    const ev={type:"battle-start",p:0},arrows=d.responses(0,ev,[]).find(o=>o.card===a.hand[0]);
    assert(arrows);
    const link=await d.activate(0,arrows,null,ev);assert(link.unanswerable);
    await d.buildChain([link],ev);
    b.hand.push(card("Mystical Space Typhoon",1));d.turnPlayer=1;
    assert(!d.responses(1,null,[]).some(o=>o.card===b.hand[0]));
  }
  {
    const {d,a,b,play}=setup();
    a.deck.push(card("Ipiria"),card("Dark Magician"),card("Kuriboh"));
    await play("Card of Demise");assert.equal(a.hand.length,3);
    assert(!await d.specialSummon(0,a.hand[0]));
    const lp=b.lp;await d.damage(1,800,"effect");assert.equal(b.lp,lp);
  }
  {
    const {d,a,b,play,put}=setup();
    const m=put("Kuriboh");a.deck.push(card("Dimension Dice"),card("Orgoth the Relentless"));
    await play("Dice Dungeon");assert.equal(a.hand[0].no,N("Dimension Dice"));
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="activate"));
    assert.equal(a.zones[0].card.no,N("Orgoth the Relentless"));
    await d.notify({type:"battle-start",p:0});assert.equal(d.atkOf(a.zones[0]),1500);
  }
  {
    const {d,a,b,put}=setup();
    const trap=put("Relay Soul",5);trap.faceUp=false;trap.placedTurn=1;
    a.hand.push(card("Kuriboh"));const lp=a.lp;
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="activate"));assert(a.zones[0]);
    await d.damage(0,500,"effect");assert.equal(a.lp,lp);
    await d.toHand(a.zones[0].card,"effect");assert.equal(d.over?.winner,1);
  }
  {
    const {a,d,play,put}=setup();
    put("Curse of Dragon");
    for(const n of ["Kuribah","Kuribee","Kuriboo","Kuribeh","Kuriboh","Kuribabylon"])a.deck.push(card(n));
    await play("Five Star Twilight");assert.equal(d.monsters(0).length,5);
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="ignition"&&o.zone.card.no===N("Kuribah")));
    assert.equal(a.zones[0].card.no,N("Kuribabylon"));
    assert.equal(d.atkOf(a.zones[0]),3000);
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="ignition"));
    assert.equal(d.monsters(0).length,5);
  }
  {
    const {a,b,d,play,put}=setup();
    for(const n of ["Valkyrie Erste","Valkyrie Zweite","Valkyrie Brunhilde"])a.hand.push(card(n));
    a.grave.push(card("Mischief of the Time Goddess"));await play("Ride of the Valkyries");
    assert.equal(a.flags.rideSafe,d.turn+1);
    assert.equal(a.hand[0].no,N("Mischief of the Time Goddess"));
    d.phase="battle";
    const e={type:"battle-end",p:0};const o=d.responses(0,e,[]).find(o=>o.card===a.hand[0]);assert(o);
    await d.buildChain([await d.activate(0,o,null,e)],e);assert.equal(a.flags.mischief,d.turn);
  }
  {
    const {a,b,d,play,put}=setup();
    for(const n of ["Queen's Knight","King's Knight","Jack's Knight"])a.hand.push(card(n));
    a.deck.push(card("Royal Straight Slasher"));
    await play("Royal Straight");assert.equal(a.zones[0].card.no,N("Royal Straight Slasher"));
    await d.destroy(a.zones[0],"battle");assert.equal(d.monsters(0).length,3);
  }
  {
    const {a,b,d,play,put}=setup();
    put("Valkyrie Dritte");put("Kuriboh",0,1);a.deck.push(card("Goddess Verdande's Guidance"),card("Goddess Urd's Verdict"));
    await play("Goddess Skuld's Oracle");assert.equal(a.hand[0].no,N("Goddess Verdande's Guidance"));
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="activate"));
    assert.equal(a.hand[0].no,N("Goddess Urd's Verdict"));
    await play("Valkyrie's Embrace");assert(a.zones[0].defense);assert.equal(b.banished.length,1);
  }
  {
    const {d,a,put,play}=setup();
    put("Iron Hans");a.hand.push(...["The Fang of Critias","The Eye of Timaeus","The Claw of Hermos"].map(n=>card(n)));
    for(const n of ["Critias","Hermos","Timaeus"])a.deck.push(card("Legendary Knight "+n));
    const boss=card("Timaeus the Knight of Destiny");a.fusion.push(boss);const lp=a.lp;
    await play("Legend of Heart");
    assert.equal(a.lp,lp-2000);assert.equal(a.banished.length,3);
    assert.equal(d.monsters(0).length,3);
    assert(!D.fusionsFrom(d,0,d.monsters(0).map(m=>m.card)).length);
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="contact"));
    assert.equal(a.zones[0].card,boss);
    await d.destroy(a.zones[0],"battle");assert.equal(d.monsters(0).length,3);
  }
  {
    const {d,a,b,put}=setup();
    put("Dark Sanctuary",10);const board=put("Destiny Board",5);d.turnPlayer=1;
    for(const letter of "INAL")a.deck.push(card('Spirit Message "'+letter+'"'));
    for(let i=0;i<4;i++)await d.live(board).endPhase(d,board,0);
    assert.equal(d.monsters(0).length,4);assert.equal(d.over?.winner,0);
  }
  {
    const {d,a,b,put}=setup();
    const m=put("Iron Knight",0,1);
    await d.specialSummon(0,card("Holding Arms"));
    const arms=a.zones[0];assert(m.negated);assert(!d.canAttack(m,1));
    assert(!await d.destroy(arms,"effect"));await d.toHand(arms.card,"effect");
    assert(!m.negated);assert(d.canAttack(m,1));
  }
  {
    const {d,a,b,put,play}=setup();
    put("Golden Castle of Stromberg",10);
    a.deck.push(card("Pumpkin Carriage"),card("Glass Slippers"));
    await d.specialSummon(0,card("Prinzessin"));
    const princess=a.zones[0];assert.equal(d.atkOf(princess),1300);
    assert(!await d.destroy(a.zones[10],"effect"));
    const m=put("Iron Hans",0,1);d.opts.controllers[0]={choose:(d,r)=>r.type==="zones"?r.options.findIndex(o=>o.zone===m):0};await d.live(princess).onBattleDamage(d,princess,0,null);
    assert.equal(d.atkOf(m),200);assert(!d.canAttack(m,1));
  }
  {
    const {d,a,b,put,play}=setup();
    const z=put("Dark Magician");await play("Dragon Nails");
    assert.equal(d.atkOf(z),3100);await d.destroy(z,"battle");
    assert.equal(a.zones[0].card,z.card);assert.equal(d.atkOf(a.zones[0]),3100);
    await d.destroy(a.zones[5],"effect");assert.equal(a.banished.length,1);
  }
  {
    const {d,a,b,put,play}=setup();
    const z=put("Kuriboh"),m=put("Dark Magician",0,1);
    a.grave.push(card("Kuriboh"));b.grave.push(card("Kuriboh",1));
    a.hand.push(card("Blue-Eyes White Dragon"));
    await play("Tribute Burial");
    const choice=d.mainActions(0).find(o=>o.burial);assert(choice);await d.doAction(0,choice);
    assert.equal(a.banished.length,1);assert.equal(b.banished.length,1);assert(d.locate(z));
    assert.equal(d.monsters(0).length,2);
  }
  {
    const {d,a,b,put,play}=setup();
    put("Toon World",5);put("Toon Goblin Attack Force");b.grave.push(card("Mirror Force",1));
    await play("Mimicat");
    const mirror=a.zones.find(t=>t?.card.no===N("Mirror Force"));assert(mirror&&!mirror.faceUp);
    assert.equal(mirror.card.owner,1);
  }
  {
    const {d,a,b,put}=setup();
    const victim=put("Kuriboh",0,1);put("Doomcaliber Knight",1,1);put("Orgoth the Relentless");
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="ignition"));
    assert.equal(b.grave.length,1);assert(!a.zones[0]);assert(d.locate(victim));
  }
  {
    const {d,a,b,put}=setup();
    const m=put("Penguin Torpedo");const enemy=put("Kuriboh",0,1);
    await d.attackWith(0,m,null);
    assert.equal(d.controllerOf(enemy),0);assert(!d.canAttack(enemy,0));assert(!d.locate(m));
  }
  {
    // A Battle Step hand effect must appear as an activation, never an attacker.
    const {d,a}=setup();a.hand.push(card("Juragedo"));d.phase="battle";
    const ai=D.ai(),lp=a.lp;
    d.opts.controllers[0]={choose(duel,r){
      if(r.type==="battle"){
        const i=ai.choose(duel,r);
        assert(r.options[i]?.end||r.options[i]?.zone&&!r.options[i].act);
        const hand=r.options.findIndex(o=>o.act==="hand-effect");
        if(hand>=0)return hand;
        return r.options.findIndex(o=>o.end);
      }
      return controller.choose(duel,r);
    }};
    await d.battlePhase(0);
    assert.equal(a.lp,lp+1000);assert.equal(a.zones[0].card.no,N("Juragedo"));
  }
  {
    const {d,a,b,put}=setup();
    const trap=put("Dark Spell Regeneration",0);
    d.take(trap.card);a.grave.push(trap.card,card("The Winged Dragon of Ra"));
    a.hand.push(card("Monster Reborn"));put("Iron Hans",0,1);
    const o=d.mainActions(0).find(o=>o.act==="grave-effect");assert(o);
    await d.doAction(0,o);
    assert.equal(a.zones[0].card.no,N("The Winged Dragon of Ra"));
    assert.equal(b.grave.length,1);assert.equal(a.banished[0],trap.card);
  }
  {
    const {d,a,put,play}=setup();
    const z=put("Dark Magician");
    const trap=put("Black Illusion",5);trap.faceUp=false;trap.placedTurn=1;
    await d.doAction(0,d.mainActions(0).find(o=>o.act==="activate"));
    assert(z.negated);assert(!await d.destroy(z,"battle"));
  }
  console.log("Duel Memories sources, triggers, summons, targeting and costs passed");
})();
