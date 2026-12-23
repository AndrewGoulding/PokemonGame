"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const p=Player.create("RED"),U=Ultimax,P=UltimaxParty;
Object.assign(p.realms,{area:"kamurocho",debtCollected:true});
p.party=[Party.create("Bulbasaur",22)];
assert.deepEqual(P.roster(p).map(f=>f.lv),[1]);
assert(P.toggle(p,p.party[0]));
assert.deepEqual(P.roster(p).map(f=>f.lv),[1,22]);
assert.deepEqual(P.roster(p,{join:P.prepareJoin(p,["kiryu","nishiki"],new Set())}).map(f=>f.lv),[1,1,1,22]);

p.party=Array.from({length:6},()=>Party.create("Bulbasaur",5));
for(const m of p.party)assert(P.toggle(p,m));
p.realms.metNishiki=true;
assert.equal(P.capacity(p.realms),5);
const team=P.roster(p),before=p.party.map(m=>m.exp);
assert.equal(team.length,8);
assert.deepEqual(P.companions(p.realms),["kiryu","nishiki"]);
for(const [key,element] of [["kiryu","Fire"],["majima","Dark"],["nishiki","Neutral"]]){
  const fighter=P.character(p,key);
  assert.deepEqual(fighter.elements,[element]);
  assert.deepEqual(U.create([fighter],[U.yakuza(key,5,key)]).foes[0].elements,[element]);
}
assert.deepEqual(U.yakuza("Thug",6,"thug").elements,["Neutral"]);
const foes=[U.yakuza("Thug",6,"thug")];
const battle=U.create(team,foes);
battle.manualReserves=true;
for(const f of battle.allies){f.hp=1;f.status="burn";}
U.turn(battle,battle.allies.map(()=>({act:"defend"})));
assert(!battle.over);
assert(battle.allies.every(f=>!f.hp));
assert.equal(U.vacancy(battle),0);
assert.throws(()=>U.turn(battle,[]),/reserve/);
assert.throws(()=>U.replace(battle,4),/Invalid reserve/);
for(const i of [3,1,2,0]){
  const slot=U.vacancy(battle);
  U.replace(battle,i);
  assert.equal(battle.allies[slot].key,team[i+4].key);
  assert.equal(battle.reserve[i].hp,0);
  assert.throws(()=>U.replace(battle,i),/Invalid reserve/);
}
assert.equal(U.vacancy(battle),-1);
const loot=P.award(p,team,foes);
assert.equal(loot.exp,50);
assert.deepEqual(p.party.map((m,i)=>m.exp-before[i]),[50,50,50,50,50,0]);
p.realms=Realms.load(JSON.parse(JSON.stringify(p.realms)));
assert.deepEqual(P.roster(p).slice(0,3).map(f=>f.lv),[2,2,2]);
console.log("Independent levels, shared EXP, save reload and multiple reserve choices passed.");

p.realms.nishikiLeft=true;
p.realms=Realms.load(p.realms);
assert.deepEqual(P.roster(p).slice(0,2).map(f=>f.key),["player","kiryu"]);
assert.equal(P.roster(p).at(-1).record,p.party[5]);
assert.equal(P.roster(p).length,8);
assert.equal(p.realms.ultimaxExp.nishiki,50);

const guest=Player.create("RED"),K=KamurochoStreets;
guest.race="majin";
Object.assign(guest.realms,{area:"kamurocho",debtCollected:true,metNishiki:true,nishikiLeft:true,yen:50000,
  ultimaxExp:{player:11550,kiryu:11550}});
