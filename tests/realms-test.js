"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const lane="PalletTown_TimeMachine";
for (const y of [12,13]) {
  const west=World.step({map:"PalletTown",x:0,y},"left");
  assert(west.ok && west.map===lane && west.x===13 && west.y===y);
  const east=World.step(west,"right");
  assert(east.ok && east.map==="PalletTown" && east.x===0 && east.y===y);
}
// Walk from both arrivals to every new interaction, including the return gate.
{
  const visitor=Player.create("PEARL");
  for(const key of ["spongebob","patrick","krabs","sandy"]){
    const local=BikiniBottom.fighter(key,5);
    assert.deepEqual(local.elements,key==="sandy"?["Earth","Grass"]:["Water"]);
    assert.equal(Ultimax.create([Ultimax.hero(visitor,5)],[local]).foes[0].picture,key);
  }
  assert(!Realms.enter(visitor,"bikini"));
  assert(Realms.enter(visitor,"hub"));
  assert(Realms.enter(visitor,"bikini"));
  visitor.location={...BikiniBottom.spawn};
  const entrances=WORLD_MAPS.BikiniBottom.signs.filter(s=>s.script==="BikiniBottom_Door");
  assert.equal(entrances.length,5);
  for(const start of [TIME_MACHINE.hub,visitor.location,...entrances.map(s=>s.to)]){
    assert(!World.blockAt(start.map,start.x,start.y).collision);
    const queue=[start], seen=new Set(), found=new Set();
    for(const pos of queue){
      const key=pos.x+","+pos.y;
      if(seen.has(key))continue;
      seen.add(key);
      for(const [dir,dx,dy] of [["left",-1,0],["right",1,0],["up",0,-1],["down",0,1]]){
        const sign=World.signAt(pos.map,pos.x+dx,pos.y+dy);
        if(sign)found.add(sign);
        const next=World.step(pos,dir);
        if(next.ok)queue.push(next);
      }
    }
    const targets=WORLD_MAPS[start.map].signs.filter(s=>s.script.includes("BikiniBottom"));
    assert.equal(targets.length,start.map==="RealmHub"?1:start.map==="BikiniBottom"?15:start.map==="BBPineapple"?3:2);
    for(const sign of targets)assert(found.has(sign),sign.script);
  }
  const signs=WORLD_MAPS.BikiniBottom.signs;
  const shells=signs.filter(s=>s.script==="BikiniBottom_Shell");
  const beacon=signs.find(s=>s.script==="BikiniBottom_Beacon");
  const reload=p=>Player.load(JSON.parse(Player.serialize(p))).player;
  for(const stage of ["wish","search","spatula","unknown"]){
    visitor.realms.bikiniStory=stage;
    assert.equal(reload(visitor).realms.bikiniStory,stage==="unknown"?undefined:stage);
  }
  delete visitor.realms.bikiniStory;
  for(const {x,y,to} of entrances){
    const home=reload({...visitor,location:to});
    assert.equal(home.location.map,to.map);
    const leave=World.signAt(to.map,7,9);
    assert.deepEqual(leave.to,{map:"BikiniBottom",x,y:y+1,facing:"down"});
    assert(!World.blockAt(leave.to.map,x,y+1).collision);
  }
  const oldSpot=reload({...visitor,location:{map:"BikiniBottom",x:10,y:6,facing:"down"}});
  assert.deepEqual(oldSpot.location,BikiniBottom.spawn);
  BikiniBottom.collect(visitor.realms,0);
  const paid=reload(visitor);
  BikiniBottom.collect(paid.realms,0);
  assert.equal(paid.realms.shinyObjects,5);
  paid.realms.ultimaxVitals={player:{damage:3,spent:1}};
  BikiniBottom.meal(paid);
  assert.equal(paid.realms.shinyObjects,0);
  assert.equal(paid.realms.ultimaxVitals.player.damage,0);
  for(let i=0;i<2;i++)BikiniBottom.inspect(visitor.realms,shells[0]);
  const resumed=reload(visitor);
  assert.equal(resumed.realms.area,"bikini");
  assert.equal(resumed.realms.pearls,1);
  assert.equal(resumed.location.map,"BikiniBottom");
  BikiniBottom.inspect(resumed.realms,beacon);
  assert(!resumed.realms.beaconLit);
  for(const shell of shells.slice(1))BikiniBottom.inspect(resumed.realms,shell);
  BikiniBottom.inspect(resumed.realms,beacon);
  assert(reload(resumed).realms.beaconLit);
  assert(Realms.enter(resumed,"hub"));
}
{
  const p=Player.create("SHINY"),r=p.realms;
  assert.equal(r.shinyObjects,0);
  assert(Realms.enter(p,"hub"));
  p.location={map:"RealmHub",x:16,y:5,facing:"up"};
  delete r.shinyObjects;
  const reload=()=>Player.load(JSON.parse(Player.serialize(p))).player.realms.shinyObjects;
  assert.equal(reload(),0);
  r.clams=321;
  assert.equal(reload(),321);
  r.shinyObjects=0;
  assert.equal(reload(),0);
  delete r.clams;
  const local=["dp","yen","shinyObjects","kingdomCoins","poke"];
  assert.equal(Realms.exchangeRoutes.length,10);
  for(const [key,price,qty] of [["dp",2,1],["yen",1,20],["shinyObjects",100,1],["kingdomCoins",50,1],["poke",10,1]]){
    const xp=Barter.xp(p);
    p.money=5*price+price-1;
    assert.equal(Realms.exchangeLimit(p,"money",key),5*price);
    if(price>1)assert(!Realms.convert(p,"money",key,price+1));
    assert.equal(Realms.proceeds("money",key,price),qty);
    assert(Realms.convert(p,"money",key,5*price));
    assert.equal(Barter.xp(p),xp+1);
    assert.equal(p.money,price-1);
    if(key==="shinyObjects")assert.equal(reload(),5);
    const before=JSON.stringify(p);
    for(const to of local) {
      assert.equal(Realms.exchangeLimit(p,key,to),0);
      assert.equal(Realms.proceeds(key,to,qty),0);
      assert(!Realms.convert(p,key,to,qty));
    }
    assert.equal(JSON.stringify(p),before);
    assert.equal(Realms.exchangeLimit(p,key,"money"),5*qty);
    p.money=Player.MAX_MONEY-price+1;
    assert.equal(Realms.exchangeLimit(p,key,"money"),0);
    assert(!Realms.convert(p,key,"money",qty));
    p.money=price-1;
    assert(Realms.convert(p,key,"money",5*qty));
    assert.equal(Barter.xp(p),xp+2);
    assert.equal(p.money,6*price-1);
  }
  p.money=100;
  r.shinyObjects=Player.MAX_MONEY;
  assert(!Realms.convert(p,"money","shinyObjects",100));
  r.yen=Realms.MAX_YEN-19;
  assert(!Realms.convert(p,"money","yen",1));
  assert.equal(Realms.load({shinyObjects:-1}).shinyObjects,0);
  assert.equal(Realms.load({shinyObjects:1.5}).shinyObjects,0);
}
const machineSave=Player.create("LANA");
machineSave.location={map:lane,x:3,y:17,facing:"down"};
machineSave.realms.visited=true;
Realms.enter(machineSave,"hub");
const restored=Player.load(JSON.parse(Player.serialize(machineSave))).player;
assert.deepEqual(restored.location,TIME_MACHINE.hub);
assert(restored.realms.visited);
assert.equal(restored.realms.area,"hub");
// Saving at either stop must preserve a non-default return point from an older save.
for (const map of ["PokemonHub","MysteryDungeon"]) {
  const traveler=Player.create("MAY");
  const home={map:"PalletTown",x:3,y:12,facing:"left"};
  traveler.realms.returnTo=home;
  traveler.realms.area="hub";
  delete traveler.realms.rescue.squareVersion;
  traveler.location={map,x:10,y:9,facing:"up"};
  const loaded=Player.load(JSON.parse(Player.serialize(traveler))).player;
  assert.deepEqual(loaded.location,map==="MysteryDungeon"?Rescue.spawn:traveler.location);
  assert.equal(loaded.realms.area,"hub");
  assert.deepEqual(loaded.realms.returnTo,home);
  assert(!World.blockAt(map,loaded.location.x,loaded.location.y).collision);
}
const old=Player.create("TEST");
delete old.realms;
const p=Player.load(old).player,r=p.realms;
assert.equal(r.area,"pokemon");
assert.equal(r.dp,0);
assert(!Realms.enter(p,"duel"));
assert(Realms.enter(p,"hub"));
p.money=800;
assert(!Realms.exchange(p,true,10));
p.location={map:"RealmHub",x:16,y:5,facing:"up"};
assert.equal(r.kingdomCoins,0);
r.kingdomCoins=4;
assert(Realms.convert(p,"kingdomCoins","money",4));
assert(Realms.convert(p,"money","poke",40));
assert.equal(r.rescue.money,4);
assert(Realms.convert(p,"poke","money",4));
assert(Realms.convert(p,"money","kingdomCoins",200));
assert.equal(Realms.load(r).kingdomCoins,4);
assert.equal(r.yen,0);
for(const bad of [-1,0,NaN,1.5,802,"2"])assert(!Realms.exchange(p,true,bad));
assert(Realms.exchange(p,true,800));
assert(Realms.exchange(p,false,100));
assert.deepEqual([p.money,r.dp],[200,300]);
p.money=Player.MAX_MONEY;
assert(!Realms.exchange(p,false,1));
p.money=200;
assert.equal(r.yen,0);
assert.equal(Realms.load({dp:99}).dp,99);
assert.equal(Realms.load({dp:99}).yen,0);
assert.equal(Realms.load({yen:-10}).yen,0);
assert.equal(Realms.load({yen:Realms.MAX_YEN+1}).yen,Realms.MAX_YEN);
assert(!Realms.convert(p,"money","money",1));
assert(!Realms.convert(p,"money","trunk",1));
assert(!Realms.convert(p,"yen","dp",1));
for(const bad of [-1,0,NaN,1.5,201,"2"])assert(!Realms.convert(p,"money","yen",bad));
assert(Realms.convert(p,"money","yen",50));
assert(Realms.convert(p,"dp","money",20));
assert(Realms.convert(p,"money","yen",40));
const saved=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual([saved.money,saved.realms.dp,saved.realms.yen],[150,280,1800]);
r.yen+=7;
assert.equal(Realms.exchangeLimit(p,"yen","money"),1800);
assert(!Realms.convert(p,"yen","money",157));
assert(Realms.convert(p,"yen","money",1000));
assert(Realms.convert(p,"yen","money",800));
assert(Realms.convert(p,"money","dp",40));
assert.deepEqual([p.money,r.dp,r.yen],[200,300,7]);
saved.realms.yen=Realms.MAX_YEN-20;
assert.equal(Realms.exchangeLimit(saved,"money","yen"),1);
assert(!Realms.convert(saved,"money","yen",2));
saved.location.x=15;
assert(!Realms.convert(saved,"money","yen",1));
assert.deepEqual([saved.realms.dp,saved.realms.yen],[280,Realms.MAX_YEN-20]);
const bag=structuredClone(p.bag);
assert(Realms.enter(p,"duel"));
p.location={...TIME_MACHINE.under};
assert.deepEqual(r.trunk,{});
DuelClub.prepare(r);
assert.deepEqual(r.trunk,{});
assert(r.decks.every(d=>!d.main.length && !d.side.length));
assert.equal(QuickDuel.start(r),null);
assert(Realms.enter(p,"hub") && Realms.enter(p,"duel"));
assert.deepEqual(r.trunk,{});
assert.deepEqual(Player.load(JSON.parse(Player.serialize(p))).player.realms,r);
// Only the practice test owns these monsters.
DuelClub.gain(r,[3,5,8,10,22,34,43,46,55]);
assert(QuickDuel.buy(r,20));
assert(!QuickDuel.buy(r,20));
const d=QuickDuel.start(r);
d.hand[0]=20;d.foes=[3,3];d.rival=500;
QuickDuel.play(r,d,0,false);
assert.equal(d.result,"Victory");
assert.equal(r.dp,250);
QuickDuel.play(r,d,0,false);
assert.equal(r.dp,250);
const block=QuickDuel.start(r);
block.hand[0]=3;block.foes=[20];
QuickDuel.play(r,block,0,true);
assert.equal(block.result,"Draw");
assert.deepEqual(p.bag,bag);
const resumed=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(resumed.realms,r);
assert(Realms.enter(resumed,"hub"));
assert(Realms.enter(resumed,"pokemon"));
assert.deepEqual(resumed.location,TIME_MACHINE.under);
console.log("Realm saves, exchange, inventories, duel rewards and return passed.");

