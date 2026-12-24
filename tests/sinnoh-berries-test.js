'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');global.window=global;global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};for(const[,f]of fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').matchAll(/<script src="([^"]+)"><\/script>/g))if(!f.startsWith('ui/')||f==='ui/berry-farm.js')vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),{filename:f});
(async()=>{const F=PLATINUM_DATA.completion.berryGrowth,p=Player.create('TEST');assert.equal(Object.keys(F).length,64);assert.deepEqual(PLATINUM_DATA.completion.berryGifts.master.length,26);assert.equal(PLATINUM_DATA.completion.berryGifts.florist.length,5);assert.equal(PLATINUM_DATA.completion.berryGifts.pastoria.length,17);for(const pool of Object.values(PLATINUM_DATA.completion.berryGifts))assert(pool.every(id=>F[id]));
 const e=Party.create('Eevee',30,{moves:['Charm']});e.happiness=255;assert.equal(Evolution.find(e,{trigger:'level',location:'EternaForest_2'}).into,'Leafeon');assert.equal(Evolution.find(e,{trigger:'level',location:'Route217'}).into,'Glaceon');assert.equal(Evolution.find(e,{trigger:'level',location:'PalletTown'}).into,'Sylveon');e.item='everstone';assert.equal(Evolution.find(e,{trigger:'level',location:'EternaForest_2'}),null);for(const name of ['MtCoronet','PlatinumCoronetTunnel','PlatinumCoronetSnowNorth'])for(const[sp,to]of [['Magneton','Magnezone'],['Nosepass','Probopass']])assert.equal(Evolution.find(Party.create(sp,30),{trigger:'level',location:name}).into,to);assert.equal(Evolution.find(Party.create('Magneton',30),{trigger:'item',item:'thunder-stone',location:'PalletTown'}).into,'Magnezone');p.party=[Party.create('Pikachu',40)];assert(SinnohCompletion.effort(p).blocked);p.party[0].evs={hp:252,atk:252,spe:6};assert(SinnohCompletion.effort(p).ribbon);assert(SinnohCompletion.effort(p).done);assert(SinnohCompletion.dailyBerry(p,'master').item);assert(SinnohCompletion.dailyBerry(p,'master').done);
 const spot = id => ({script:'SinnohBerry_Tree_'+id});
 let level=50, xp=0, prompts=0;
 const env={
   player:()=>p, here:()=> 'Route208', farmingLevel:()=>level, refresh(){},
   say:async()=>{}, confirm:async()=>{prompts++;return true;}, jingle:async()=>{},
   chooseBerry:async()=>'cheri-berry', addFarmingXp:async n=>{xp+=n;}
 };
 const farm=BerryFarm.create(env,{key:'sinnohBerries',platinum:true,spotRe:/^SinnohBerry_Tree_(\d+)$/});
 const trees=()=>p.flags.sinnohBerries.trees;
 p.flags.sinnohBerries={platinum:true,soil:{},pail:true,trees:{
   3:{platinum:true,berry:'cheri-berry',stage:2,mulch:'growth-mulch',left:67.5,moisture:40,watered:[true,false,false,false],yield:0},
   4:{platinum:true,berry:'oran-berry',stage:5,yield:7,watered:[true,true,true,true],left:10}
 }};
 farm.step();
 assert.deepEqual(trees()[3],{berry:'cheri-berry',stage:2,left:148,watered:[true,false,false,false],yield:0});
 assert.equal(trees()[4].yield,7);
 assert(!p.flags.sinnohBerries.soil);
 assert.deepEqual(Player.load(JSON.parse(Player.serialize(p))).player.flags.sinnohBerries,p.flags.sinnohBerries);
 p.bag['oran-berry']=999;
 await farm.talk(spot(4));
 assert(trees()[4]);
 assert.equal(Player.itemCount(p,'oran-berry'),999);
 delete p.bag['oran-berry'];
 await farm.talk(spot(4));
 assert(!trees()[4]);
 assert.equal(Player.itemCount(p,'oran-berry'),11);
 p.bag={'cheri-berry':1,'sprayduck':1,'growth-mulch':1};
 xp=prompts=0;
 await farm.talk(spot(1));
 assert.equal(prompts,1);
 assert.equal(farm.rate(),2);
 for(let stage=1;stage<=4;stage++){
   await farm.talk(spot(1));
   await farm.talk(spot(1));
   assert.equal(prompts,stage+1,'only one watering prompt per stage');
   for(let i=0;i<149;i++)farm.step();
   assert.equal(trees()[1].stage,stage);
   farm.step();
   assert.equal(trees()[1].stage,stage+1);
 }
 for(let i=0;i<10000;i++)farm.step();
 assert.equal(trees()[1].yield,3);
 level=100;
 assert.equal(farm.rate(),3);
 await farm.talk(spot(1));
 assert.equal(Player.itemCount(p,'cheri-berry'),6);
 assert.equal(xp,13);
 console.log('ok: Sinnoh farming speed, yield, watering, XP, migration, capacity, gifts and evolution checks');
})().catch(e=>{console.error(e);process.exitCode=1;});
