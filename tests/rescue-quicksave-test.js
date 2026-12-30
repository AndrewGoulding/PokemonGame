"use strict";
const T=require("./browser/lib"),assert=require("node:assert/strict");
T.loadHeadless();
global.Image=class {};
require("../ui/rescue");
const R=Rescue,required=[26,27,34,35,37,58,60];
const fresh=()=>Player.load(JSON.parse(T.makeSave(p=>{
  p.money=13579;
  Object.assign(p.realms,{area:"hub",dp:2468,kingdomCoins:51});
  const s=p.realms.rescue=R.load({hero:"Pikachu",partner:"Squirtle",money:300,bank:700,
    levels:{Pikachu:60,Squirtle:60},team:["Squirtle"],held:{Pikachu:38},storage:{55:10},
    cleared:[0,1,17,19,...required],story:["friends","Surf","Team formation","Luminous Cave"]});
  p.location=R.home(s);
}))).player;
const text=()=>localStorage.getItem(Save.KEY);
function interrupt(write){
  const before=text(),original=localStorage.setItem;
  localStorage.setItem=()=>{throw Error("Quota exceeded");};
  try{assert.equal(write().ok,false);}finally{localStorage.setItem=original;}
  assert.equal(text(),before);
}
function preserved(p){
  assert.equal(p.money,13579);
  assert.equal(p.realms.dp,2468);
  assert.equal(p.realms.kingdomCoins,51);
  assert.equal(p.realms.rescue.bank,700);
  assert.equal(p.realms.rescue.storage[55],10);
}
async function depart(zone,mode){
  const p=fresh(),s=p.realms.rescue,steps=[];
  await RescueScreen.event(p,"dungeons",{
    choose:async(q,x,y,items)=>{
      const i=items.findIndex(label=>label.startsWith(R.zones[zone].name));
      assert(i>=0,R.zones[zone].name);return i;
    },
    say:async()=>{},
    confirm:async q=>{
      if(q.includes("Game will be saved before entering.")){steps.push("warning");return mode!=="cancel";}
      return true;
    },
    saveRescue:async(kind,id)=>{
      assert(!s.run);assert.equal(id,zone);assert.equal(kind,"departure");
      steps.push("write");
      if(mode==="fail"){interrupt(()=>Save.write(p,{kind,zone}));return false;}
      return Save.write(p,{kind,zone}).ok;
    },
    warp:async to=>{steps.push("entry");p.location=to;}
  });
  assert.deepEqual(steps,mode==="cancel"?["warning"]:mode==="fail"?["warning","write"]:
    mode==="ordinary"?["entry"]:["warning","write","entry"]);
  if(mode==="cancel"||mode==="fail")assert(!s.run);
  else assert.equal(s.run.zone,zone);
}
(async()=>{
  assert.deepEqual(Object.keys(R.zones).map(Number).filter(z=>R.rules(z).saveRequired),required);
  Save.write(fresh());
  for(const zone of required){
    const old=text();
    await depart(zone,"cancel");
    await depart(zone,"fail");
    assert.equal(text(),old);
    await depart(zone,"success");
    const checkpoint=Save.read();
    assert.equal(checkpoint.rescue.kind,"departure");
    assert(!checkpoint.player.realms.rescue.run);
    assert.equal(checkpoint.player.realms.rescue.money,300);
    interrupt(()=>Save.continueRescue(checkpoint));
    assert.equal(checkpoint.player.realms.rescue.money,300);
    assert(Save.continueRescue(checkpoint).ok);
    const back=Save.read();
    assert(!back.rescue);
    assert.equal(back.player.realms.rescue.money,0);
    preserved(back.player);
  }
  await depart(0,"ordinary");
  for(const zone of [1,26,27,58,75]){
    const p=fresh(),s=p.realms.rescue;
    p.location=R.begin(s,zone,351);
    RescueActions.act(s,p.location,"wait");
    const r=s.run;
    r.fx.speedBoostFrames=249;
    const snapshot=()=>Save.write(p,{kind:"quick",zone});
    const stamp=p.savedAt;
    interrupt(snapshot);
    assert.equal(p.savedAt,stamp);
    assert(snapshot().ok);
    const prior=text(),a=Save.read(),b=Save.read();
    assert.equal(text(),prior);
    assert.equal(a.rescue.kind,"quick");
    assert.deepEqual(a.player.location,p.location);
    const live=a.player.realms.rescue.run;
    for(const key of ["zone","depth","seed","rng","windActions","turns","hp","belly","taken","fx","temporary"])
      assert.deepEqual(live[key],r[key],zone+" "+key);
    assert.deepEqual(live.board.foes.map(v=>v.k),r.board.foes.map(v=>v.k));
    interrupt(()=>Save.continueRescue(a));
    assert(Save.continueRescue(a).ok);
    assert.equal(a.player.realms.rescue.run,live);
    assert.equal(a.player.realms.rescue.money,s.money);
    const spent=text();
    assert(!Save.continueRescue(b).ok);
    assert.equal(text(),spent);
    const back=Save.read();
    assert(!back.player.realms.rescue.run);
    assert.equal(back.rescue.kind,"interrupted");
    assert.equal(back.player.realms.rescue.money,zone===75?300:0);
    preserved(back.player);
    assert(Save.continueRescue(back).ok);
    assert(!Save.read().rescue);
    assert.equal(Save.read().player.realms.rescue.marketDay,back.player.realms.rescue.marketDay);
  }
  console.log("Seven departure saves, cancellation, failure, interruption, one-shot resume and other realms passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
