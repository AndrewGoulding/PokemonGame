"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=CeladonRestaurant,p=Player.create("RED");
p.money=R.price;
p.playTimeMs=1234567;
p.flags.hoenn={f:{FLAG_SYS_GAME_CLEAR:true}};
assert(!R.buy(p));
p.flags.gameClear=true;
assert(!R.buy(p));
p.flags.barterXp=Mining.LEVELS[9];
p.money--;
assert(!R.buy(p));
p.money++;
assert(R.buy(p));
delete p.flags.barterXp; // Existing ownership at the base payout rate.
assert.equal(p.money,0);
p.money=R.price;
assert(!R.buy(p));
function walk(player,steps){
  for(let i=0;i<steps;i++)R.step(player);
}
p.playTimeMs+=6000000;
assert.equal(R.collect(p),0);
walk(p,R.stepsPerPayout-1);
assert.equal(R.collect(p),0);
assert.equal(p.money,R.price);
const saved=Player.load(JSON.parse(Player.serialize(p))).player;
walk(saved,R.stepsPerPayout+1);
assert.equal(saved.money,R.price);
assert.equal(R.collect(saved),2*R.income);
assert.equal(R.collect(saved),0);
assert.equal(saved.money,R.price+2*R.income);
assert.equal(saved.flags.celadonRestaurant.profits,2*R.income);
saved.money=Player.MAX_MONEY-10;
walk(saved,R.stepsPerPayout);
assert.equal(R.collect(saved),10);
assert.equal(saved.money,Player.MAX_MONEY);
assert.equal(saved.flags.celadonRestaurant.profits,2*R.income+10);
const shop=saved.flags.celadonRestaurant;
assert.equal(shop.pending,R.income-10);
const room=WORLD_MAPS.CeladonCity_Restaurant;
walk(saved,R.stepsPerPayout);
for(const key of ["seating","menu","decor","staff"]){
  for(let i=1;i<=R.upgrades[key].cost.length;i++){
    const before=saved.money,rate=R.rate(shop),tip=R.nextTip(R.open(shop));
    assert(R.invest(saved,key));
    assert.equal(before-saved.money,R.upgrades[key].cost[i-1]);
    assert(R.rate(shop)>rate);
    assert(R.nextTip(R.open(shop))>tip);
    assert.equal(R.open(shop).tables.length,6+2*shop.seating);
    R.syncMap(saved);
    const expanded=WORLD_MAPS.CeladonCity_Restaurant;
    const offset=shop.seating*5;
    const staff=expanded.people.filter(n=>n.sprite==="bw2_waitress");
    assert.equal(staff.length,shop.staff||0);
    for(const npc of staff)assert.equal(expanded.collision[npc.y*expanded.width+npc.x],0);
    assert.equal(expanded.width,room.width+offset);
    assert.equal(expanded.people[0].x,room.people[0].x+offset);
    assert.deepEqual(expanded.warps,room.warps);
    for(const k of ["collision","elevation","behavior","encounter"]){
      assert.equal(expanded[k].length,expanded.width*expanded.height);
      for(let y=2;y<9;y++)assert.deepEqual(expanded[k].slice(y*expanded.width+8,y*expanded.width+13),room[k].slice(y*room.width,y*room.width+5));
    }
  }
  assert(!R.invest(saved,key));
}
assert.equal(R.collect(saved),2*R.income-10);
walk(saved,R.stepsPerPayout);
assert.equal(R.collect(saved),R.rate(shop));
const upgraded=R.open(Player.load(JSON.parse(Player.serialize(saved))).player.flags.celadonRestaurant);
assert.equal(upgraded.tables.length,10);
assert.equal(R.rate(shop),11000);
assert.equal(upgraded.tables[0].wait,26000);
assert.equal(upgraded.patience,8000);
assert.equal(upgraded.foods,4);
R.advance(upgraded,8001,()=>0.9);
for(let i=0;i<5;i++){
  assert.equal(R.serve(upgraded,10+upgraded.tables[i].dish),"Picked up");
  R.serve(upgraded,i);
}
assert.equal(upgraded.tips,9000);
assert.equal(R.nextTip(upgraded),2000);
// Each waitress rolls independently at the same fixed time, even when
// a frame crosses the boundary. Served tables cannot pay twice.
const fullTeam=R.open({staff:4,seating:2});
R.advance(fullTeam,5000,()=>0);
assert.equal(fullTeam.assisted,4);
assert.equal(fullTeam.streak,4);
assert.equal(R.open().tables.length,6);
const staffed=R.open({staff:2});
staffed.tables[2].dish=1; // Two orders distinct from the player’s tray.
R.serve(staffed,6);
R.advance(staffed,4999,()=>0);
assert.equal(staffed.assisted,0);
R.advance(staffed,1,()=>0);
assert.equal(staffed.assisted,2);
assert.equal(staffed.served,2);
assert.equal(staffed.streak,2);
assert.equal(staffed.tips,1500);
assert.equal(staffed.tray,0);
assert.equal(staffed.tables[1].autoTip,700);
assert.equal(staffed.tables[2].autoTip,800);
assert.equal(R.serve(staffed,1),"Table empty");
assert.equal(R.serve(staffed,0),"+900");
assert.equal(staffed.tips,2400);
const single=R.open({staff:1});
R.advance(single,5000,()=>0.35);
assert.equal(single.assisted,0);
R.advance(single,5000,()=>0.34);
assert.equal(single.assisted,1);
assert.equal(single.tables[0].autoTip,550);
const unstaffed=R.open();
R.advance(unstaffed,60000,()=>0);
assert.equal(unstaffed.tips,0);
assert.equal(unstaffed.assisted,0);
const legacy=JSON.parse(Player.serialize(p));
legacy.flags.celadonRestaurant={paidThrough:legacy.playTimeMs-900000,profits:5000,pending:1000,seating:1};
const migrated=Player.load(legacy).player;
assert.equal(migrated.flags.celadonRestaurant.steps,500);
assert.equal(migrated.flags.celadonRestaurant.pending,4500);
assert.equal(migrated.flags.celadonRestaurant.paidThrough,undefined);
const reloaded=Player.load(JSON.parse(Player.serialize(migrated))).player;
walk(reloaded,500);
assert.equal(R.collect(reloaded),8000);
assert.equal(reloaded.flags.celadonRestaurant.profits,13000);
const staffOnly=Player.create("RED");
staffOnly.flags.celadonRestaurant={staff:4};
R.syncMap(staffOnly);
assert.equal(WORLD_MAPS.CeladonCity_Restaurant.width,room.width);
assert.equal(WORLD_MAPS.CeladonCity_Restaurant.people.length,room.people.length+4);
for(let seating=0;seating<=2;seating++){
  staffOnly.flags.celadonRestaurant.seating=seating;
  R.syncMap(staffOnly);
  const map=WORLD_MAPS.CeladonCity_Restaurant;
  const staff=map.people.filter(n=>n.sprite==="bw2_waitress");
  assert.equal(staff.length,4);
  const routes=new Set();
  for(const npc of staff){
    let {x,y}=npc;
    for(const dir of npc.movement.slice("walk_sequence_".length).split("_")){
      const [dx,dy]=World.DIRS[dir];
      for(let i=0;i<(dx?npc.rangeX:npc.rangeY);i++){
        x+=dx;
        y+=dy;
        assert.equal(map.collision[y*map.width+x],0);
        assert(!World.warpAt(map.name,x,y));
        const tile=y*map.width+x;
        assert(!routes.has(tile),"Overlapping waitress routes");
        routes.add(tile);
      }
    }
    assert.deepEqual([x,y],[npc.x,npc.y]);
  }
}
R.syncMap(p);
assert.equal(WORLD_MAPS.CeladonCity_Restaurant,room);
const s=R.open();
R.serve(s,0);
assert.equal(s.served,0);
for(const i of [0,1]){
  R.serve(s,6+i);
  R.serve(s,i);
}
assert.equal(s.tips,900);
R.serve(s,7);
R.serve(s,2);
assert.equal(s.missed,1);
assert.equal(s.streak,0);
for(let i=0;i<600;i++)R.advance(s,100);
assert(s.missed>1);
assert.equal(s.time,0);
assert.equal(R.serve(s,6),undefined);
assert.equal(s.tips,900);
console.log("Champion gate, purchase, collection, upgrades, map expansion, save, wallet cap, serving and timeouts passed.");

