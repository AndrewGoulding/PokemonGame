"use strict";
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const B=RescueBag,I=RescueItems,F=RescueFriends,R=Rescue;
const team=extra=>R.load({hero:"Bulbasaur",partner:"Pikachu",story:["friends"],...extra});
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));

// tools/trace-rescue-inventory.py executes 08001248 including native RNG and compaction.
const results=[];
for(let seed=0;seed<64;seed++)for(const size of [0,3,20]){
  const s=team({money:8765,bank:543210,held:{Bulbasaur:17,Magnemite:18}});
  RescueMissions.init(s).seed=seed;
  s.run={zone:1};
  for(const id of [55,19,1,123,58,200,74,232,83,82,71,72,21,22,23,30,31,33,34,45].slice(0,size)){
    for(let n=0;n<(id===1?37:1);n++)I.receive(s,id);
  }
  B.lose(s);
  results.push([B.slots(s),s.missions.seed,s.money,s.bank,B.held(s,"Bulbasaur"),B.held(s,"Magnemite")]);
}
assert.equal(createHash("sha256").update(JSON.stringify(results)).digest("hex"),
  "940ea9ee823d1d130c70959577b25dd97b02d1ef639ac7d3950222f09180aeec");
{
  const s=team({stored:9,gear:19,item19:1,bank:9999990,money:50});
  assert.equal(B.active(s,"Bulbasaur"),19);
  assert.equal(B.count(s),0);
  assert(!B.bank(s,true,10));
  assert(B.bank(s,true,9));
  assert(B.bank(s,false,99958));
  assert(!B.bank(s,false,1));
  assert.equal(B.credit(s,10),0);
  assert(B.withdraw(s,55,9));
  assert(!reload(s).storage[55]);
  assert(B.take(s,"Bulbasaur"));
  for(const id of [19,123,46,I.machines[0],55]){
    if(!B.amount(s,id))I.receive(s,id);
    assert(B.store(s,id,1));
    assert(B.withdraw(s,id,1));
  }
  assert.deepEqual(B.slots(reload(s)),B.slots(s));
  assert(!B.store(s,124,1));
  assert(!B.store(s,55,-1));
  assert(!B.withdraw(s,55,1.5));
}
{
  const s=team({storage:{1:999},berries:19});
  assert(B.withdraw(s,1,90));
  assert(B.withdraw(s,1,9));
  assert.equal(B.count(s),20);
  assert(!B.withdraw(s,1,1));
  assert.equal(B.reward(s,55,1),"storage");
  assert(B.store(s,1,99));
  assert.equal(s.storage[1],999);
  I.receive(s,1);
  assert(!B.store(s,1,1));
  assert.equal(B.amount(s,1),1);
  B.sort(s);
  assert.deepEqual(B.slots(reload(s)),B.slots(s));
}
{
  const s=team({money:300,berries:3,held:{Bulbasaur:17,Magnemite:18}});
  R.begin(s,62);
  assert.equal(B.count(s),0);
  assert.equal(B.held(s,"Bulbasaur"),0);
  assert.equal(B.held(s,"Magnemite"),18);
  I.receive(s,123);
  const t=reload(s);
  assert.equal(B.amount(t,123),1);
  assert(!B.store(t,123,1));
  assert(!B.bank(t,false,1));
  R.endRun(t);
  assert.equal(t.money,0);
  assert.equal(t.berries,0);
}
{
  const s=team({escapeOrbs:1,money:120,held:{Pikachu:19}});
  R.begin(s,1);
  F.accept(s,"Rattata",7);
  assert(R.escape(s));
  assert(s.recruits.includes("Rattata"));
  assert.equal(s.money,120);
  assert.equal(B.held(s,"Pikachu"),19);
}
{
  const s=team({item1:37,berries:19});
  assert(B.give(s,"Magnemite",1));
  const t=reload(s);
  assert.equal(B.heldQty(t,"Magnemite"),37);
  I.receive(t,55);
  assert(!B.take(t,"Magnemite"));
  assert.equal(B.take(t,"Magnemite",true),"storage");
  assert.equal(t.storage[1],37);
}
{
  const s=team();
  R.begin(s,1);
  I.receive(s,82,true);
  I.receive(s,82);
  const t=reload(s);
  assert(!B.blocked(t,82));
  assert(RescueCombat.eat(t,82));
  assert(B.blocked(t,82));
  assert(!RescueCombat.eat(t,82));
  B.clean(t);
  assert(RescueCombat.eat(t,82));
}
(async()=>{
  for(const kind of ["leave","timeout"]){
    const trip=team({money:456,bank:789,held:{Pikachu:20},storage:{55:14}});
    R.begin(trip,1);
    const p={realms:{rescue:trip}},actions={say:async()=>{},warp:async()=>{}};
    await RescueScreen.event(p,"leave",{...actions,confirm:async()=>false});
    assert(trip.run);
    await RescueScreen.event(p,kind,{...actions,confirm:async()=>true});
    assert(!trip.run);
    assert.deepEqual([trip.money,trip.bank,trip.storage[55],B.held(trip,"Pikachu")],[0,789,14,0]);
  }
  const full=team({berries:20,storage:{58:999}});
  RescueMissions.init(full).list=[{zone:1,depth:2,type:0,reward:2,prize:58,client:16,target:16,active:true}];
  R.begin(full,1);
  full.run.completed=[2];
  full.run.depth=R.zones[1].floors.length;
  await RescueScreen.event({realms:{rescue:full}},"goal",{
    choose:async(prompt,x,y,list)=>{
      const index=list.findIndex(v=>["Trash Toolbox Item","Oran Berry","Storage"].includes(v));
      assert(index>=0,prompt);
      return index;
    },confirm:async()=>true,warp:async()=>{},say:async()=>{}
  });
  // One Reviver Seed from the job and another from the first story clear.
  assert.equal(full.storage[55],2);
  assert.equal(full.reviverSeeds,2);
  assert.equal(full.storage[63],1);
  assert.equal(full.berries,18);
  // Declining a full-storage reward must not print the receipt for keeping it.
  const decline=team({berries:20,storage:{58:999},cleared:[0,1,2]});
  RescueMissions.init(decline).list=[{zone:1,depth:2,type:0,reward:2,prize:58,client:16,target:16,active:true}];
  R.begin(decline,1);
  decline.run.completed=[2];
  decline.run.depth=R.zones[1].floors.length;
  const transcript=[];
  await RescueScreen.event({realms:{rescue:decline}},"goal",{
    choose:async(prompt,x,y,list)=>list.includes("Trash Received Item")?1:0,
    warp:async()=>{},say:async pages=>transcript.push(...[].concat(pages))
  });
  assert(!transcript.some(line=>line.includes("received the promised")));
  assert(transcript.findIndex(line=>line.includes("rescue points"))>transcript.findIndex(line=>line.includes("Reviver Seed")));
  assert.equal(B.amount(decline,58),0);
  assert.equal(decline.missions.list.length,0);
  // Batch withdrawal with one slot left must not partially transfer either item.
  const cramped=team({berries:19,storage:{58:1,74:1}});
  const log=[];
  await RescueScreen.event({realms:{rescue:cramped},location:{map:R.camp}},"Kangaskhan",{
    say:async lines=>log.push(...lines),
    choose:async (prompt,x,y,items,opts)=>{
      if(opts?.marked){
        opts.marked.add(0);opts.marked.add(1);return 0;
      }
      if(prompt.includes("Storage"))return 1;
      assert.match(prompt,/Anything else/);
      return -1;
    }
  });
  assert(log.some(l=>l.includes("enough space")));
  assert(log.some(l=>l.includes("Snuffle")));
  assert.equal(B.count(cramped),19);
  assert.deepEqual(cramped.storage,{58:1,74:1});
  const blocked=team({berries:1,storage:{55:B.maxStorage}});
  const answers=[0,0,-1];
  await RescueScreen.event({realms:{rescue:blocked}},"Kangaskhan",{
    say:async lines=>log.push(...lines),choose:async()=>answers.shift()
  });
  assert(log.some(l=>l.includes("any more of that item")));
  assert.equal(blocked.berries,1);
  assert.equal(blocked.storage[55],B.maxStorage);
  for(const [money,bank,choice,expected] of [
    [0,B.maxSavings,0,"not to have any money"],
    [1,B.maxSavings,0,"safe is about to burst"],
    [B.maxMoney,0,1,"possibly carry any more"],
    [0,0,1,"no money saved"],
    [100,0,0,"Very well."]
  ]){
    const account=team({money,bank}),messages=[],keys=[choice,-1,3];
    await RescueScreen.event({realms:{rescue:account}},"Persian",{
      say:async lines=>messages.push(...lines),choose:async()=>keys.shift()
    });
    assert(messages.some(page=>page.includes(expected)),expected);
    assert.deepEqual([account.money,account.bank],[money,bank]);
  }
  const sleepy=team({story:["friends","Fugitives"],money:10,bank:B.maxSavings-1});
  const replies=[0,3],dialogue=[];
  await RescueScreen.event({realms:{rescue:sleepy}},"Persian",{
    say:async lines=>dialogue.push(...lines),choose:async()=>replies.shift()
  });
  assert(dialogue.some(page=>page.startsWith("Ssssnore")));
  assert(dialogue.some(page=>page.includes("1 Poké")));
  assert.deepEqual([sleepy.money,sleepy.bank],[9,B.maxSavings]);
  const s=team({money:1234,berries:10,held:{Bulbasaur:19,Pikachu:21,Magnemite:17}});
  const p={realms:{rescue:s}};
  const event=(kind,...choices)=>RescueScreen.event(p,kind,{choose:async()=>choices.shift(),
    confirm:async()=>true,warp:async to=>{p.location=to;},say:async()=>{}});
  await event("Kangaskhan",0,0,2,0,4,0,1,3);
  assert.equal(s.storage[55],4);
  await event("Kangaskhan",1,0,1,0,1,3);
  assert.equal(s.berries,7);
  await event("Persian",0,2,0,5,0,0,3);
  assert.equal(s.bank,500);
  R.begin(s,1);
  F.accept(s,"Rattata",7);
  assert.equal(R.takeDamage(s,s.partner,999),"failed");
  assert(s.run.partnerFailed);
  await event("exhausted");
  assert(!s.run&&!s.recruits.includes("Rattata"));
  assert.deepEqual(s.held,{Magnemite:17});
  assert.deepEqual([s.money,s.bank,s.storage[55]],[0,500,3]);
  assert.equal(R.fail(s),undefined);
  console.log("192 B24E defeat traces, storage, equipment, entry, escape and partner failure passed.");
})();

