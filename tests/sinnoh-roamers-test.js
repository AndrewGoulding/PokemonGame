'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');global.window=global;global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};for(const[,f]of fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').matchAll(/<script src="([^"]+)"><\/script>/g))if(!f.startsWith('ui/'))vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),{filename:f});
const p=Player.create('TEST');
p.location={map:'Route203',x:20,y:20};
p.flags.sinnoh={sidequests:{mespritReleased:true,mespritRoaming:true},
 legends:{roamers:{Cresselia:{released:true,active:true}}},tracker:{locations:{Cresselia:'ROUTE_203',Mesprit:'ROUTE_203'}}};
const normal={species:'Bidoof',level:4};
assert.equal(Sinnoh.roamerWild(p,normal,WORLD_MAPS.Route203.wild,()=>0),normal);
assert.deepEqual(SinnohRoamers.locations(p),[]);
assert(!Sinnoh.isRoamer(p,'Mesprit')&&!Sinnoh.isRoamer(p,'Cresselia'));
assert(SinnohLegends.state(p).lunarWingReady);
assert(!SinnohLegends.encounter(p,'Cresselia').caught);
const old=Player.create('TEST');
old.flags.sinnoh={legends:{roamers:{Cresselia:{released:true,caught:true}}}};
assert(SinnohLegends.encounter(old,'Cresselia').caught);
// Other regions still use the battle engine's fleeing AI.
function fight(species,move,level=100,ability){const own=Party.create(species,level,{moves:[move],ivs:31});if(ability)own.ability=ability;const b=new Battle({wild:true,roamer:true,seed:2,p1:{name:'TEST',team:[Party.toBattleSet(own)]},p2:{name:'Wild',team:[{species:'Mesprit',level:50,moves:['Confusion'],ivs:{spe:0}}]}});b.start();return b;}
let b=fight('Mew','Splash');assert.equal(b.getRequest('p2').active.canRun,true);assert.deepEqual(OpponentAI.choose(b,'p2'),{type:'run'});b.choose('p1',{type:'move',move:0});b.choose('p2',OpponentAI.choose(b,'p2'));assert(b.ended&&b.escaped);assert(b.events.some(e=>e[0]==='-run'&&e[1].startsWith('p2')));
b=fight('Mew','Mean Look');b.choose('p1',{type:'move',move:0});b.choose('p2',OpponentAI.choose(b,'p2'));assert(!b.ended,'faster Mean Look prevents flee at execution');assert.equal(b.getRequest('p2').active.canRun,false);assert.equal(OpponentAI.choose(b,'p2').type,'move');
b=fight('Wobbuffet','Splash',100,'Shadow Tag');assert.equal(b.getRequest('p2').active.canRun,false);assert.equal(OpponentAI.choose(b,'p2').type,'move');
b=fight('Magikarp','Splash',1);b.choose('p1',{type:'move',move:0});b.choose('p2',OpponentAI.choose(b,'p2'));assert(b.ended&&b.escaped);assert(!b.events.some(e=>e[0]==='move'&&e[1].startsWith('p1')),'faster roamer leaves before slower move');
b=fight('Mew','Splash');b.choose('p1',{type:'ball',ball:'master-ball'});b.choose('p2',OpponentAI.choose(b,'p2'));assert(b.caught);assert(!b.escaped,'Ball action precedes fleeing');
console.log('ok: legacy Sinnoh saves and general roaming battle AI');
