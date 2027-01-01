"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
for(const id of ["games","leisure","sports","business","tables","cabinets"])require("../ui/kamurocho-"+id);
const G=KamurochoLeisure,T=NightTables,F=KamurochoNight.factories;
const venues=Object.values(KAMUROCHO.venues).filter(v=>v.activities);
assert.deepEqual(venues.flatMap(v=>v.activities).sort(),Object.keys(G.catalog).sort());
for(const v of venues)assert(WORLD_MAPS[v.inside.map].signs.some(s=>s.script==="Kamurocho_Leisure"),v.title);
assert.deepEqual(Object.keys(G.catalog).filter(k=>!F[k]).sort(),["arena","blackjack","chess","poker","river","sea"]);
const r={yen:299,dp:12};
assert(!G.enter(r,"circuit"));assert.equal(r.yen,299);
r.yen++;assert(G.enter(r,"circuit"));assert.equal(r.yen,0);
G.settle(r,"circuit",2300,1500);G.settle(r,"circuit",400);
assert.equal(r.yen,1500);assert.equal(r.dp,12);
assert.deepEqual(Realms.load(r).leisure.best,{circuit:2300});
r.yen=Realms.MAX_YEN-3;assert.equal(G.settle(r,"pool",12,50),3);
assert.equal(T.roulette("Red",0),0);assert.equal(T.roulette(0,0),36);
assert.equal(T.dice([2,1,3]),-1);assert.equal(T.dice([3,3,6]),6);
assert.deepEqual(T.baccarat([1,4,2,5]),[[5,4],[2,1]]);
assert.equal(T.yaku([0,8,28]),5);
const s=T.shogi();
assert.equal(T.moves(s,1).length,30);
T.hand(s,1)[1]=1;assert(!T.moves(s,1).some(m=>m.from===-1));
s.cells[54]=0;assert(T.moves(s,1).some(m=>m.from===-1&&m.to===54));
const noop=()=>{};
function create(id){
  const a={held:new Set(),r:{},id,delta:{up:-1,down:1,left:-1,right:1},roll:()=>0,
    clamp:(n,l,h)=>Math.min(h,Math.max(l,n)),finish:(...args)=>a.end=args,
    g:new Proxy({translate:(x,y)=>{a.x=x;a.y=y;},rotate:v=>a.angle=v},{get:(obj,k)=>obj[k]??noop}),
    box:noop,text:noop,line:noop,dot:noop,bar:noop,list:noop,hud:status=>a.status=status};
  return Object.assign(a,F[id](a));
}
for(const id in F){
  const a=create(id);a.draw(0);
  for(const k of ["a","up","a","left","a","a","a","a","a","a","a","a","a","a","a"]){
    if(a.end)break;
    a.key?.(k,1,false);
    for(let i=0;i<20&&!a.end;i++)a.tick?.(.04,i*.04);
    a.draw(1);
  }
}
const a=create("circuit");
a.key("a");
function drive(frames){
  for(let i=0;i<frames&&!a.end;i++){a.tick(1/60);a.draw();}
}
drive(60);assert.equal(a.x,160);assert.equal(a.y,45);
a.held.add("up");drive(30);assert(a.x>160);
a.held.add("down");drive(30);const stopped=a.x;drive(20);assert.equal(a.x,stopped);
a.held.delete("down");
// Drive using only the view of the car and key presses, following both bends.
for(let i=0;i<1800&&!a.end;i++){
  const dx=a.x-Math.min(235,Math.max(85,a.x)),dy=a.y-107;
  const goal=Math.atan2(dx,-dy)+.043*(Math.hypot(dx,dy)-52);
  const diff=Math.atan2(Math.sin(goal-a.angle),Math.cos(goal-a.angle));
  a.held.delete("left");a.held.delete("right");
  if(Math.abs(diff)>.018)a.held.add(diff>0?"right":"left");
  drive(1);
}
assert.equal(a.end?.[2],1500);
console.log("All venues, wallet, tables, activity controls and manual three-lap stock win passed.");
// Cross the start line backwards, stop, then drive forward across it again.
const reverse=create("circuit");
reverse.key("a");
function frames(n,...keys){
  reverse.held.clear();
  for(const k of keys)reverse.held.add(k);
  for(let i=0;i<n;i++)reverse.tick(1/60);
  reverse.draw();
}
frames(87,"right");frames(18,"up");frames(20,"down");
assert(reverse.x<160);
frames(87,"left");frames(42,"up");
assert(reverse.x>160);assert.match(reverse.status,/Lap 1\/3/);

async function sharedScreens(){
  const player=Player.create("RED");
  Object.assign(player.realms,{area:"kamurocho",yen:10000,dp:55});
  global.Screen={say:noop};global.Overworld={resume:noop};
  const env={player,scene:{replaceChildren:noop},clearMenu:noop,show:noop,say:noop,confirm:()=>true,ultimaxLevels:noop};
  global.PokerScreen={run:(_,game,opts)=>{assert(opts.confirmLeave);return game.seats[0].chips;}};
  global.BlackjackScreen={run:(_,game,sync,opts)=>{assert(opts.confirmLeave);return game.coins;}};
  for(const id of ["poker","blackjack"])await KamurochoNight.play(id,env);
  assert.equal(player.realms.yen,10000);
  global.FishingGameScreen={run:(_,game,opts)=>{assert.equal(opts.quitPrompt,KamurochoQuit);assert.equal(game.treasure,null);game.over="landed";return game;}};
  for(const id of ["river","sea"])await KamurochoNight.play(id,env);
  assert(player.realms.yen>10000);
  let count=0;
  global.UltimaxScreen={party:UltimaxParty.roster,battle:(_,b,inventory,opts)=>{
    assert(opts.confirmRun);
    assert.equal(b.allies[0].hp,b.allies[0].maxHp-count++);
    b.allies[0].hp--;
    return "won";
  }};
  await KamurochoNight.play("arena",env);
  assert.equal(count,3);assert.equal(player.realms.ultimaxVitals.player.damage,3);
  assert(player.realms.ultimaxExp.player>0);
  assert.equal(player.realms.dp,55);
  console.log("Reverse crossing, chips, catches, coliseum damage and EXP passed.");
}
sharedScreens().catch(e=>{console.error(e);process.exitCode=1;});
