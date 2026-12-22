"use strict";
const assert=require('node:assert/strict'),T=require('./lib');
(async()=>{
 const s=await T.start(p=>{
   p.party=[Party.create('Yveltal',100,{moves:['Dark Pulse'],ivs:31,nature:'Modest'})];
   p.flags.sinnohLeagueClear=true;
   p.flags.sinnoh={dex:true,balls:true,trioFreed:true,giratinaResolved:true,
     sidequests:{mespritRoaming:true,mespritReleased:true},
     legends:{nightmare:true,nationalDex:true}};
 },{map:'Route203',x:12,y:20},{out:'/tmp/fixed-sinnoh',storage:{'pokemon-options':JSON.stringify({textSpeed:2,battleScene:1,battleStyle:1,sound:2,calls:1,follower:1})}});
 const errors=[],missing=new Set();s.page.on('pageerror',e=>errors.push(e.message));s.page.on('response',r=>{if(r.status()>=400)missing.add(new URL(r.url()).pathname);});
 async function go(map,x,y,facing='up'){await s.page.waitForFunction(()=>Overworld.idle());await s.eval(to=>Overworld.teleport(to),{map,x,y,facing});await s.wait(300);}
 async function actor(map,script){const to=await s.eval(({map,script})=>{const m=WORLD_MAPS[map],a=m.people.find(a=>a.script===script);if(!a)throw Error(script);for(const[dx,dy,facing]of [[0,1,'up'],[-1,0,'right'],[1,0,'left'],[0,-1,'down']]){const x=a.x+dx,y=a.y+dy;if(!World.blockAt(map,x,y).collision&&!m.people.some(b=>b.x===x&&b.y===y))return{map,x,y,facing};}throw Error('No approach '+script);},{map,script});await go(to.map,to.x,to.y,to.facing);}
 async function finish(fn,label,limit=500){for(let i=0;i<limit;i++){await s.press('z',90);if(await s.eval(fn)&&await s.eval(()=>Overworld.idle())){console.log('ok: browser '+label);return;}}throw Error(label+' stalled '+JSON.stringify(await s.eval(()=>({at:Game.player.location,state:Sinnoh.quests(Game.player),text:document.body.innerText}))));}
 try {
   await s.boot();
   await actor('PlatinumLakeMesprit','pt:sq-mesprit');
   await finish(()=>Sinnoh.quests(Game.player).mespritDefeated,'Verity Cavern battle',180);
   await actor('PlatinumLegendCresselia','pt:lg-cresselia');
   await finish(()=>SinnohLegends.peek(Game.player).lunarWingReady,'Fullmoon Island battle',180);
   assert(await s.eval(()=>SinnohLegends.peek(Game.player).encounters.Cresselia.defeated));
   assert.deepEqual(errors,[]);
 } catch(e){await s.shot('failure');throw e;}finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
