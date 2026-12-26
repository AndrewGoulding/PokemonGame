"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
// Plan a route from the live board. Only keys are sent to the running game.
function plan(){
  const p=Overworld.position(),s=Game.player.realms.rescue,r=s.run,f=Rescue.floor;
  if(!r||p.map!=="TinyWoods")return {end:true,map:p.map,cleared:s.cleared};
  const k=p.y*56+p.x,dirs=RescueResidents.directions;
  const set=r.setMoves?.[s.hero];
  const base={max:Rescue.leaderStats(s)[0],pp:set&&RescueMoves.pp(s,s.hero,set),level:RescueFriends.level(s,s.hero),zone:r.zone,depth:r.depth,turn:r.windActions||0,k,hp:r.hp,belly:r.belly,ally:r.board?.allies?.[0]?.k};
  if(!Overworld.idle()||GbaMenus.showing)return {...base,busy:true,menu:GbaMenus.showing};
  const open=i=>i>=0&&i<56*32&&!WORLD_MAPS.TinyWoods.collision[i];
  const possible=(i,dx,dy)=>open(i+dx+56*dy)&&(!dx||!dy||open(i+dx)&&open(i+56*dy));
  const enemy=dirs.findIndex(([x,y])=>possible(k,x,y)&&f.levels[k+x+56*y]);
  if(enemy>=0)return {...base,attack:true,d:enemy};
  if(!f.soloBoss&&k===f.goal)return {...base,d:dirs.findIndex(([x,y])=>possible(k,x,y))};
  const goals=r.board?.foes.filter(v=>f.guardSpawns?.includes(v.id)).map(v=>v.k)||[];
  if(!goals.length)goals.push(f.soloBoss?f.guardSpawns[0]:f.goal);
  const seen=new Set([k]),queue=[[k,null]];
  for(const [i,first] of queue)for(let d=0;d<8;d++){
    const [x,y]=dirs[d],j=i+x+56*y;
    if(seen.has(j)||!possible(i,x,y))continue;
    if(goals.includes(j))return {...base,d:first??d};
    seen.add(j);queue.push([j,first??d]);
  }
  return {...base,blocked:true,goals};
}
async function run(zone){
  const seed=Number(process.argv[3]||1);
  assert([0,1,2].includes(zone)&&Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff);
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    // Independent entrance saves. Use normal movesets at each starting level.
    const level=[5,7,12][zone];
    Object.assign(team,{hero:"Charmander",partner:"Squirtle",levels:{Charmander:level,Squirtle:level}});
    RescueFriends.initialize(team);
    p.location=Rescue.begin(team,zone,seed);
    assert(RescueActions.set(team,zone?"Ember":"Scratch"));
  },null,{out:"/tmp/rescue-route-"+zone+"-"+seed});
  try{
    await s.boot();await s.wait(1800);
    const kb=s.page.keyboard;
    const chord=async keys=>{
      for(const k of keys)await kb.down(k);
      await s.wait(76);
      for(const k of keys.reverse())await kb.up(k);
    };
    let prev="",same=0,steps=0,attacks=0,last="",busy=0;
    for(let i=0;i<2100;i++){
      const a=await s.eval(plan);
      if(s.errors.some(e=>!e.includes("404")))throw Error(s.errors.join());
      if(a.end){
        console.log("finish",zone,steps,attacks,a);
        assert(a.cleared.includes(zone));
        assert(steps>0);
        assert.equal(last,[3,5,9][zone]);
        return;
      }
      if(a.busy){
        assert(++busy<150,JSON.stringify(a));
        if(busy===40)await s.shot("busy");
        if(zone===2&&a.depth===9)assert.notEqual(a.menu,"multichoice","Unexpected summit battle menu");
        await s.press("z",65);
        continue;
      }
      if(busy){busy=0;await s.wait(240);continue;}
      const key=[a.zone,a.depth,a.k,a.turn].join();
      same=prev===key?same+1:0;prev=key;
      if(a.depth!==last||a.attack||same>3||a.turn%15===0)console.log(JSON.stringify(a));
      if(last!==a.depth){last=a.depth;await s.shot("floor-"+last);}
      assert(!a.blocked&&same<10,JSON.stringify(a));
      const keys=[["Down"],["Down","Right"],["Right"],["Up","Right"],["Up"],["Up","Left"],["Left"],["Down","Left"]][a.d].map(d=>"Arrow"+d);
      if(!a.attack&&a.hp<a.max*0.65&&a.belly>20){
        await s.press(".",85);
      }else if(a.attack){
        await chord(["c",...keys]);
        // Save two Embers for Skarmory on the summit.
        await s.press(a.pp>(zone===2&&a.depth<9?2:0)?"v":"z",65);
        if(++attacks===1)await s.shot("combat");
        if(zone===2&&a.depth===9)await s.shot("boss-"+a.hp);
      }else{
        await chord([...(keys.length===2?["r"]:[]),...keys]);
        steps++;
      }
      await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing||!Game.player.realms.rescue.run,null,{timeout:500}).catch(()=>{});
    }
    throw Error("Route timeout");
  }finally{await s.shot("last");await s.close();}
}
run(Number(process.argv[2]||0)).catch(e=>{console.error(e);process.exitCode=1;});