const diner=Player.create("RED"),restaurant="CeladonCity_Restaurant";
const flags=diner.flags;
R.visit(diner,restaurant,()=>0);
assert.equal(R.guest(diner),undefined);
for(const t of RaidDens.LEADERS)flags[t.id]=true;
for(const t of RaidDens.OTHERS)if(t.flags)flags[t.flags[0]]=true;
flags.gameClear=true;
flags.dojoRematch={TRAINER_BLACK_BELT_KOICHI:true};
const guests=RaidDens.leaders(flags);
assert.equal(guests.length,16);
R.visit(diner,"CeladonCity");
R.visit(diner,restaurant,()=>0.30);
assert.equal(R.guest(diner),undefined);
const guestText=new Set();
for(const [i,t] of guests.entries()){
  const lines=R.guestDialogue({...t,label:"Guest"});
  for(const key of ["greeting","challenge","rest","defeat","after"]){
    assert(lines[key].startsWith("Guest: "));
    assert(!guestText.has(lines[key]),t.name+" repeated "+key);
    guestText.add(lines[key]);
  }
  R.visit(diner,"CeladonCity");
  const rolls=[0.29,(i+0.5)/guests.length,i%2/2];
  R.visit(diner,restaurant,()=>rolls.shift());
  R.visit(diner,restaurant,()=>{throw Error("rerolled during visit");});
  const guest=R.guest(diner);
  assert.equal(guest.trainerName,t.label);
  assert(!room.people.some(n=>n.x===guest.x&&n.y===guest.y));
  assert(require("node:fs").existsSync("assets/world/sprites/"+guest.sprite+".png"),guest.sprite);
  assert(require("node:fs").existsSync(guest.pic==="prof_oak"?"assets/intro/oak-speech-oak.png":"assets/sprites/trainers/front/"+guest.pic+".png"),guest.pic);
  assert(RaidDens.strongestTeam(t).length>0,t.name);
}
console.log("Restaurant visits and all 16 guest trainers passed.");
