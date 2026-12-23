"use strict";
const assert=require("node:assert/strict");
global.window=global;
for (const file of ["data/duel-cards","data/duel-skill-list","game/duel-engine","game/duel-abilities","game/duel"]) require("../"+file);
const S=DuelSkills,D=DuelMonsters,N=D.numberOf;
const choose={choose(d,r) {
  if (r.type==="respond") return r.options.findIndex(o=>o.pass);
  if (r.type==="main") return r.options.findIndex(o=>o.act==="end");
  return r.max>1 ? Array.from({length:r.max},(_,i)=>i) : 0;
}};
function card(n,p=0) {
  assert(N(n),n);
  return D.newCard(N(n),p);
}
function duel(id,opponent) {
  const s=S.byId.get(id), realm={};
  if (s.item) realm.itemHolders={[id]:"player"};
  else S.win(realm,s.owner);
  // Exercise archived effects in isolation without enabling them in real matches.
  const loadout=S.loadout;
  let d;
  try {
    if (!s.item) S.loadout=(r,p)=>p==="player"?[id]:loadout(r,p);
    d=D.create({decks:[[],[]],controllers:[choose,choose],rng:()=>0.75,skillContext:{realm,opponent,skill:id}});
  } finally { S.loadout=loadout; }
  d.phase="main1";
  assert(d.skills.has(0,id));
  return d;
}
const give=(d,pile,...cards)=>d.players[0][pile].push(...cards.map(n=>card(n)));
async function field(d,n,p=0) {
  const c=card(n,p);
  d.players[p].hand.push(c);
  return d.placeMonster(p,c);
}
async function use(d,id) {
  assert(d.skills.actions(0).some(a=>a.id===id),id);
  await d.skills.use(0,id);
  assert(!d.skills.ready(0,id),id);
}
async function test(){
  assert.equal(S.byId.size,48);
  assert.equal(S.items.length,7);
  const r={trunk:{}};
  DuelClub.prepare(r);
  assert.deepEqual(S.loadout(r,"player","dark"),[]);
  r.skillWins=["yugi"];
  assert.deepEqual(S.win(r,"yugi"),[]);
  assert.deepEqual(S.loadout(r,"player","puzzle"),[]);
  assert.deepEqual(S.loadout(r,"yugi"),["puzzle"]);
  r.decks[0].skill="dark";
  r.decks[1].skill="puzzle";
  r.decks[2].skill="grit";
  r.itemHolders={puzzle:"player"};
  const saved={trunk:{}};
  DuelClub.restore(saved,JSON.parse(JSON.stringify(r)));
  assert.equal(saved.decks[0].skill,"dark");
  assert.equal(saved.decks[1].skill,undefined);
  assert.equal(saved.decks[2].skill,undefined);
  assert.deepEqual(S.loadout(saved,"player","dark"),["puzzle"]);
  assert.deepEqual(S.loadout(saved,"yugi"),[]);
  const live=D.create({decks:[[],[]],controllers:[choose,choose],skillContext:{realm:saved,opponent:"yugi",skill:"dark"}});
  assert(live.skills.has(0,"puzzle"));
  for (const skill of S.regular) {
    assert(!live.skills.has(0,skill.id));
    assert(!live.skills.has(1,skill.id));
  }
  for(const lp of [6001,6000,5999]) {
    const d=duel("puzzle","yugi");
    d.players[0].lp=lp;
    give(d,"deck","Dark Magician","Kuriboh");
    assert(!d.skills.has(1,"puzzle"));
    await d.playTurn();
    assert.equal(d.skills.ready(0,"puzzle"),lp>6000);
    assert.equal(d.players[0].hand.length,1);
    assert.equal(d.players[0].deck.length,1);
    if(lp<=6000)assert.equal(await d.skills.replaceDraw(0),false);
  }
  for(const [id,n] of Object.entries({toon:"Toon World",depths:"Umi",fusion:"Polymerization",destiny:"Destiny Board"})){
    const d=duel(id);
    give(d,"deck",n);
    await d.skills.opening();
    assert.equal(d.players[0].hand[0].no,N(n));
  }
  for(const [id,n,atk,def] of [
    ["dark","Dark Magician",400,0],["peak","Blue-Eyes White Dragon",400,0],["grit","Axe Raider",400,0],
    ["zombie","Pyramid Turtle",400,400],["dino","Two-Headed King Rex",400,400],["machine","Mechanicalchaser",400,0],
    ["insect","Petit Moth",400,0],["fiend","Summoned Skull",400,0],["defense","Kuriboh",0,500],["united","Kuriboh",500,0]
  ]){
    const d=duel(id),z=await field(d,n);
    assert.equal(d.atkOf(z),D.card.atk(N(n))+atk,id);
    assert.equal(d.defOf(z),D.card.def(N(n))+def,id);
    const enemy=await field(d,n,1);
    assert.equal(d.atkOf(enemy),D.card.atk(N(n)),id);
    assert.equal(d.defOf(enemy),D.card.def(N(n)),id);
    assert(await d.takeControl(z,1));
    assert.equal(d.atkOf(z),D.card.atk(N(n)),id);
    assert.equal(d.defOf(z),D.card.def(N(n)),id);
  }
  for(const [id,n] of [["harpie","Harpie Lady"],["grave","Gravekeeper's Spy"]]){
    const d=duel(id);
    give(d,"deck","Kuriboh",n);
    await d.playTurn();
    assert.equal(d.players[0].hand[0].no,N(n));
  }
  for(const [id,n,target] of [["ritual","Black Luster Soldier","Black Luster Ritual"],["ritual","Black Illusion Ritual","Relinquished"],
    ["caller","The Flute of Summoning Dragon","Lord of D."],["magic","Dark Magician","Dark Magic Attack"],["mask","Kuriboh","Mask of Restrict"]]){
    const d=duel(id);
    give(d,"hand",n);
    give(d,"deck",target);
    await use(d,id);
    assert.equal(d.players[0].hand[1].no,N(target));
  }
  for(const [id,n,target] of [["caller","Lord of D.","The Flute of Summoning Dragon"],["magnet","Alpha The Magnet Warrior","Beta The Magnet Warrior"]]){
    const d=duel(id);
    give(d,"hand",n);
    give(d,"deck",target);
    await d.doAction(0,d.mainActions(0).find(a=>a.act==="summon"));
    assert.equal(d.players[0].hand[0].no,N(target));
  }
  for(const [id,n] of [["blue","Blue-Eyes White Dragon"],["tribute","Dark Magician"],["gate","Suijin"]]){
    const d=duel(id);
    await field(d,"Kuriboh");
    give(d,"hand",n);
    const a=d.mainActions(0).find(a=>a.discount===id);
    assert.equal(a.tributes,1);
    await d.doAction(0,a);
    assert.equal(d.monsters(0)[0].card.no,N(n));
  }
  for (const [id,n] of [["union","Y-Dragon Head"],["haunted","Vampire Lord"],["red","Red-Eyes Black Dragon"],["psychic","Jinzo"]]){
    const d=duel(id);
    if(id==="psychic")await field(d,"Mechanicalchaser");
    give(d,["haunted","red"].includes(id)?"grave":"deck",n);
    await use(d,id);
    assert.equal(d.monsters(0)[0].card.no,N(n));
  }
  {
    const skill=S.byId.get("scorpion"), realm={};
    assert.equal(skill.owner,null);
    assert.deepEqual(S.win(realm,"keith").map(s=>s.id),["machine"]);
    assert.deepEqual(S.loadout(realm,"player","scorpion"),[]);
    assert.deepEqual(S.loadout(realm,null),[]);
    const restored={trunk:{}};
    DuelClub.restore(restored,{...realm,decks:[{skill:"scorpion"}]});
    assert.equal(restored.decks[0].skill,undefined);
    // Exercise the effect with a temporary test-only teacher.
    skill.owner="test";
    const d=duel("scorpion");
    skill.owner=null;
    await field(d,"Don Zaloog");
    give(d,"deck","Dark Scorpion - Cliff the Trap Remover","Dark Scorpion - Meanae the Thorn");
    give(d,"hand","Kuriboh");
    await use(d,"scorpion");
    assert.equal(d.monsters(0).length,3);
  }
  {
    const d=duel("catch"), z=await field(d,"The Legendary Fisherman");
    give(d,"deck","Umi","Mother Grizzly");
    await use(d,"catch");
    assert.equal(d.players[0].zones[10].card.no,N("Umi"));
    await d.notify({type:"battle-damage",p:1,dealer:z});
    assert(d.monsters(0)[1].defense);
  }
  {
    const d=duel("amazon"), z=await field(d,"Amazoness Paladin");
    give(d,"deck","Amazoness Tiger");
    await d.destroy(z,"battle");
    assert.equal(d.monsters(0)[0].card.no,N("Amazoness Tiger"));
  }
  {
    const d=duel("pal");
    give(d,"hand","Kuriboh","Baby Dragon","Polymerization","Axe Raider");
    give(d,"fusion","Thousand Dragon");
    // Only a Normal Monster may substitute. Keep the real Baby Dragon on the field.
    await d.placeMonster(0,d.players[0].hand[1]);
    await use(d,"pal");
    await d.doAction(0,d.mainActions(0).find(a=>a.act==="activate"));
    assert.equal(d.monsters(0)[0].card.no,N("Thousand Dragon"));
  }
  {
    const d=duel("ring");
    give(d,"deck","Kuriboh","Baby Dragon","Axe Raider");
    await use(d,"ring");
    assert(d.players[0].banished.every(c=>c.faceDown));
    d.turn=4;await d.skills.turnStart();assert.equal(d.players[0].hand.length,0);
    d.turn=5;await d.skills.turnStart();assert.equal(d.players[0].hand.length,3);
  }
  {
    const d=duel("key");
    d.players[1].hand.push(card("Kuriboh",1));
    await use(d,"key");assert.equal(d.players[1].grave.length,1);
  }
  {
    const d=duel("rod");
    await field(d,"Kuriboh",1);await use(d,"rod");assert.equal(d.monsters(0).length,1);
  }
  {
    const d=duel("scale");d.players[0].lp=3000;
    await use(d,"scale");assert.deepEqual(d.players.map(p=>p.lp),[5500,5500]);
  }
  {
    const d=duel("necklace");
    d.opts.controllers[0]={choose:(_,r)=>r.options.length-1};
    for(const pl of d.players)pl.deck=["Kuriboh","Baby Dragon","Axe Raider"].map(n=>card(n,pl.id));
    await use(d,"necklace");
    for(const pl of d.players)assert.deepEqual(pl.deck.map(c=>c.no),["Axe Raider","Baby Dragon","Kuriboh"].map(N));
  }
  {
    const d=duel("gamble");
    give(d,"hand","Axe Raider","Kuriboh");
    give(d,"deck",...Array(6).fill("Baby Dragon"));
    assert(!d.skills.actions(0).length);
    d.turn=4;
    await use(d,"gamble");
    assert.equal(d.players[0].lp,100);
    assert.equal(d.players[0].grave.length,2);
    assert.equal(d.players[0].hand.length,5);
  }
  {
    const d=duel("heart");
    give(d,"deck","Baby Dragon","Axe Raider");
    await d.playTurn();
    assert.equal(d.players[0].hand.length,2);
  }
  {
    const d=duel("counter"), z=await field(d,"Breaker the Magical Warrior");
    await use(d,"counter");assert.equal(z.counters.spell,1);
    d.turn+=2;
    assert(!d.skills.actions(0).length);
  }
  {
    const d=duel("gemini"), z=await field(d,"Axe Raider");
    await use(d,"gemini");assert.equal(z.data.twiceTurn,0);
  }
  {
    const d=duel("lucky");
    assert.equal(await D.H.die(d,0),1);
    assert.equal(await D.H.die(d,0),5);
    assert.equal(d.players[0].lp,7000);
  }
  {
    const d=duel("spirit"),z=await field(d,"Susa Soldier");
    await d.toHand(z.card,"spirit");
    assert(d.locate(z));
    await d.toHand(z.card,"spirit");
    assert(!d.locate(z));
  }
  {
    const d=duel("trap");
    give(d,"hand","Jar of Greed","Jar of Greed");
    give(d,"deck","Axe Raider");
    for(let i=0;i<2;i++)await d.doAction(0,d.mainActions(0).find(a=>a.act==="set-spell"));
    await d.doAction(0,d.mainActions(0).find(a=>a.act==="activate"));
    assert(!d.skills.ready(0,"trap"));
    assert(!d.mainActions(0).some(a=>a.act==="activate"));
  }
  {
    const d=duel("moth"),z=D.newZone(card("Cocoon of Evolution"));
    z.data={cocoon:true,turns:0};
    await D.effectOf(z.card.no).standby(d,z,0);
    assert.equal(z.data.turns,2);
  }
  {
    const d=duel("destiny"), z=D.newZone(card("Destiny Board"));
    d.players[0].zones[5]=z;
    assert.equal(await d.destroy(z,"effect"),false);
    assert(await d.destroy(z,"effect"));
  }
  {
    const d=duel("aroma","pegasus");
    assert(d.skills.has(1,"eye"));
    assert(!d.skills.has(0,"eye"));
    assert(d.skills.has(0,"aroma"));
    d.opts.skillContext.realm.itemHolders={eye:"player"};
    assert(!d.skills.has(1,"eye"));
    assert(d.skills.has(0,"eye"));
  }
  // Exercise the actual post-match rewards without rendering card art.
  {
    require("../game/kame-game");
    require("../ui/realms");
    const p={flags:{},realms:{trunk:{},exp:0,dp:0}};
    DuelClub.prepare(p.realms);
    p.realms.decks[0].main=DuelClub.duelDeck(YUGIOH_DUELISTS.joey.deck);
    const canvas={classList:{add(){},remove(){}},getContext:()=>({save(){},setTransform(){},restore(){}})};
    const labels=[], keys=["down","up","b"];
    Object.assign(canvas,{getContext:()=>({save(){},setTransform(){},restore(){},scale(){},fillRect(){},fillText:t=>labels.push(t)})});
    global.GbaMenus={keys:select=>select(keys.shift())};
    await RealmScreen.open(canvas,p,"millennium");
    assert(labels.includes("Holder  •  Yugi") && labels.includes("Holder  •  Pegasus"));
    assert(!labels.includes("Duel Skills"));
    const count=()=>Object.values(p.realms.trunk).reduce((n,v)=>n+v,0);
    const before=count();
    const messages=[];
    global.Player={MAX_MONEY:999999};
    global.CardShop={results(){},close(){}};
    global.Screen={read:m=>messages.push(m)};
    global.TrunkScreen={close(){}};
    for(const winner of [1,null,0,0]){
      global.DuelScreen={open:({skillContext})=>{
        assert.equal(skillContext.opponent,"yugi");
        return {winner,reason:"lp"};
      },close(){}};
      await RealmScreen.open(canvas,p,"match",YUGIOH_DUELISTS.yugi);
      assert.deepEqual(p.realms.skillWins||[],[]);
      assert.equal(S.holder(p.realms,"puzzle"),"yugi");
    }
    assert.equal(count()-before,6);
    assert.equal(p.realms.dp,4000);
    assert.equal(p.realms.exp,250);
    assert.equal(messages.filter(m=>m.startsWith("Learned")).length,0);
  }
  console.log("Duel skill ownership, persistence, draws, summons and item effects passed.");
}
test().catch(e=>{console.error(e);process.exitCode=1;});