guest.party=["Wartortle","Pikachu","Bulbasaur","Charizard"].map(s=>Party.create(s,22));
for(const m of guest.party)assert(P.toggle(guest,m));
const native=JSON.stringify(guest.party);
const lineup=P.roster(guest);
assert.equal(lineup[0].maxHp,189);
assert.equal(lineup[1].maxHp,133);
assert.equal(lineup[2].maxHp,124);
assert(Object.keys(lineup[2].abilities).length>4);
const encounter=U.create(lineup,foes);
encounter.manualReserves=true;
encounter.allies[0].hp-=40;
encounter.allies[0].mp-=3;
encounter.allies[1].mp=50;
encounter.allies[2].hp=0;
U.replace(encounter,1);
encounter.allies[2].hp-=45;
encounter.reserve[0].hp-=12;
P.finish(guest,lineup,encounter);
assert.equal(JSON.stringify(guest.party),native);
const restored=Player.load(JSON.parse(Player.serialize(guest))).player;
const injured=P.roster(restored);
assert.equal(injured[0].hp,149);
assert.equal(injured[0].mp,lineup[0].maxMp-3);
assert.equal(injured[1].mp,0);
assert.equal(injured[2].hp,0);
assert.equal(injured[4].hp,lineup[4].maxHp-12);
assert.equal(injured[5].hp,lineup[5].maxHp-45);
const r=restored.realms;
const plate="Salted Tongue",price=K.shops[6].get(plate).price;
assert(!K.eat(restored,6,plate,-1));
assert(!K.eat(restored,21,"Salmon Onigiri"));
assert(K.eat(restored,6,plate,1).health>0);
assert.equal(r.yen,50000-price);
assert(!r.streetItems);
const diners=P.roster(restored);
for(const i of [0,2,4,5])assert(diners[i].hp>injured[i].hp);
const food="Salmon Onigiri";
assert(K.buy(r,21,food));
assert(!K.useOutside(restored,diners[1],food));
const afterDining=diners[2].hp;
assert(K.useOutside(restored,diners[2],food));
assert(!r.streetItems[food]);
assert(P.roster(restored)[2].hp>afterDining);
r.ultimaxExp={player:247500,kiryu:247500};
for(const f of P.roster(restored).slice(0,2)){
  assert.equal(Object.keys(f.abilities).length,20);
  for(const ability of Object.keys(f.abilities)){
    const fight=U.create([f,U.yakuza("Ally",10)],foes);
    fight.allies[0].mp=f.maxMp;
    U.turn(fight,[{act:"ability",ability,target:f.abilities[ability].target==="ally"?1:0},{act:"defend"}]);
    assert(fight.allies.concat(fight.foes).every(unit=>Number.isFinite(unit.hp)));
  }
}
assert.equal(Object.keys(U.pokemon(guest.party[0],Object.keys(MOVES).slice(0,30)).abilities).length,20);
console.log("Saved vitals, KO, party dining, portable food, health scales and 20 abilities passed.");

const turtle=restored.party[0],known=r.ultimaxVitals["mon-"+turtle.personality].learned;
const nativeMoves=turtle.moves.map(slot=>slot.name);
const pool=Object.keys(MOVES).filter(move=>!known.includes(move));
while(known.length<U.abilityLimit)assert(P.learn(r,turtle,pool.pop()));
const extra=pool.pop();
assert(!P.learn(r,turtle,extra));
assert(!P.learn(r,turtle,extra,nativeMoves[0]));
const forget=known.find(name=>!nativeMoves.includes(name));
assert(P.learn(r,turtle,extra,forget));
const copied=Player.load(JSON.parse(Player.serialize(restored))).player;
const book=Object.keys(P.roster(copied)[2].abilities);
assert.equal(book.length,20);
assert(book.includes(extra)&&!book.includes(forget));
assert.deepEqual(copied.party[0].moves.map(slot=>slot.name),nativeMoves);
const wiped=P.roster(copied);
for(const f of wiped)f.hp=0;
P.saveVitals(copied.realms,wiped);
assert.deepEqual(P.roster(copied).map(f=>f.hp),[1,0,0,0,0,0]);
console.log("Ability replacement, native moves and defeat recovery passed.");

