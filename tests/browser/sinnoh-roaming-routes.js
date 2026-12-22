'use strict';
const assert=require('node:assert/strict'),T=require('./lib');
(async()=>{const s=await T.start(p=>{p.party=[Party.create('Mew',80,{moves:['Splash']})];p.flags.pokedex=false;p.flags.sinnoh={dex:true,balls:true,rival203:true,sidequests:{mespritReleased:true,mespritRoaming:true,mespritRecord:Party.create('Mesprit',50)},tracker:{locations:{Mesprit:'ROUTE_203'},lastMap:'Route203'}};p.flags.sinnoh.sidequests.mespritRecord.hp=17;p.flags.sinnoh.sidequests.mespritRecord.status='par';for(const id of Object.keys(PLATINUM_DATA.trainers))p.flags[id]=true;},{map:'Route203',x:20,y:20,facing:'left'},{out:'/tmp/pokemon-sinnoh-roaming-routes',storage:{'pokemon-options':JSON.stringify({textSpeed:2,battleScene:1,battleStyle:1,sound:2,follower:1,calls:1})}}),errors=[];s.page.on('pageerror',e=>errors.push(e.message));try{await s.boot();const result=await s.eval(()=>{
 const p=Game.player,m=WORLD_MAPS.Route203,normal={species:'Bidoof',level:4};
 const grass=Sinnoh.roamerWild(p,normal,m.wild,()=>0);
 const water=Sinnoh.roamerWild(p,normal,m.water,()=>0);
 return [grass.species,water.species,SinnohRoamers.locations(p).length];
});
assert.deepEqual(result,['Bidoof','Bidoof',0]);
await s.eval(()=>Overworld.teleport({map:'JubilifeCity_PokemonCenter_1F',x:19,y:12,facing:'up'}));
await s.press('z');await s.wait(850);await s.shot('tradeback');
assert.deepEqual(errors,[]);
console.log('Legacy roamers leave route encounters unchanged.');
}finally{await s.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
