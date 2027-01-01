"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const R=Rescue,I=RescueItems,J=RescueMissions,N=RescueRecords;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
for(const zone of [0,1,4,7]){
  const f=R.generate(351,R.floorCount(zone),zone);
  assert.equal(f.target,undefined,R.zones[zone].name);
  assert(f.tiles[f.goal]);
}
// Both routes must produce identical stock and jobs on every new day.
function route(interrupt){
  let s=R.load({hero:"Mudkip",partner:"Charmander",cleared:[0,1,2],story:["awake","friends"],
    records:{},market:{seed:1,tier:0,sold:0},money:90000});
  J.init(s).seed=98765;
  for(const n of ["Pidgey","Sunkern","Rattata","Wurmple","Voltorb","Geodude"])J.seen(s,n);
  const days=[];
  for(let day=0;day<9;day++){
    N.deliver(s);
    const m=J.refresh(s);
    assert(m.board.length);
    assert(m.mail.length+s.records.inbox.length<=4);
    if(day===0){
      for(const shop of [0,1]){
        const slot=I.market(s,shop)[0].slot;
        assert(I.purchase(s,slot));
        assert(!I.purchase(s,slot));
      }
      assert(J.accept(s,m.board[0]));
    }else assert.equal(s.market.sold,0);
    const copy=reload(s);
    for(const shop of [0,1])assert.deepEqual(I.market(copy,shop),I.market(s,shop));
    N.deliver(copy);
    assert.deepEqual(J.refresh(copy),m);
    assert.deepEqual(copy.records.inbox,s.records.inbox);
    days.push(structuredClone([m,s.records.inbox,s.records.news,s.market,I.market(s),I.market(s,1)]));
    if(interrupt)s=copy;
    if(day===5){
      assert.equal(s.records.inbox.length+s.missions.mail.length,4);
      for(const issue of [...s.records.inbox]){
        assert(N.article(s,issue).length);
        assert(N.storePaper(s,issue));
      }
      RescueStory.give(s,"Team Meanies");
    }
    const before=s.money;
    R.begin(s,0,7361+day);
    R.advance(s);
    if(interrupt){s=reload(s);R.install(s.run,s);}
    R.advance(s);
    assert.equal(R.advance(s),null);
    assert.equal(s.marketDay,day+1);
    assert.equal(s.money,before,"Repeat visits must not grant a clear bonus");
  }
  assert(s.records.inbox.some(i=>i>=3));
  return days;
}
assert.deepEqual(route(true),route(false));
console.log("Nine days of board, mail, news, sold slots and repeat clears matched across reloads.");

// Compare actual player saves on a 99-floor route with two new recruits,
// then verify that success retains them and a failed attempt does not.
{
  let p=Player.create("RED"),s=p.realms.rescue;
  p.realms.area="hub";
  s.story.push("friends");
  const seed=96124;
  p.location=R.begin(s,27,seed);
  const a=RescueFriends.accept(s,"Rattata",7,["Tackle"]);
  const b=RescueFriends.accept(s,"Rattata",9,["Quick Attack"]);
  assert.equal(b,"Rattata #2");
  s.run.nicknames={[a]:"Pip",[b]:"Squeak"};
  for(let depth=1;depth<=99;depth++){
    assert.equal(s.run.depth,depth);
    if([2,14,26,50,80,98,99].includes(depth)){
      const saved=Player.serialize(p);
      const goal=R.floor.goal,start=R.floor.start;
      const before=s.run;
      p=Player.load(JSON.parse(saved)).player;
      s=p.realms.rescue;
      assert.deepEqual(s.run,before,"Saved run at "+depth);
      assert.deepEqual([R.floor.start,R.floor.goal],[start,goal]);
      if(depth===50){
        const loss=reload(s);
        R.fail(loss);
        assert(!loss.recruits.includes(a)&&!loss.recruits.includes(b));
      }
    }
    const next=R.advance(s);
    if(next)p.location=next;
  }
  assert(!s.run);
  const team=reload(s);
  assert(team.recruits.includes(a)&&team.recruits.includes(b));
  assert.equal(RescueStory.displayName(team,b),"Squeak");
  console.log("Buried Relic retained both recruits through seven player saves and 99 floor transitions.");
}

// Walk the other 99-floor routes through the real floor installer. These are
// transition tests, with no combat or story shortcuts asserted as victories.
const longRoutes=R.groups.flatMap(g=>g[1]).filter(id=>id!==27&&R.floorCount(id)===99);
assert.deepEqual(longRoutes.slice().sort((a,b)=>a-b),[20,23,26,58,62]);
for(const id of longRoutes){
  const name=R.zones[id].name,rule=R.rules(id);
  let s=R.load({hero:"Mudkip",partner:"Charmander",levels:{Mudkip:57},cleared:[0,1,17],
    story:["friends","Luminous Cave","Team formation"],leader:"Mudkip",bank:9999999,
    storage:{55:999},money:99999,berries:2,market:{seed:id,tier:3,sold:1}});
  J.init(s).seed=123;
  R.begin(s,id,19000+id);
  assert.equal(s.money,rule.money?99999:0);
  assert.equal(s.berries,rule.items?2:0);
  assert.equal(RescueFriends.level(s),rule.reset?1:57);
  I.receive(s,55);
  for(let depth=1;depth<=99;depth++){
    assert.equal(s.run.depth,depth,name);
    if([1,20,50,98,99].includes(depth)){
      const before=s.run,tiles=Array.from(R.floor.tiles);
      s=reload(s);R.install(s.run,s);
      assert.deepEqual(s.run,before,name+" "+depth);
      assert.deepEqual(Array.from(R.floor.tiles),tiles);
      if(depth===50){
        const loss=reload(s);
        R.fail(loss);
        assert.equal(RescueFriends.level(loss),57);
        assert.equal(loss.bank,9999999);
        assert.equal(loss.storage[55],999);
        assert(!loss.cleared.includes(id));
      }
    }
    R.advance(s);
  }
  s=reload(s);
  assert(!s.run&&s.cleared.includes(id));
  assert.equal(s.records.floors,99);
  assert.equal(s.marketDay,1);
  assert.equal(RescueFriends.level(s),57);
  assert.equal(s.berries,rule.items?3:1);
  assert.equal(s.bank,9999999);
  assert.equal(s.storage[55],999);
  console.log(name+" passed 99 floors, five reloads and a midpoint failure.");
}
