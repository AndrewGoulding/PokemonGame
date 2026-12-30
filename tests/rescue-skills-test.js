"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const F=RescueFriends,R=Rescue,M=RescueMoves,D=RescueLearnsets;
const reload=s=>R.load(JSON.parse(JSON.stringify(s)));
const hero="Bulbasaur";
assert.equal(D.species.length,424);
assert.equal(RescueResidents.profiles.length,424);
for(const n of F.species){
  assert.equal(F.profile(n).area,F.home(n).id,n);
  assert.equal(F.profile(n).size,F.size(n),n);
  for(const level of [1,5,15,50,100]){
    const list=M.wild(n,level);
    assert(list.length&&list.length<=4&&list.length===new Set(list).size,n);
    assert(list.every(m=>M.info.get(m).pp>0));
  }
}
for(const [i,t] of D.stars.entries()){
  assert.equal(M.stars(t),i+1);
  if(t)assert.equal(M.stars(t-1),i);
}
{
  const s=R.load();
  s.iq={[hero]:999};s.skills={[hero]:[]};
  for(const id of [20,12,13,6,23])M.toggle(s,hero,id);
  assert.deepEqual(reload(s).skills[hero],[20,13,23]);
  M.toggle(s,hero,13);
  assert.deepEqual(s.skills[hero],[20,23]);
}
{
  const s=R.load({hero,levels:{Bulbasaur:14}});
  const moves=M.known(s,hero);
  assert.deepEqual(moves,["Tackle","Growl","Leech Seed","Vine Whip"]);
  assert(M.link(s,hero,moves));
  s.movePP={Bulbasaur:{Growl:1}};
  assert.deepEqual(M.use(s,hero,"Tackle"),moves);
  assert.equal(M.pp(s,hero,"Growl"),0);
  assert.deepEqual(M.links(reload(s),hero),[["Tackle","Leech Seed","Vine Whip"]]);
  assert(M.learn(s,hero,"Toxic",2));
  assert.deepEqual(M.links(s,hero),[["Tackle","Vine Whip"]]);
  R.begin(s,26);
  assert.deepEqual(M.known(s,hero),["Tackle"]);
  assert.deepEqual(M.links(s,hero),[]);
  R.endRun(s);
  assert(M.known(s,hero).includes("Toxic"));
}
{
  const s=R.load(),tm=M.machines.find(m=>m.name==="Toxic"),cut=M.machines.find(m=>m.name==="Cut");
  s.tms=[tm.id,tm.id];
  assert(!M.teach(s,"Magikarp",tm.id));
  assert(M.teach(s,hero,tm.id));
  assert(!M.teach(s,hero,tm.id));
  assert.deepEqual(s.tms,[tm.id]);
  assert.equal(s.usedTMs,1);
  RescueItems.receive(s,224);
  assert(M.teach(s,hero,cut.id));
  assert(M.owned(s,cut));
  assert(!M.learn(s,hero,"Sleep Powder",3));
  assert(M.forget(s,hero,"Cut"));
  R.begin(s,62);
  assert.equal(s.tms.length,0);
  const t=reload(s);
  R.endRun(t);
  assert.deepEqual(t.tms,[]);
}
{
  const s=R.load();
  R.begin(s,1);
  const a=F.accept(s,"Rattata",7),b=F.accept(s,"Rattata",7);
  const first=M.wild(a,7)[0];
  M.use(s,a,first);
  const t=reload(s);
  F.settle(t);R.endRun(t);
  assert.equal(M.pp(reload(t),a,first),M.pp(t,b,first)-1);
  F.farewell(t,a);
  assert(!t.movePP[a]);
}
(async()=>{
  const s=R.load({hero,levels:{Bulbasaur:14},joySeeds:1}),p={realms:{rescue:s}};
  const choices=[1,0,0,-1],questions=[];
  await RescueScreen.event(p,"bag",{choose:async q=>{questions.push(q);return choices.shift();},confirm:async()=>true,say:async()=>{}});
  assert(questions[2].includes("Poisonpowder")&&questions[3].includes("Sleep Powder"));
  assert(M.known(s,hero).includes("Poisonpowder"));
  assert(M.relearnable(s,hero).includes("Sleep Powder"));
  const answers=["Proceed",hero,"Remember","Sleep Powder","Remember","Growl","Forget","Yes",null,"No"];
  await RescueScreen.event(p,"Gulpin",{choose:async(q,x,y,list)=>list.indexOf(answers.shift()),say:async()=>{}});
  assert(M.known(reload(s),hero).includes("Sleep Powder"));
  const shop=R.load({hero,levels:{Bulbasaur:5},money:50000,story:["friends"]});
  shop.market={seed:4,tier:0,sold:0};
  const buy={realms:{rescue:shop}},tm=M.machines.find(m=>m.name==="Calm Mind");
  const steps=["Buy","Calm Mind","Buy","Yes",null,"Cancel","Proceed",hero,"Moves","Tackle","Link",null,null,"No"];
  const actions={say:async()=>{},confirm:async()=>true,choose:async(q,x,y,items)=>{
    const wanted=steps.shift();if(wanted===null)return -1;
    const index=items.findIndex(v=>v.startsWith(wanted));
    assert(index>=0,wanted);
    return index;
  }};
  await RescueScreen.event(buy,"PurpleKecleon",actions);
  await RescueScreen.event(buy,"Gulpin",actions);
  assert.equal(shop.money,50000-tm.price-150);
  assert.deepEqual(reload(shop).tms,[tm.id]);
  assert.deepEqual(M.links(reload(shop),hero),[["Tackle","Growl"]]);
  // At minimum variance Rattata spends PP only until its HP drops below half.
  // At level 8 Run Away replaces the second attack. At level 10 it replaces the first.
  for(const [level,replies] of [[8,1],[10,0],[30,0]]){
    const state=reload(shop);
    state.levels.Bulbasaur=level;
    R.begin(state,1);
    const original={...RescueRng};
    try{
      RescueRng.stream=()=>()=>0;RescueRng.int=()=>0;
      await RescueScreen.event({realms:{rescue:state}},"Rattata",{
        ...actions,choose:async(q,x,y,list)=>list.indexOf("Regular attack")
      },7,{dx:1,dy:0});
    }finally{Object.assign(RescueRng,original);}
    const recruited=reload(state),known=M.wild("Rattata",7);
    assert.deepEqual(recruited.run.pending,["Rattata"]);
    assert.deepEqual(M.known(recruited,"Rattata"),known);
    for(const [i,m] of known.entries())
      assert.equal(M.pp(recruited,"Rattata",m),M.info.get(m).pp-(i===0?replies:0));
  }
  console.log("Learnsets, PP, links, IQ groups, TM/HM rules and sequential learning passed.");
})();