const pc=Player.create("RED");
pc.realms.area="hub";
pc.party=[Party.create("Squirtle",10),Party.create("Abra",10)];
pc.boxes[7][4]=Party.create("Pikachu",8);
const pikachu=pc.boxes[7][4];
assert(!P.toggle(pc,Party.create("Mew",10)));
assert(P.toggle(pc,pikachu));
assert.equal(P.roster(pc)[1].record,pikachu);
const fighter=P.roster(pc)[1];
fighter.hp-=4;
P.saveVitals(pc.realms,[fighter]);
assert(P.toggle(pc,pikachu));
assert.equal(P.roster(pc).length,1);
assert(P.toggle(pc,pikachu));
assert.equal(Player.withdraw(pc,7,4),null);
assert.equal(P.roster(pc)[1].hp,fighter.hp);
assert.equal(P.roster(pc)[1].record,pc.party[2]);
assert.equal(Player.deposit(pc,2,4,9),null);
assert.equal(P.roster(pc)[1].record,pc.boxes[4][9]);
const reloaded=Player.load(JSON.parse(Player.serialize(pc))).player;
assert.equal(P.roster(reloaded)[1].record,reloaded.boxes[4][9]);
reloaded.boxes[4][9]=null;
assert.equal(P.roster(reloaded).length,1);
assert.deepEqual(Realms.load({ultimaxPokemon:[12,12,null,{},-1,0,2**32]}).ultimaxPokemon,[12,0]);
console.log("Opt-in PC, boxed records, withdrawal, re-deposit, release and saved vitals passed.");

const full=Player.create("RED"),duo=["kiryu","nishiki"];
full.realms.area="hub";
full.party=Array.from({length:6},()=>Party.create("Abra",5));
full.boxes[0][0]=Party.create("Pikachu",5);
full.boxes[0][1]=Party.create("Eevee",5);
const seven=[...full.party,full.boxes[0][0]];
for(let i=0;i<=7;i++){
  assert.equal(P.planJoin(full,duo).needed,Math.max(0,i-5));
  if(i<7)assert(P.toggle(full,seven[i]));
}
assert(!P.toggle(full,full.boxes[0][1]));
const reload=user=>Player.load(JSON.parse(Player.serialize(user))).player;
assert.equal(P.selected(reload(full)).length,7);
const keys=seven.map(m=>"mon-"+m.personality);
assert.throws(()=>P.prepareJoin(full,duo,new Set([keys[0]])),/Invalid party/);
assert.throws(()=>P.prepareJoin(full,duo,new Set(["player",keys[1]])),/Invalid party/);
const proposal=P.prepareJoin(full,duo,new Set([keys[0],keys[2]]));
const preview=P.roster(full,{join:proposal});
assert.deepEqual(preview.map(f=>f.key),["player",...duo,keys[1],...keys.slice(3)]);
assert.deepEqual(P.selected(full),seven);
assert.deepEqual(P.companions(full.realms),[]);
P.commitJoin(full,proposal);
assert.deepEqual(P.roster(reload(full)).map(f=>f.key),preview.map(f=>f.key));

// Additional realms can bring required and optional allies into a full team.
P.register("guide",{create:(_,lv)=>U.yakuza("Guide",lv,"thug"),required:()=>true});
P.register("scout",{create:(_,lv)=>U.yakuza("Scout",lv,"thug")});
P.award(full,preview.slice(0,3),foes);
const ally=P.roster(full).find(f=>f.key==="nishiki");
ally.hp-=5;
P.saveVitals(full.realms,[ally]);
const arrivals=["guide","kiryu","guide"];
assert.equal(P.planJoin(full,arrivals).needed,1);
P.commitJoin(full,P.prepareJoin(full,arrivals,new Set(["nishiki"])));
const mixed=reload(full);
assert.deepEqual(P.companions(mixed.realms),["kiryu","guide"]);
assert(!P.toggleCompanion(mixed,"guide"));
assert(!P.toggleCompanion(mixed,"nishiki"));
assert(!P.planJoin(mixed,["scout"]).candidates.some(f=>["player","guide"].includes(f.key)));
assert(P.toggleCompanion(mixed,"kiryu"));
assert(P.toggleCompanion(mixed,"nishiki"));
const again=P.roster(reload(mixed)).find(f=>f.key==="nishiki");
assert.equal(again.hp,ally.hp);
assert.equal(again.exp,ally.exp);
console.log("Seven selections, staged recruitment and cross-realm ally storage passed.");
