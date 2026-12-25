"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto");
require("./browser/lib").loadHeadless();
const hash=rows=>crypto.createHash("sha256").update(JSON.stringify(rows)).digest("hex");
// Unicorn B24E 0x72ac8 with the ROM learnset pointers, repeated in file order.
// Include all four slots, the ordered [bound, incoming state] pairs and final state.
const init=RescueSpawns.tables.map((_,i)=>{
  const r={rng:1,trace:[]};
  return [RescueMoves.preload(i,r),r.trace,r.rng];
});
assert.equal(init.length,839);
assert.equal(hash(init),"e8d9b64e21af25cf680be089e71538bc2b8217fc1477ec51dd8530820947eaf2");
console.log("839 ROM spawn tables matched.");
// 0x7bb94, neutral actors, usable slots and clear adjacent tiles.
// External actor and visibility predicates supplied by the fixture.
const A=RescueAI,rows=[],f=A.layout({tiles:Array(81).fill(1),levels:{},objects:{}},9,9,
  [Array.from({length:81},(_,i)=>i)]);
const actor=(x,y,side)=>({...RescueCombat.unit("Rattata",10),x,y,side,skills:[]});
for(const ids of [[154],[154,224,260,1],[154,217],[224,154]]){
  const names=ids.map(i=>RescueLearnsets.moves[i][0]);
  for(const count of [0,1,2])for(const seed of [0,1,2,3,7,11,39,55,123456,777]){
    const r={rng:seed,trace:[]},u=actor(4,4,1);
    u.pp=Object.fromEntries(names.map(n=>[n,10]));
    const list=[...([actor(4,5,0),actor(5,4,0)].slice(0,count)),u];
    const action=A.chooseEnemy(f,list,u,RescueRng.stream(r));
    rows.push([ids,count,seed,action?.move?21:action?50:0,action?.move?names.indexOf(action.move):0,r.trace,r.rng]);
  }
}
assert.equal(hash(rows),"bb6a5e5593885bd32dc0066453905cae35278163b3dd16711ee72dbb1466c160");
console.log(rows.length,"ROM attack selection comparisons passed.");
// Full HP, neutral stages, normal terrain, one adjacent enemy, wild PP and
// Status Checker enabled. Four seeds for each of the first 354 move IDs.
const single=[];
for(const seed of [0,1,7,23456])for(let id=1;id<=354;id++){
  const u=actor(4,4,1),r={rng:seed,trace:[]};
  u.pp={[RescueLearnsets.moves[id][0]]:10};
  const a=A.chooseEnemy(f,[actor(4,5,0),u],u,RescueRng.stream(r));
  single.push([id,[seed,a?.move?21:a?50:0,0,r.trace,r.rng]]);
}
assert.equal(hash(single),"682b6f8056bc0f53efd9403f81d51c6e9c4aad12ab7c282978d5d298dbd7883f");
console.log(single.length,"single-move ROM selections passed.");
// 0x6b6c4 -> 0x6b7f8. Stub entity allocation, movement and graphics. Use
// one open room with a visible leader so initial pursuit consumes no draws.
const spawned=[];
for(const table of [0,1,2,24])for(const seed of [0,1,2,3,7,11,39,55,123456,777]){
  const flags=[],r={rng:seed,trace:[]},room=Array.from({length:1792},(_,i)=>i);
  const board=A.layout({tiles:room.map(()=>1),start:400,goal:500,objects:{},levels:{},initial:{},
    params:{pokemon_spawn_idx:table}},56,32,[room]);
  for(const k of [1,9,11,56,57,390,1703,1790])flags[k]=8;
  const entries=RescueSpawns.tables[table];
  RescueLayout.spawnWild(board,r,flags,entries,0,0);
  spawned.push([table,seed,board.spawns.map(k=>[k,entries.find(([id])=>RescueData.species[id]?.[0]===board.objects[k])[0],
    board.initial[k].fx.sleep===127]),r.trace,r.rng]);
}
assert.equal(hash(spawned),"170a32581e2697a6cd06670090da0bf02ffbbb596114843075b194a11755e457");
console.log(spawned.length,"ROM spawn scans and sleep checks passed.");
{
  const u=actor(4,4,1),list=[actor(4,5,0),u],r={rng:1,trace:[]};
  const duplicate={enemyMoves:{Rattata:{10:[154,154,0,0]}}};
  u.pp=RescueMoves.enemyPP(duplicate,"Rattata",10,{"Tackle#1":3});
  assert.equal(u.pp["Tackle#1"],3);
  assert.equal(A.chooseEnemy(f,list,u,RescueRng.stream(r)).slot,"Tackle#1");
  assert.deepEqual(r.trace,[[80,1],[1,1566083942]]);
  assert.equal(r.rng,3769590079);
  u.pp={Tackle:10};
  for(const [seed,bounds,end] of [[1,[100],1566083942],[2,[100,45,1],2124268665]]){
    u.fx={status:"Confused",sleep:2};
    const state={rng:seed,trace:[]};
    A.decide(f,list,u,RescueRng.stream(state));
    assert.deepEqual(state.trace.map(([n])=>n),bounds);
    assert.equal(state.rng,end);
  }
}
{
  const s=Rescue.load();
  Rescue.begin(s,1);
  const run=s.run;
  run.seed=55;
  delete run.rng;
  const location=Rescue.install(run,s);
  const before=run.rng,initial=Rescue.floor.initial;
  A.store(A.scene(s,Rescue.floor,location));
  const loaded=Rescue.load(JSON.parse(JSON.stringify(s)));
  Rescue.install(loaded.run,loaded);
  assert.equal(loaded.run.rng,before);
  assert.deepEqual(Rescue.floor.initial,initial);
  assert.deepEqual(loaded.run.board.foes,run.board.foes);
  delete loaded.run.enemyRng;
  Rescue.install(loaded.run,loaded);
  assert.equal(Rescue.floor.initial,undefined);
  Rescue.advance(loaded);
  assert(Rescue.floor.initial);
}
console.log("Duplicate slots, confusion, save replay and legacy floor migration passed.");