// Joyous Tower. Equip a found Pass Scarf over a Mobile Scarf without
// losing either item, even after filling the last bag slot.
{
  const s=team({held:{Bulbasaur:9}});
  const p={location:R.begin(s,58,1),realms:{rescue:s}};
  for(let i=0;i<19;i++)I.receive(s,58);
  I.receive(s,44);
  const wall=R.floor.tiles.findIndex((v,i)=>!v&&i>56&&i%56>0&&i%56<55);
  const collision=()=>WORLD_MAPS[R.woods].collision[wall];
  assert.equal(collision(),0);
  const equip=()=>RescueEffects.use(p,44,B.slots(s).find(v=>v[0]===44));
  s.run.stickyHeld=["Bulbasaur"];
  assert(!equip());
  assert.equal(B.held(s,"Bulbasaur"),9);
  B.clean(s);
  assert(equip());
  assert.equal(collision(),1);
  assert.equal(B.held(s,"Bulbasaur"),44);
  assert.equal(B.amount(s,44),0);
  assert.equal(B.amount(s,9),1);
  const loaded=reload(s);
  assert.equal(B.held(loaded,"Bulbasaur"),44);
  assert.equal(B.slots(loaded).length,20);
  assert.equal(B.amount(loaded,9),1);
  assert.equal(loaded.reviverSeeds,19);
}
