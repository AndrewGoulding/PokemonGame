'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');global.window=global;global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};for(const[,f]of fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').matchAll(/<script src="([^"]+)"><\/script>/g))if(!f.startsWith('ui/'))vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),{filename:f});
let total=0;for(const r of PLATINUM_DATA.routes.coverage){const m=WORLD_MAPS[r.map];assert(m,r.map);const added=m.people.filter(a=>a.platinumEvent?.bank===r.bank);assert(added.length>=r.addedTrainers);total+=r.addedTrainers;for(const a of added){assert(WORLD_TRAINERS[a.trainer.id]);assert(!World.blockAt(m.name,a.x,a.y).collision);if(a.water)assert(World.isSurfable(m.behavior[a.y*m.width+a.x]),r.map+' swimmer in water');}for(const t of [m.wild,m.water,...Object.values(m.fishing?.rods||{})].filter(Boolean))for(const slot of t.slots){assert(DEX[slot.species],r.map+' '+slot.species);assert(slot.min>=1&&slot.max>=slot.min);}}
for(const r of PLATINUM_DATA.routes.encounters){const m=WORLD_MAPS[r.map];if(m.wild)assert(m.wild.slots.length>=12,r.map+' full Platinum land table');if(m.water)assert.equal(m.water.slots.length,5);for(const rod of Object.values(m.fishing?.rods||{}))assert.equal(rod.slots.length,5);assert(PLATINUM_DATA.source.events[r.bank].encounters);}assert(PLATINUM_DATA.routes.encounters.length>=50);assert.equal(total,80);assert.equal(PLATINUM_DATA.routes.coverage.length,20);const p=Player.create('TEST');global.Game={player:p};const m=WORLD_MAPS.Route211;p.location={map:m.name,x:2,y:15};assert.equal(m.platinumWildZones.length,2);const table={name:'TEST',region:'sinnoh',wild:{rate:20,weights:[100],slots:[{species:'Starly',morning:'Kricketot',night:'Hoothoot',min:10,max:10}]}};
// Day, morning and night species share one pool at every hour.
for (const hour of [6, 13, 22]) {
  p.clockSteps = hour * Player.STEPS_PER_HOUR;
  const picks = [0, 0.5, 0.99].map(roll => World.pickWild(table, () => roll).species);
  assert.deepEqual(picks, ['Starly', 'Kricketot', 'Hoothoot']);
}
const old={...table,region:'kanto'};p.clockSteps=1300;assert.equal(World.pickWild(old,()=>0).species,'Starly');
delete global.Game;console.log('ok: 80 optional-route trainers, swimmers on water, source land/Surf/rod tables, Route 211 zones and pooled Sinnoh encounters');

// The original twelve slots retain their indices. Every local Radar-only
// species gets one additional 2% slot, even on split routes.
const additions = new Set(), areas = new Set();
for (const m of Object.values(PLATINUM_DATA.maps)) {
  // Split routes use their individual zones in the field, not the fallback table.
  for (const zone of m.platinumWildZones || [m]) {
    if (!zone.radarExtras?.length) continue;
    const t=zone.wild;
    const existing=new Set(t.slots.slice(0,12).flatMap(s=>[s.species,s.morning,s.night]));
    const rare=new Set(zone.radarExtras.filter(sp=>sp&&!existing.has(sp)));
    assert.deepEqual(new Set(t.slots.slice(12).map(s=>s.species)),rare,m.name);
    assert.equal(t.slots.length,12+rare.size);
    const weights=t.weights||World.LAND_SLOT_WEIGHTS;
    assert.equal(weights.length,t.slots.length);
    assert.equal(weights.reduce((a,b)=>a+b,0),100);
    assert(weights.every(n=>n>0));
    if (!rare.size) continue;
    const tile=m.behavior.findIndex((_,i)=>{
      if(m.collision[i])return false;
      const x=i%m.width,y=Math.floor(i/m.width);
      p.location={map:m.name,x,y};
      return World.isGrass(World.blockAt(m.name,x,y)) && World.landTable(m,p)===t;
    });
    assert(tile>=0,m.name+" needs accessible grass");
    areas.add(m.name);
    const listed=DexNav.scan(p,false).map(entry=>entry.species);
    const rolls=Array.from({length:100},(_,i)=>World.pickWild({...m,wild:t},()=>(i+.5)/100));
    for (const sp of rare) {
      additions.add(sp);
      assert(listed.includes(sp),m.name+" "+sp);
      assert.equal(rolls.filter(mon=>mon.species===sp).length,2,m.name+' '+sp);
    }
  }
}
assert.equal(additions.size,32);
assert.equal(areas.size,34);
console.log("Verified former Radar encounters on regular land tables");