// Only a subset of the full catalog belongs to the current boosters.
const fs=require("node:fs"),path=require("node:path");
const C=YUGIOH_CARDS,club=DuelClub,DM=DuelMonsters;
const additions=C.memories.length+C.videoGames.length+C.toei.length+C.manga.filter(id=>id>=2563).length;
assert.equal(C.cards.filter(Boolean).length,2165+additions-3+C.anime.length);
const enabled=C.cards.map((c,i)=>c&&DM.playable(i)?i:0).filter(Boolean);
assert.equal(enabled.length,2096+additions-3+C.anime.length);
const packIds=[];
for(const key of club.packs){
  for(const k of ["common","rare","super","ultra","secret"])
    for(const name of YUGIOH_SETS[key][k])packIds.push(DM.numberOf(name));
}
const reserved=[996,999,1000,1001,1956,1957,1958,2165,2181,2213,2624,2625];
assert.equal(packIds.length,1968+C.memories.length+C.videoGames.length+C.toei.length+C.manga.length+C.anime.length-reserved.length);
{
  const trunk=Object.fromEntries(reserved.map((id,i)=>[id,i+1]));
  const original={area:"duel",trunk,decks:[{main:reserved.slice(0,5),side:reserved.slice(5)}]};
  const saved=Realms.load(JSON.parse(JSON.stringify(original)));
  assert.deepEqual(saved.trunk,trunk);
  assert.deepEqual(saved.decks[0].main,original.decks[0].main);
  assert.deepEqual(saved.decks[0].side,original.decks[0].side);
}
assert.deepEqual(packIds.sort((a,b)=>a-b),enabled.filter(id=>KameGame.packOf(id)));
const animeSave=Realms.load({area:"duel",trunk:{[C.anime[0]]:1},decks:[{main:[C.anime[0]]}]});
assert.deepEqual(animeSave.decks[0].main,[C.anime[0]]);
const avian=DM.numberOf("Elemental HERO Avian");
{
  const oldDeck=Realms.load({area:"duel",trunk:{[avian]:1},decks:[{main:[avian]}]});
  assert(avian && !KameGame.packOf(avian));
  assert.equal(oldDeck.trunk[avian],1);
  assert.deepEqual(oldDeck.decks[0].main,[avian]);
}
for(let i=0;i<Math.ceil(2166/C.perSheet);i++){
  const sheet=fs.readFileSync(path.join(__dirname,"../assets/yugioh/cards",String(i).padStart(2,"0")+".png"));
  assert.equal(sheet.readUInt32BE(16),800);
  assert(sheet.readUInt32BE(20)>=Math.ceil(Math.min(C.perSheet,2166-i*C.perSheet)/10)*80);
}
club.prepare(r);
assert.equal(r.decks.length,20);
assert.equal(club.mainCount(r.decks[0].main),0);
const shop=KameGame;
{
  const wallet=Realms.load({area:"duel",tokens:{c:20,r:3,x:1},dp:100,packTokens:1});
  assert.equal(wallet.dp,1000);
  assert.equal(wallet.tokens,undefined);
  assert.equal(Realms.load(wallet).dp,1000);
  assert(!shop.award(wallet,{winner:1},false,()=>0).packToken);
  assert(!shop.award(wallet,{winner:0},false,()=>0.05).packToken);
  assert(shop.award(wallet,{winner:0},true,()=>0.049).packToken);
  assert.equal(Realms.load(wallet).packTokens,2);
}
const legacyBag={"dark-hole-pack":1,"metal-raiders-pack":2};
const imported=Realms.load({area:"duel",trunk:{}},legacyBag);
assert.equal(imported.packTokens,2);
assert.equal(shop.open(imported,"darkhole",1).length,9);
assert.deepEqual(Realms.load(imported,legacyBag),imported);
for(let i=0;i<12;i++)assert.equal(club.mainCount(shop.classmate("DominoHigh_Person"+i).nos),40);
{
  const opponents=club.rivals.map(rival=>[rival.name,club.duelDeck(rival.deck)]);
  for(const [id,place] of [[7,"entrance"],[9,"hall"],[4,"classroom"]])
    opponents.push(["Student ("+place+")",shop.classmate("DominoHigh_Person"+id).nos]);
  C.cards.forEach((card,no)=>{
    if(!card)return;
    const expected=opponents.filter(([,deck])=>deck.includes(no)).map(([name])=>name);
    assert.deepEqual(shop.sources(no),{packs:shop.packOf(no)?[shop.packOf(no)]:[],duelists:expected},card[0]);
  });
}
const migrated=Realms.load({area:"duel",packTokens:2,packs:{memories:4,jinzo:2,redeyes:1},trunk:{1:3}});
assert.equal(migrated.packTokens,8);
assert.deepEqual(migrated.packs,{redeyes:1});
assert.equal(Realms.load(migrated).packTokens,8);
assert.equal(migrated.trunk[1],3);
const basket=[{key:"redeyes",n:1}];
assert.deepEqual(shop.packsSold(r),["redeyes"]);
assert(!shop.buy(r,[{key:"redeyes",n:2}]));
assert(shop.welcome(r));
assert(!shop.welcome(r));
assert.equal(r.packTokens,10);
assert(!shop.buy(r,[...basket,{key:"jinzo",n:1}],true));
assert(!shop.buy(r,[{key:"redeyes",n:11}],true));
assert.equal(r.packTokens,10);
assert(!r.packs);
assert(shop.buy(r,basket,true));
assert.equal(r.packTokens,9);
assert.equal(r.dp,250);
assert.deepEqual(Player.load(JSON.parse(Player.serialize(p))).player.realms,r);
assert.deepEqual(shop.open(r,"redeyes",2),[]);
assert.equal(shop.open(r,"redeyes",1).length,9);
assert.deepEqual(shop.open(r,"redeyes",1),[]);
assert.deepEqual(shop.duelistLevel({exp:49}),{lv:1,into:49,next:50});
assert.deepEqual(shop.duelistLevel({exp:50}),{lv:2,into:0,next:60});
assert.equal(shop.award(r,{winner:1}).exp,25);
assert.equal(shop.award(r,{winner:0},true).exp,60);
assert.equal(shop.award(r,{winner:0}).exp,100);
r.exp=259;
assert.deepEqual(shop.award(r,{winner:1}).opened,["darkmagician"]);
for(const [lv,size] of [[1,1],[2,2],[3,3],[5,4],[8,5],[9,5],[10,6],[14,6],[15,7],[19,7],[20,8],[24,8],[25,9],[30,9]]) {
  r.exp=(lv-1)*(50+5*(lv-2));
  assert.equal(shop.duelistLevel(r).lv,lv);
  assert.equal(shop.packsSold(r).length,size);
}
assert.equal(shop.duelistLevel({exp:9999999}).lv,99);
{
  const mixed=[{key:"redeyes",n:2},{key:"slifer",n:1}];
  const wallet={area:"duel",exp:r.exp,dp:1299,packTokens:3,packs:{}};
  assert(!shop.buy(wallet,mixed));
  assert.deepEqual(wallet.packs,{});
  assert.equal(wallet.dp,1299);
  wallet.dp++;
  assert(shop.buy(wallet,mixed));
  assert.equal(wallet.dp,0);
  assert(shop.buy(wallet,mixed,true));
  assert.equal(wallet.packTokens,0);
  assert.deepEqual(wallet.packs,{redeyes:4,slifer:2});
}
r.dp=club.packs.reduce((sum,key)=>sum+shop.packPrice(key),0);
for(const key of club.packs) {
  assert(shop.buy(r,[{key,n:1}]));
  const cards=shop.open(r,key,1,()=>.01);
  assert.equal(cards.length,9);
  assert(cards.every(c=>shop.packOf(c.no)===key));
}
assert.equal(r.dp,0);
assert.equal(p.money,200);
assert.deepEqual(p.bag,bag);
r.decks[0].main=shop.classmate("DominoHigh_Person7").nos;
club.gain(r,r.decks[0].main);
r.deckSlot=2;
r.decks[2].main=[3];
const reload=Player.load(JSON.parse(Player.serialize(p))).player;
assert.deepEqual(reload.realms,r);
const legacy=Player.load({...old,flags:{...old.flags,yugioh:{trunk:r.trunk,decks:r.decks,deckSlot:2}}}).player;
assert.deepEqual(legacy.realms.decks,r.decks);
(async()=>{
  // Sell all extras in one action and verify an empty repeat pays nothing.
  require("../ui/kame-game");
  const [a,b,c,d]=Object.keys(YUGIOH_RARITY).filter(id=>YUGIOH_RARITY[id]==="c").map(Number);
  const rare=Number(Object.keys(YUGIOH_RARITY).find(id=>YUGIOH_RARITY[id]==="r"));
  const inventory=Realms.load({area:"duel",gotPackTokens:true,tokens:{c:2},
    trunk:{[a]:6,[b]:3,[c]:2,[d]:4,[rare]:5},decks:[{main:[a,a],side:[a]},{main:[a,a,a]}]});
  const before=JSON.stringify(inventory);
  async function visit(barterXp=0,stock=inventory) {
    const choices=[1,1,-1,-1], messages=[];
    global.CardShop={setup(){},say(text){messages.push(text);},choose(question,options){
      assert.deepEqual(options,choices.length===4 || choices.length===1 ? ["Buy","Sell"] :
        ["Sell cards","Automatically sell extras","Sell booster packs"]);
      assert(choices.length);
      return choices.shift();
    }};
    await KameScreen.shop({realms:stock,flags:{barterXp}});
    return messages;
  }
  const feedback=await visit(Barter.LEVELS[1]-1);
  assert(feedback.some(m=>String(m).includes("12 Barter XP!\nLevel up! Lv. 1 to 2")));
  const steady=await visit(0,Realms.load(JSON.parse(before)));
  assert(steady.some(m=>m==="Earned 12 Barter XP!"));
  assert.deepEqual(inventory.trunk,{[a]:3,[b]:3,[c]:2,[d]:3,[rare]:3});
  assert.equal(inventory.dp,90);
  assert.deepEqual(Realms.load(inventory).decks,Realms.load(JSON.parse(before)).decks);
  assert((await visit()).some(m=>String(m).includes("no extra")));
  assert.equal(shop.sell(inventory,a,1),0);
  assert.equal(shop.sell(inventory,c,3),0);
  assert.equal(shop.sell(inventory,c,2),10);
  assert(!inventory.trunk[c]);
  club.gain(inventory,[a]);
  assert.equal(shop.sell(inventory,a,1),5);
  assert.equal(inventory.trunk[a],3);
  assert.equal(inventory.dp,105);
  const full={...inventory,dp:Player.MAX_MONEY,trunk:{[rare]:8}};
  assert.equal(shop.sell(full,rare,1),0);
  assert.equal(shop.sellExtras(full),null);
  assert.equal(full.trunk[rare],8);
  for (const key of shop.PACK_SETS) {
    const wallet={area:"duel",dp:0,packs:{[key]:3},packTokens:7};
    const price=shop.packPrice(key);
    for(const n of [0,-1,1.5,4,"2"]) assert.equal(shop.sellPacks(wallet,key,n),0);
    assert.equal(shop.sellPacks(wallet,"unknown",1),0);
    assert.equal(shop.sellPacks({...wallet,area:"hub"},key,1),0);
    assert.equal(shop.sellPacks({...wallet,dp:Player.MAX_MONEY},key,1),0);
    assert.equal(wallet.packs[key],3);
    assert.equal(shop.sellPacks(wallet,key,2),price);
    assert.equal(wallet.packs[key],1);
    assert.equal(shop.sellPacks(wallet,key,1),price/2);
    assert.deepEqual(wallet.packs,{});
    assert.equal(shop.sellPacks(wallet,key,1),0);
    assert.equal(wallet.dp,price*1.5);
    assert.equal(wallet.packTokens,7);
  }
  let seed=53;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const partner of Realms.kingdom.tagPartners) {
    const seat=key=>({name:YUGIOH_DUELISTS[key].name,deck:shop.opponentDeck(YUGIOH_DUELISTS[key]),controller:DM.ai()});
    const seats=[{name:"Player",deck:r.decks[0].main.slice(),controller:DM.ai()},seat("para"),seat(partner),seat("dox")];
    const seen=[],fields=[],hands=[];
    const match=DM.create({decks:seats.slice(0,2).map(s=>s.deck),names:seats.slice(0,2).map(s=>s.name),
      controllers:seats.slice(0,2).map(s=>s.controller),tag:seats.slice(2),rng,
      onEvent(d,ev){
        if(ev.type!=="turn")return;
        const pl=d.players[ev.p], i=seen.length%4;
        seen.push(pl.name);
        assert.equal(pl.name,seats[i].name);
        assert.equal(d.opts.controllers[ev.p],seats[i].controller);
        if(seen.length<=2)fields.push(pl.zones);
        assert.equal(pl.zones,fields[ev.p]);
        if(seen.length<=4){
          if(i>=2)assert.equal(pl.hand.length,5);
          assert(!hands.includes(pl.hand));
          hands.push(pl.hand);
        }
      }});
    assert((await match.run()).reason);
    assert(seen.length>=5,partner);
  }
  for(const foe of club.rivals) {
    const deck=club.duelDeck(foe.deck);
    assert.equal(club.mainCount(deck),40);
    const match=DM.create({decks:[r.decks[0].main.slice(),deck],controllers:[DM.ai(),DM.ai()],rng});
    const result=await match.run();
    assert(result.reason);
    console.log(foe.name,result.reason);
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

const maps=Object.values(WORLD_MAPS).filter(m=>m.realm==="yugioh");
assert.equal(maps.length,136);
require("../ui/follower");
const trainer=Player.create("TEST");
trainer.party=[Party.create("Pikachu",10)];
const follower=Follower.create({player:()=>trainer});
assert(follower.look("PalletTown"));
for(const m of maps)assert.equal(follower.look(m.name),null,m.name);
assert(follower.look("RealmHub"));
assert(follower.look("PalletTown"));
for (const m of maps.concat(WORLD_MAPS.RealmHub,WORLD_MAPS.PokemonHub,WORLD_MAPS.MysteryDungeon)) {
  for (const suffix of ["","-border",...(m.top?["-top"]:[])]) {
    assert(fs.existsSync(path.join(__dirname,"../assets/world/maps",(m.image||m.name)+suffix+".png")),m.name+suffix);
  }
  for (const w of m.warps) if(w.map) assert(WORLD_MAPS[w.map]?.warps[w.warp],m.name);
  for (const npc of m.people) assert(fs.existsSync(path.join(__dirname,"../assets/world/sprites",npc.sprite+".png")),npc.sprite);
}
for(const dest of [...SACRED_CARDS.areas,...RESHEF.areas,TIME_MACHINE.under,TIME_MACHINE.street,TIME_MACHINE.hub])
  assert(!World.blockAt(dest.map,dest.x,dest.y).collision,dest.map);
const reachable=new Set([TIME_MACHINE.under.map,TIME_MACHINE.street.map,SACRED_CARDS.arrive.map,
  ...SACRED_CARDS.areas.map(a=>a.map),...RESHEF.areas.map(a=>a.map),...Realms.kingdom.sites.map(s=>s.map)]);
for(const name of reachable){
  if(WORLD_MAPS[name].triggers.some(t=>t.script==="Domino_Island_north"))reachable.add("DK_Clearing");
  if(name==="DK_Throne")reachable.add("DK_Study");
  if(name==="DK_Woods")reachable.add("DK_DiskField");
  if(name==="RD_24")reachable.add("RD_Ship");
  if(name==="RD_07")reachable.add("RD_KameTV"); // parcel scene
  for(const w of WORLD_MAPS[name].warps)if(w.map)reachable.add(w.map);
  if(WORLD_MAPS[name].triggers.some(t=>t.script==="Domino_CorpEnter"))reachable.add("SC_41");
  if(WORLD_MAPS[name].signs.some(t=>t.script==="Domino_LevelA"))reachable.add("SC_KC");
  if(WORLD_MAPS[name].triggers.some(t=>t.script==="Domino_ArenaEnter"))reachable.add("SC_57");
}
assert.deepEqual(maps.filter(m=>!reachable.has(m.name)).map(m=>m.name),[]);
console.log("All 136 Duel Monsters maps have assets and routes in the travel and warp data.");

// Track distinct opponents, including a tag match, without counting introductions.
{
  const p=Player.create("RED"), f=p.flags;
  f.duelTournament=true;
  const former={duelFaced:["weevil","rex"]};
  assert.deepEqual(DuelArena.roster(former),[]);
  assert.deepEqual(DuelArena.roster({...former,duelKingdom:{wins:{weevil:true}}}),["weevil"]);
  f.duelKingdom={wins:{weevil:true},stage:0};
  f.duelSchoolMet={rex:true};
  DuelArena.record(f,YUGIOH_DUELISTS.weevil);
  DuelArena.record(f,KameGame.classmate("DominoHigh_Person4"));
  assert.equal(DuelArena.roster(f).length,7);
  assert(!DuelArena.enter(f));
  DuelArena.record(f,{tag:[YUGIOH_DUELISTS.joey,YUGIOH_DUELISTS.dox]});
  assert.equal(DuelArena.roster(f).length,9);
  const bracket=DuelArena.enter(f);
  assert.equal(new Set(bracket).size,7);
  DuelArena.advance(f,{winner:null});
  assert.deepEqual(f.duelBracket,bracket);
  DuelArena.advance(f,{winner:0},()=>0);
  assert.deepEqual(f.duelBracket,[bracket[1],bracket[3],bracket[5]]);
  p.location={map:"SC_Reception",x:3,y:6,facing:"up"};
  f.duelLimited=ArenaDraft.start("Draft","LOB");
  ArenaDraft.pick(f.duelLimited,f.duelLimited.pack[0]);
  const loaded=Player.load(JSON.parse(Player.serialize(p))).player;
  assert.equal(loaded.location.x,9);
  assert.deepEqual(loaded.flags.duelBracket,f.duelBracket);
  assert.deepEqual(loaded.flags.duelLimited,f.duelLimited);
  DuelArena.advance(f,{winner:1});
  assert(!f.duelBracket);
}

// Trace walking and warp routes backwards from travel points. A view-only
// Start map means every arrival and every reachable step must have a way out.
{
  const key = p => [p.map,p.x,p.y].join("/");
  const exits = new Set(), incoming = new Map();
  assert(World.triggersAt("SC_57",7,7).some(t=>t.script==="Domino_ArenaExit"));
  assert(World.triggersAt("SC_Reception",9,2).some(t=>t.script==="Domino_ArenaEnter"));
  incoming.set("RD_07/6/6",["RD_KameTV/5/9","RD_KameTV/6/9"]);
  incoming.set("SC_Reception/9/3",["SC_57/7/7"]);
  incoming.set("SC_57/7/6",["SC_Reception/9/2"]);
  incoming.set("SC_41/7/8",WORLD_MAPS.SC_22.triggers.filter(t=>t.script==="Domino_CorpEnter").map(t=>"SC_22/"+t.x+"/"+t.y));
  incoming.set("SC_22/12/6",["SC_41/7/9"]);
  incoming.set("SC_41/7/5",["SC_KC/7/9"]);
  const travel = /^(Domino_Gangway|Domino_WorldMap|Domino_Island_travel|SacredCards_(Fountain|BackToTown)|Domino_Manhole)$/;
  for (const m of maps) {
    for (let x=0;x<m.width;x++) for (let y=0;y<m.height;y++) {
      if (m.collision[y*m.width+x]) continue;
      const pos = {map:m.name,x,y}, from = key(pos);
      if (m.triggers.some(t=>travel.test(t.script) && t.x===x && t.y===y) ||
          m.signs.some(t=>travel.test(t.script) && Math.abs(t.x-x)+Math.abs(t.y-y)===1))
        exits.add(from);
      for (const dir of Object.keys(World.DIRS)) {
        const step = World.step(pos,dir);
        if (!step.ok && !step.warp) continue;
        const to = key(step.warp || step);
        if (!incoming.has(to)) incoming.set(to,[]);
        incoming.get(to).push(from);
      }
    }
  }
  for (const to of exits) for (const from of incoming.get(to)||[]) exits.add(from);
  for (const dest of [...SACRED_CARDS.areas,...RESHEF.areas,...Realms.kingdom.sites,SACRED_CARDS.arrive,TIME_MACHINE.street])
    assert(exits.has(key(dest)),key(dest));
  for (const [to,from] of incoming)
    assert(exits.has(to) || !from.some(k=>exits.has(k)), "No way back from "+to);
}

// The plaza leads to Level A without the airship boarding route.
{
  const entry=SACRED_CARDS.areas.find(a=>a.title==="Kaiba Corporation");
  assert.equal(entry.map,"SC_22");
  assert.equal(World.signAt("SC_41",7,4).script,"Domino_LevelA");
  assert.equal(WORLD_MAPS[entry.map].image,"SC_26");
  const oldGate=Player.load({...old,location:{map:"SC_22",x:7,y:1,facing:"down"}}).player;
  assert.deepEqual(oldGate.location,{map:"SC_22",x:1,y:6,facing:"right"});
  assert(World.triggersAt(entry.map,0,6).some(t=>t.script==="Domino_WorldMap"));
  assert(World.triggersAt(entry.map,13,5).some(t=>t.script==="Domino_CorpEnter"));
  assert(World.triggersAt("SC_41",7,9).some(t=>t.script==="Domino_CorpExit"));
  assert(World.triggersAt("SC_KC",7,9).some(t=>t.script==="Domino_LevelAExit"));
  for(const map of ["SC_23","SC_26","SC_56"]){
    assert(!WORLD_MAPS[map]);
    const saved=Player.load({...old,location:{map,x:9,y:1,facing:"down"}}).player;
    assert.deepEqual(saved.location,{map:"SC_41",x:7,y:8,facing:"up"});
  }
}

{
  const rules=Realms.kingdom, f={};
  assert(!rules.enter(f));
  f.duelKingdomArrived=true;
  const run=rules.enter(f);
  assert.equal(run.chips,2);
  assert.deepEqual(rules.sites.filter(site=>rules.accessible(run,site)).map(s=>s.map),["RD_40","DK_Glade"]);
  assert.equal(rules.settle(run,"mai",{winner:0}),0);
  for(const result of [undefined,{winner:-1},{winner:null},{winner:1,reason:"conceded"},{winner:1}]){
    assert.equal(rules.settle(run,"weevil",result),0);
    assert.equal(run.chips,2);
    assert(rules.official(run,"weevil"));
  }
  assert.equal(rules.settle(run,"weevil",{winner:0}),1);
  for(const winner of [0,1]) assert.equal(rules.settle(run,"weevil",{winner}),0);
  assert.equal(run.chips,3);
  const maps=()=>rules.sites.filter(site=>rules.accessible(run,site)).map(s=>s.map);
  assert.deepEqual(maps(),["RD_40","DK_Glade","DK_Meadow"]);
  for(const [key,count] of [["mai",4],["mako",5],["phantom",6],["rex",7],["bakura",7],["panik",8],["bonz",9]]){
    assert.equal(rules.next(run).key,key);
    assert.equal(rules.settle(run,"para",{winner:0}),0);
    assert.equal(rules.settle(run,key,{winner:0}),1);
    assert.equal(maps().length,count);
  }
  assert(!rules.advance(run,"kaiba",{winner:0}));
  assert(rules.official(run,"para") && rules.official(run,"dox"));
  assert.equal(rules.next(run).site.map,"DK_Labyrinth");
  const beforeTag=JSON.parse(JSON.stringify(run));
  rules.settle(run,"para",{winner:0});
  assert.equal(maps().at(-1),"DK_Gate");
  assert.equal(run.chips,10);
  assert(!rules.official(run,"next"));
  assert.equal(rules.settle(run,"next",{winner:0}),0);
  require("../ui/realms");
  assert.deepEqual(DominoStory.islandPeople("RD_40",run),[]);
  for(const map of ["RD_41","RD_42"]){
    assert(!WORLD_MAPS[map]);
    assert.equal(Player.load({...old,location:{map,x:7,y:6,facing:"up"}}).player.location.map,"RD_40");
  }
  assert.equal(WORLD_MAPS.RD_40.warps.length,0);
  assert.equal(DominoStory.islandPeople("RD_40",null).length,4);
  assert(!DominoStory.islandPeople("DK_Glade",{wins:{},visited:{DK_Glade:true}}).some(p=>p.sprite==="rd_yugi"));
  for(const key of Object.keys(run.wins))assert(DominoStory.afterDuel[key],key);
  const beach=wins=>DominoStory.islandPeople("DK_Beach",{wins:{weevil:true,mai:true,...wins}})
    .map(p=>p.script).filter(k=>!k.endsWith("support"));
  assert.deepEqual(beach({}),["Domino_Island_mako"]);
  assert.deepEqual(beach({mako:true}),["Domino_Island_mako"]);
  assert.equal(YUGIOH_DUELISTS.phantom.name,"Kaiba");
  assert.equal(rules.next({wins:{weevil:true,mai:true,mako:true}}).site.map,"DK_Arena146");
  assert.equal(rules.next({wins:{weevil:true,mai:true,mako:true,phantom:true}}).site.map,"DK_Ridge");
  const camp=DominoStory.islandPeople("DK_Woods",run);
  for(const sprite of ["rd_yugi","rd_joey","rd_tea","sc_person_49","rd_mai"])assert(camp.some(p=>p.sprite===sprite));
  assert(!DominoStory.islandPeople("DK_Woods",{...run,wins:{...run.wins,panik:false}}).some(p=>p.sprite==="rd_mai"));
  assert(!camp.some(p=>p.script==="Domino_Island_panik"));
  const panik=DominoStory.islandPeople("DK_Clearing",run).find(p=>p.script==="Domino_Island_panik");
  assert.equal(panik.sprite,"dk_panik");
  const keith=DominoStory.islandPeople("DK_Hall",{...run,stage:2}).find(p=>p.script==="Domino_Island_castle");
  assert.equal(keith.sprite,"dk_keith");
  for(const actor of [panik,keith]){
    const sheet=fs.readFileSync(path.join(__dirname,"../assets/world/sprites",actor.sprite+".png"));
    assert.equal(sheet.readUInt32BE(16),actor.width*actor.frames);
    assert.equal(sheet.readUInt32BE(20),actor.height);
  }
  assert.doesNotThrow(()=>DominoStory.drawExit(null,"DK_Study",0,0));
  assert(World.triggersAt("DK_Clearing",7,9).some(t=>t.script==="Domino_Island_camp"));
  for(const x of [7,8])assert(World.triggersAt("DK_Woods",x,2).some(t=>t.script==="Domino_Island_north"));
  for(const x of [6,7,8])assert(World.triggersAt("DK_Woods",x,9).some(t=>t.script==="Domino_Island_travel"));
  assert.deepEqual(DominoStory.islandPeople("DK_Hall",{...run,stage:4}).filter(p=>p.script.includes("after_")).map(p=>p.script),
    ["Domino_Island_after_joey","Domino_Island_after_mai","Domino_Island_after_keith"]);
  // Check the walkable area with the actual tournament actors occupying tiles.
  for (const site of rules.sites) {
    const people=DominoStory.islandPeople(site.map,{...run,stage:5},true);
    const m=WORLD_MAPS[site.map], at=(x,y)=>y*m.width+x;
    const blocked=new Set(people.map(p=>at(p.x,p.y)));
    const reached=new Set([at(site.x,site.y)]);
    assert(!blocked.has(at(site.x,site.y)),site.map);
    for (const pos of reached) {
      const x=pos%m.width, y=Math.floor(pos/m.width);
      for (const [dx,dy] of Object.values(World.DIRS)) {
        const i=at(x+dx,y+dy);
        if(x+dx>=0 && x+dx<m.width && !m.collision[i] && m.collision[i]!=null && !blocked.has(i))reached.add(i);
      }
    }
    for (const p of people) {
      assert(fs.existsSync(path.join(__dirname,"../assets/world/sprites",p.sprite+".png")),p.sprite);
      assert(!m.collision[at(p.x,p.y)],p.sprite);
      assert(Object.values(World.DIRS).some(([dx,dy])=>reached.has(at(p.x+dx,p.y+dy))),p.sprite);
    }
    assert(m.triggers.some(t=>reached.has(at(t.x,t.y))),site.map);
  }
  for(const key of ["para","dox"]){
    const tag=JSON.parse(JSON.stringify(beforeTag));
    for(const winner of [null,1]){
      rules.settle(tag,key,{winner});
      assert.deepEqual(tag,beforeTag);
    }
    rules.settle(tag,key,{winner:0});
    assert(tag.wins.para && tag.wins.dox && rules.qualified(tag));
    assert.equal(tag.chips,10);
    assert(!rules.official(tag,key));
  }
  const stuck={chips:1,wins:{weevil:true,mai:true,bonz:true}};
  const legacyPlayer=Player.create("RED");
  legacyPlayer.flags.duelKingdom={...stuck,finished:{rex:true}};
  const repaired=Player.load(JSON.parse(Player.serialize(legacyPlayer))).player.flags.duelKingdom;
  assert.equal(repaired.chips,5);
  assert(rules.official(repaired,"mako"));
  assert(!rules.official(repaired,"rex"));
  assert(!rules.official(repaired,"mai"));
  legacyPlayer.location={map:"DK_Cave",x:3,y:8,facing:"up"};
  const moved=Player.load(JSON.parse(Player.serialize(legacyPlayer))).player;
  assert.equal(moved.location.map,"RD_40");
  assert(moved.flags.duelKingdom.wins.bonz);
  legacyPlayer.flags.duelKingdom={wins:{weevil:true,mai:true,mako:true,phantom:true,rex:true},chips:7};
  legacyPlayer.location={map:"DK_Woods",x:2,y:8,facing:"down"};
  assert.deepEqual(Player.load(JSON.parse(Player.serialize(legacyPlayer))).player.location,{map:"DK_Woods",x:7,y:6,facing:"up"});
  legacyPlayer.flags.duelKingdom={stage:2,chips:10,wins:{weevil:true}};
  legacyPlayer.location={map:"DK_Hall",x:7,y:8,facing:"up"};
  assert.equal(Player.load(JSON.parse(Player.serialize(legacyPlayer))).player.location.map,"DK_Hall");
  for(const id of [12,13,14,15]){
    const script="DominoHigh_Person"+id;
    assert(Realms.awayFromDomino({duelSolomonTaken:true},script));
    assert(!Realms.awayFromDomino({duelSolomonTaken:true,duelSolomonHome:true},script));
  }
  assert(!rules.advance(stuck,"kaiba",{winner:0}));
  assert(!rules.advance(run,"pegasus",{winner:0}));
  for (const key of rules.bracket) {
    assert(!rules.advance(run,key,{winner:1}));
    assert(rules.advance(run,key,{winner:0}));
    assert(!rules.advance(run,key,{winner:0}));
  }
  assert.equal(run.chips,10);
  for (const key of new Set(rules.sites.flatMap(site=>site.foes||[]).concat(rules.bracket))) {
    const rival=YUGIOH_DUELISTS[key], ids=club.duelDeck(rival.deck);
    assert(rival.deck.every(n=>DM.numberOf(n) && DM.playable(DM.numberOf(n))),key);
    assert.equal(club.mainCount(ids),40,key);
    assert.deepEqual(ids,rival.deck.map(n=>DM.numberOf(n)),key);
  }
  const deck=YUGIOH_DUELISTS.weevil.deck;
  assert.equal(deck.length,40);
  assert.deepEqual(club.duelDeck(deck),deck.map(name=>DM.numberOf(name)));
  assert(shop.sources(DM.numberOf("Basic Insect")).duelists.includes("Weevil Underwood"));
}

// Only the first win over each of the four friends counts, in any order.
for (const last of ["yugi","tea","tristan","joey"]) {
  const p=Player.create("LANA");
  for (const key of ["yugi","tea","tristan","joey"].filter(k=>k!==last)) {
    assert(!Realms.schoolResult(p.flags,key,{winner:0}));
    assert(!Realms.schoolResult(p.flags,key,{winner:0}));
  }
  const f=Player.load(JSON.parse(JSON.stringify(p))).player.flags;
  for(const result of [undefined,{winner:1},{winner:null},{winner:-1}])
    assert(!Realms.schoolResult(f,last,result));
  assert(!Realms.schoolResult(f,"classmate",{winner:0}));
  assert(!f.duelInvited);
  assert(Realms.schoolResult(f,last,{winner:0}));
  assert(f.duelInvited && !f.duelKaibaCorp);
  assert(!Realms.schoolResult(f,last,{winner:0}));
}

for(const winner of [-1,0,1]) {
  const f={duelSolomonTaken:true};
  assert(Realms.clerkOnDuty(f));
  assert(!Realms.finishKaibaDuel(f,{winner}));
  f.duelSolomonHome=true;
  assert(!Realms.clerkOnDuty(f));
  assert(!Realms.finishKaibaDuel(f));
  assert(!Realms.finishKaibaDuel(f,{winner:1,reason:"conceded"}));
  assert(!f.duelTournament);
  assert.equal(Realms.finishKaibaDuel(f,{winner,reason:"lp"}),winner===0);
  const save=Player.create("LANA");
  Object.assign(save.flags,f);
  const restored=Player.load(JSON.parse(Player.serialize(save))).player.flags;
  assert.equal(Realms.invitationPending(restored),winner===0);
  assert(!Realms.invitationPending({...f,duelTournament:true}));
  assert(!f.duelTournament);
  assert(!Realms.finishKaibaDuel(f,{winner,reason:"lp"}));
  assert(!Realms.finishKaibaDuel({...f,duelTournament:true},{winner:0,reason:"lp"}));
}

// A save made after the finals in the previous release already qualifies.
{
  const p=Player.create("LANA");
  Object.assign(p.flags,{duelSolomonTaken:true,duelSolomonHome:true});
  assert(!Realms.tapePending(p.flags));
  p.flags.duelFinalsSeen=true;
  const f=Player.load(JSON.parse(JSON.stringify(p))).player.flags;
  assert(Realms.tapePending(f));
  assert(!Realms.clerkOnDuty(f));
  f.duelSolomonSoulTaken=true;
  assert(!Realms.tapePending(f));
  assert(Realms.clerkOnDuty(f));
}

// Each reset is scoped to one destination, including records in shared tables.
for(const id of Object.keys(Realms.destinations)){
  const p=Player.create("RED"),r=p.realms;
  Object.assign(r,{yen:8,kingdomCoins:9,dp:12,shinyObjects:7,pearls:3,bikiniStory:"wish",alefgardCleared:["knights"],
    recruits:["kiryu","dq1hero"],formation:["kiryu","dq1hero","mon-12"],ultimaxExp:{kiryu:101,dq1hero:200},
    ultimaxPokemon:[12],trunk:{1:3},gotPackTokens:true,metNishiki:true,streetItems:{a:1}});
  Object.assign(p.flags,{gameClear:true,duelInvited:true,kartTime3:145,kingdomClears:0x8421});
  Object.assign(r.rescue,{hero:"Pikachu",money:300,cleared:[0,1]});
  p.money=89999;
  Realms.reset(p,id);
  assert.equal(!!p.flags.gameClear,id!=="pokemon");
  assert.equal(!!r.ultimaxPokemon,id!=="pokemon");
  assert.equal(!!p.flags.duelInvited,id!=="duel");
  assert.equal(!!r.gotPackTokens,id!=="duel");
  assert.equal(!!r.trunk[1],id!=="duel");
  assert.equal(!!p.flags.kartTime3,id!=="kart");
  assert.equal(!!r.alefgardCleared,id!=="alefgard");
  assert.equal(!!r.ultimaxExp.dq1hero,id!=="alefgard");
  assert.equal(!!r.ultimaxExp.kiryu,id!=="kamurocho");
  assert.equal(!!r.streetItems,id!=="kamurocho");
  assert.equal(!!r.pearls,id!=="bikini");
  assert.equal(!!r.rescue.hero,id!=="rescue");
  const copy=Player.load(JSON.parse(Player.serialize(p))).player;
  for(const [realm,key] of [["duel","dp"],["bikini","shinyObjects"],["kamurocho","yen"],["kart","kingdomCoins"]])
    assert.equal(copy.realms[key]===0,id===realm);
  assert.equal(copy.flags.kingdomClears,id==="kart"?undefined:0x8421);
  assert.equal(copy.realms.rescue.money,id==="rescue"?0:300);
  assert.equal(copy.money,id==="pokemon"?Player.create("RED").money:89999);
}
// Active destinations must not strand the next load inside cleared story maps.
for(const [id,area,map] of [["rescue","hub",Rescue.woods],["kart","hub",Kart.spawn.map],
  ["alefgard","alefgard",Alefgard.spawn.map],["duel","duel",TIME_MACHINE.under.map],
  ["bikini","bikini",BikiniBottom.spawn.map],["kamurocho","kamurocho","Kamurocho"]]){
  const p=Player.create("RED"),home={...p.location};
  Object.assign(p.realms,{area,returnTo:home});
  p.location={map,x:0,y:0,facing:"down"};
  Realms.reset(p,id);
  assert.deepEqual(p.location,TIME_MACHINE.hub);
  const copy=Player.load(JSON.parse(Player.serialize(p))).player;
  assert.equal(copy.location.map,"RealmHub");
  assert.deepEqual(copy.realms.returnTo,home);
}
{
  const p=Player.create("RED"),home={...p.location};
  Object.assign(p.realms,{area:"hub",visited:true,returnTo:{...TIME_MACHINE.lane}});
  p.location={...TIME_MACHINE.hub};
  p.party.push(Party.create("Pikachu",22));
  p.boxes[0][0]=Party.create("Pidgey",12);
  Realms.reset(p,"pokemon");
  assert.deepEqual(p.location,TIME_MACHINE.hub);
  assert.deepEqual(p.realms.returnTo,home);
  assert.equal(p.party.length,0);assert(!p.boxes.flat().some(Boolean));
  assert.throws(()=>Realms.reset(p,"unknown"));
}

// Partial resets must survive the same serialization boundary as ordinary saves.
assert(!Rescue.stalls.some(row=>row[2]==="Butterfree"));
assert(!WORLD_MAPS[Rescue.town].signs.some(t=>t.script==="RealmHub_Butterfree"));
assert.equal(WORLD_MAPS[Rescue.town].collision[14*WORLD_MAPS[Rescue.town].width+32],0);
for(const mode of ["story","resources"])for(const id of Object.keys(Realms.destinations)){
  const p=Player.create("RED"),r=p.realms;
  Object.assign(r,{yen:808,dp:911,exp:444,trunk:{1:2},kingdomCoins:33,shinyObjects:11,pearls:3,
    debtCollected:true,bikiniStory:"wish",alefgardCleared:["knights"],ultimaxExp:{kiryu:120,dq1hero:400},
    recruits:["kiryu","dq1hero"]});
  Object.assign(p.flags,{starter:"Squirtle",gameClear:true,duelInvited:true,kingdomClears:7,miningXp:54,barterXp:616,circuitRecord:{wins:2}});
  p.badges=["Boulder"];
  p.party.push(Party.create("Squirtle",50,{shiny:true}));
  p.flags.dayCare={mon:Party.create("Pidgey",15),steps:400};
  p.bag.potion=12;
  p.money=40000;
  r.rescue=Rescue.load({hero:"Mudkip",partner:"Charmander",starterLevel:5,cleared:[0,1],
    story:["awake","friends"],money:4321,bank:9000,berries:4,levels:{Mudkip:25},recruits:["Rattata"]});
  Realms.reset(p,id,mode);
  const copy=Player.load(JSON.parse(Player.serialize(p))).player,after=copy.realms;
  const keepStory=k=>id!==k||mode!=="story",keepAssets=k=>id!==k||mode!=="resources";
  assert.equal(copy.flags.barterXp,616);
  assert.equal(!!copy.flags.circuitRecord,keepStory("duel"));
  assert.equal(!!copy.flags.gameClear,keepStory("pokemon"));
  assert.equal(copy.party[0].level,keepAssets("pokemon")?50:5);
  assert(copy.party[0].shiny);
  assert.equal(copy.flags.dayCare.mon.level,keepAssets("pokemon")?15:5);
  assert.equal(copy.money===40000,keepAssets("pokemon"));
  assert.equal(copy.bag.potion===12,keepAssets("pokemon"));
  assert.equal(after.rescue.hero,"Mudkip");
  assert.equal(after.rescue.cleared.includes(1),keepStory("rescue"));
  assert.equal(after.rescue.story.includes("awake"),keepStory("rescue"));
  assert.equal(after.rescue.money===4321,keepAssets("rescue"));
  assert.equal(after.rescue.bank===9000,keepAssets("rescue"));
  assert.equal(RescueFriends.level(after.rescue,"Mudkip"),keepAssets("rescue")?25:5);
  assert(after.rescue.recruits.includes("Rattata"));
  assert.equal(!!copy.flags.duelInvited,keepStory("duel"));
  assert.equal(!!after.trunk[1],keepAssets("duel"));
  assert.equal(!!after.dp,keepAssets("duel"));
  assert.equal(!!after.exp,keepAssets("duel"));
  assert.equal(!!after.debtCollected,keepStory("kamurocho"));
  assert.equal(!!after.yen,keepAssets("kamurocho"));
  assert.equal(!!after.ultimaxExp.kiryu,keepAssets("kamurocho"));
  assert.equal(!!after.alefgardCleared?.length,keepStory("alefgard"));
  assert.equal(!!after.ultimaxExp.dq1hero,keepAssets("alefgard"));
  assert.equal(!!after.bikiniStory,keepStory("bikini"));
  assert.equal(!!after.shinyObjects,keepAssets("bikini"));
  assert.equal(!!copy.flags.kingdomClears,keepStory("kart"));
  assert.equal(!!after.kingdomCoins,keepAssets("kart"));
}
console.log("Partial resets and save reloads passed for all seven realms.");

for(const [name,base] of Object.entries({Yugi:3000,Joey:2500,"Seto Kaiba":3000,Tristan:1250,"Téa":1500,"Mokuba Kaiba":1500,Other:2000})){
  const amount=f=>KameGame.characterDP(f,name);
  assert.equal(amount({}),base);
  assert.equal(amount({duelTournament:true}),base+500);
  const duelKingdom={wins:{},stage:0};
  let previous=amount({duelKingdom});
  for(const site of Realms.kingdom.sites)for(const key of site.foes||[]){
    if(key==="dox")continue;
    duelKingdom.wins[key]=true;
    assert(amount({duelKingdom})>previous);
    previous=amount({duelKingdom});
  }
  for(let stage=1;stage<5;stage++){
    duelKingdom.stage=stage;
    assert(amount({duelKingdom})>previous);
    previous=amount({duelKingdom});
  }
  assert(amount({duelKingdomCleared:true})>previous);
}
