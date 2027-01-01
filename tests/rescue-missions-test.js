"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
const J=RescueMissions,D=RescueMissionData,I=RescueItems,F=RescueFriends;
// Window formatting must preserve the plain, accessible transcript.
for(const [key,pages] of Object.entries(RescueDirection.receipts)){
  assert.deepEqual(pages.map(text=>text.replace(/#C.|#R|#\+/g,"").replace(/\s+/g," ").trim()),RescueScenes[key]);
}
assert.equal(RescueDirection.clientFaces.length,57);
assert(RescueDirection.clientFaces.includes(10)&&!RescueDirection.clientFaces.includes(16));
// B24E Thumb 0803C1D0 and 0803C200, called with {id,floor} and mission type.
const rows=[];
for(const [zone,{list}] of Object.entries(D.floors)){
  list.forEach((v,depth)=>{
    if(v)for(let type=0;type<5;type++){
      const {grade,points}=J.rating({zone,depth,type});
      rows.push([+zone,depth,type,grade,points]);
    }
  });
}
assert.equal(rows.length,6355);
assert.equal(require("node:crypto").createHash("sha256").update(JSON.stringify(rows)).digest("hex"),
  "e73a09521f846131ce5aaab1fafa93f871c351fb0b0850cb794f8cfe59c1faef");
for(const [i,n] of [50,500,1500,3000,7500,15000].entries()){
  assert.equal(J.rank(n-1),i);assert.equal(J.rank(n),i+1);
}
function team(){
  const s=Player.create("RED").realms.rescue;
  Object.assign(s,{hero:"Pikachu",partner:"Squirtle",cleared:Object.keys(D.floors).map(Number)});
  J.init(s).seed=123456;
  return s;
}
const job=(depth,type=0,reward=0)=>({zone:1,depth,type,client:16,target:type===1||type===2?290:16,
  item:55,prize:58,seed:123,reward,active:true});
{
  const request=job(2,3,9);
  request.area="Dragon Cave";
  const info=J.letter(request);
  assert.equal(info.location,"Near Thunderwave Cave B2F");
  assert.equal(info.values[4],"Friend Area");
  assert.equal(J.letter({...job(2,1),client:D.family[0][0],target:D.family[0][1]}).title,"Save my child!");
  const s=team(),m=J.refresh(s);
  assert.deepEqual(m,J.refresh(team()));
  assert(m.board.length>=5&&m.board.length<=8);
  const types=new Set(),prizes=new Set(),figures=new Set();
  for(let day=1;day<=200;day++){
    s.marketDay=day;m.mail=[];m.points=day>10?50:0;
    J.refresh(s);
    const all=[...m.mail,...m.board];
    assert.equal(new Set(all.map(j=>j.zone+"/"+j.depth)).size,all.length);
    assert(m.mail.filter(j=>j.area).length<=1);
    for(const j of all){
      const letter=J.letter(j);
      assert(letter.title&&letter.body&&letter.values.length===5);
      assert(!/undefined|%s|#C|#R/.test(JSON.stringify(letter)));
      types.add(j.type);prizes.add(j.reward);
      if([234,235].includes(j.prize)&&![0,5,9].includes(j.reward))figures.add(j.prize);
      if(!m.points)assert.notEqual(j.type,2);
      if(j.area)assert(J.rating(j).grade);
      assert(D.floors[j.zone].list[j.depth]);
      assert(j.depth>=D.floors[j.zone].list.length>>1);
      assert(I.catalog.includes(j.prize)||[234,235].includes(j.prize),j.prize);
    }
    assert.deepEqual(Rescue.load(s).missions,m);
  }
  assert.deepEqual([...figures].sort(),[234,235]);
  assert.equal(types.size,5);assert.equal(prizes.size,9);
  while(m.list.length<8){
    const next=m.board.find(j=>!J.accepted(s,j));
    if(!next){s.marketDay++;J.refresh(s);continue;}
    assert(J.accept(s,next));
    assert(m.board.includes(next)&&!J.accept(s,next));
    assert.deepEqual(Rescue.load(s).missions,m);
  }
  s.marketDay++;J.refresh(s);assert(!J.accept(s,m.board[0]));
}
{
  const s=team(),m=s.missions;
  m.points=45;m.list=[job(2,1),job(3,4,1),job(4,3,5)];
  s.berries=0;const money=s.money,seeds=s.reviverSeeds;
  Rescue.begin(s,1);Rescue.advance(s);
  const f=Rescue.floor;
  assert(Number.isInteger(f.client)&&f.client!==f.goal&&f.client!==f.start);
  assert.equal(Rescue.step({realms:{rescue:s},location:{x:f.client%56,y:Math.floor(f.client/56)}}).kind,"mission");
  assert(J.rescue(s,f));assert(!J.rescue(s,f));
  Rescue.advance(s);
  assert(!J.rescue(s,Rescue.floor));s.berries=2;
  assert(J.rescue(s,Rescue.floor));
  assert.deepEqual(Rescue.load(s).run.completed,[2,3]);
  s.escapeOrbs=1;assert(Rescue.escape(s));
  assert.equal(m.points,60);assert.equal(m.list.length,0);
  assert.equal(s.money,money+400);assert.equal(s.reviverSeeds,seeds+1);assert.equal(s.berries,0);
}
{
  const s=team(),m=s.missions;
  m.list=[job(2,2,8)];m.points=14999;
  // Use a fixed starting room so a random first turn cannot KO the escort.
  Rescue.begin(s,1,351);const guest=s.run.escort;
  assert(F.party(s).includes(guest));
  const pos={x:Rescue.floor.start%56,y:Math.floor(Rescue.floor.start/56)};
  RescueAI.walk(s,Rescue.floor,pos,pos);
  assert(s.run.board.allies.some(v=>v.name===guest));
  assert.equal(Rescue.load(s).run.escort,guest);
  s.reviverSeeds=0;assert.equal(Rescue.takeDamage(s,guest,999),"failed");assert.equal(s.run.hp,0);
  Rescue.endRun(s);assert.equal(m.points,14999);assert.equal(m.list.length,1);
  Rescue.begin(s,1);Rescue.advance(s);
  const f=Rescue.floor;
  assert(!J.rescue(s,f));
  s.run.board={allies:[{name:guest,k:f.client}],foes:[]};
  assert(J.rescue(s,f));assert(!F.party(s).includes(guest));
  const lines=J.settle(s).filter(l=>/ received |gained access to the Friend Area/.test(l));
  assert.equal(new Set(lines).size,3);
  assert(s.story.includes("Lucario Statue"));assert.deepEqual(J.settle(s),[]);
}
for(const grade of new Set(rows.map(r=>r[3]))){
  const [zone,depth,type]=rows.find(r=>r[3]===grade&&r[2]===0);
  for(const reward of [0,1,2,3,5,6,7,8,9]){
    const s=team(),m=s.missions,j={...job(depth,type,reward),zone};
    if(reward===9)j.area="Dragon Cave";
    m.list=[j];m.points=99999998;s.run={zone,completed:[depth]};
    const money=s.money;
    const lines=J.settle(s);
    const target=J.species(j.target),item=I.label(j.item);
    const thanks=["rescuing me","rescuing "+target,"escorting me to "+target,"getting me the "+item,"delivering the "+item];
    assert.equal(lines[0],J.species(j.client)+": Thank you for "+thanks[type]+"!");
    assert.equal(m.points,99999999);
    assert.equal(s.money-money,(grade+1)*(reward<=1?100:reward===5||reward===6?200:0));
    assert.equal(lines.filter(l=>/ received |gained access to the Friend Area/.test(l)).length,[1,2,1,2,0,1,2,1,3,1][reward]);
    if(j.area)assert(s.story.includes(j.area));
  }
}
for(const boundary of [50,500,1500,3000,7500,15000]){
  const s=team(),m=s.missions;
  m.points=boundary-5;m.list=[{...job(3,0,9),area:"Sky Blue Plains"}];
  s.story.push("Sky Blue Plains");s.money=99500;
  s.run={zone:1,completed:[3]};
  const receipt=J.settle(s);
  assert(receipt.some(line=>line.includes("already have the Sky Blue Plains Friend Area")));
  assert(receipt.some(line=>line.includes("1,000 Poké")));
  const windows=s.run.thanks[0].windows;
  assert(receipt.some(line=>line.includes("Kept 499 Poké")));
  assert.equal(windows[receipt.indexOf("Kept 499 Poké after the carry limit.")],undefined);
  assert.deepEqual(windows[receipt.indexOf("Congratulations!")].slice(0,2),["reward_promotion",0]);
  assert.deepEqual(windows[receipt.indexOf("Congratulations!")+1].slice(0,2),["reward_promotion",1]);
  assert(receipt.some(line=>line.includes("from the "+J.ranks[J.rank(boundary-1)]+" Rank to the "+J.ranks[J.rank(boundary)]+" Rank!")));
  assert.equal(s.money,99999);
  delete s.run;
  const saved=Rescue.load(s);
  assert.equal(saved.missions.points,boundary);
  assert.equal(J.rank(saved.missions.points),J.rank(boundary-1)+1);
  assert.equal(saved.missions.list.length,0);
}
// B24E 0803C21C with item parameters at 0830CC28 and seeds at
// 0203B07C. Only the client name formatter was bypassed in the trace.
{
  const out=[],tested=new Set(),receive=I.receive;
  for(const [zone,depth,type] of rows){
    if(type!==0&&type!==2)continue;
    const d=J.rating({zone,depth,type}).difficulty;
    if(tested.has(d))continue;
    tested.add(d);
    for(const seed of [0,1,123456,0xabcdef01])for(const reward of [3,8]){
      const s=team(),m=s.missions,ids=new Set();
      m.seed=seed;m.list=[{...job(depth,type,reward),zone}];
      s.run={zone,completed:[depth]};
      I.receive=(s,id)=>{ids.add(id);receive(s,id);};
      J.settle(s);
      for(const flag of s.story)if(flag.startsWith("figure"))ids.add(+flag.slice(6));
      assert.equal(ids.size,reward===3?2:3);
      if(ids.size===2)ids.add(0);
      out.push([zone,depth,type,seed,reward,...ids,m.seed]);
    }
  }
  I.receive=receive;
  assert.equal(out.length,120);
  assert.equal(require("node:crypto").createHash("sha256").update(JSON.stringify(out)).digest("hex"),
    "9b3c83ab81e9f12029ed5d82f880d465498b7e80af13631c1bf3d8def02f776b");
}
console.log("Mission generation, save, clients, escorts, delivery, item checks, ranks and payouts passed.");
{
  const s=team(),m=s.missions;
  m.list=[job(2,3),job(3,3),{...job(4,3),active:false}];
  s.berries=2;
  Rescue.begin(s,1);
  RescueBag.sticky(s,RescueBag.slots(s).find(row=>row[0]===55));
  const copy=Rescue.load(s);
  assert.deepEqual([...J.readyJobs(copy)].map(j=>j.depth),[2]);
  J.settle(copy);
  assert.equal(copy.berries,1);
  assert.deepEqual(copy.missions.list.map(j=>j.depth),[3,4]);
  assert.equal(J.readyJobs(copy).size,0);
  RescueBag.clean(copy);
  assert.equal(J.readyJobs(copy).size,1);
}
