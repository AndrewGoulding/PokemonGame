// Square stock uses item IDs. Machine ownership uses the move ID in existing saves.
window.RescueItems=(()=>{
  "use strict";
  const C=RescueCombat,D=RescueItemData,A=RescueAI;
  const legacy={55:"berries",58:"reviverSeeds",74:"joySeeds",200:"escapeOrbs",232:"linkBoxes",124:"usedTMs"};
  const key=id=>legacy[id]||C.key(id);
  const machines=RescueMoves.machines.filter(m=>!m.hm).map(m=>
    C.items.findIndex(v=>v.move===m.id&&v.category===5&&v.name.startsWith("\x87N")&&v.price>0)).filter(id=>id>0);
  const legacyCatalog=[...new Set([...D.general,...D.orbs,74,...C.stock,...machines,124])];
  const lootIDs=RescueLoot.flatMap(t=>Object.values(t.choices).flatMap(rows=>rows.map(([id])=>id)));
  const additional=[...new Set(lootIDs)].filter(id=>id!==105&&!legacyCatalog.includes(id));
  const catalog=[...legacyCatalog,...additional];
  const extras=C.stock.filter(id=>!D.general.includes(id)&&!D.orbs.includes(id)&&id!==70);
  const label=id=>C.items[id].name.replace(/^\x87[NO]/,"");
  const quantity=(s,id)=>machines.includes(id)?s.tms.filter(m=>m===C.items[id].move).length:(s[key(id)]||0)+Number(id===46&&!!s.hasBow&&!s.run?.stash?.bow);
  function receive(s,id){
    if(machines.includes(id))s.tms.push(C.items[id].move);
    else if(id===46&&!s.hasBow)s.hasBow=true;
    else s[key(id)]++;
  }
  // Deterministic daily assortment. Tier sizes are provisional.
  function market(s,pool){
    const tier=s.cleared.includes(17)?2:s.cleared.includes(5)?1:0;
    const n=Math.min(pool.length,Math.ceil(pool.length*(0.70+0.10*tier)));
    const start=(s.marketDay+3*tier)%pool.length;
    return Array.from({length:n},(_,i)=>pool[(start+i)%pool.length]);
  }
  function trade(s,id,sell=false){
    if(s.run||!catalog.includes(id))return false;
    const item=C.items[id],machine=machines.includes(id);
    if(sell){
      if(!quantity(s,id)||!item.sell)return false;
      if(machine)s.tms.splice(s.tms.indexOf(item.move),1);
      else if(id===46&&!s.item46){delete s.hasBow;delete s.bowHolder;}
      else if(!--s[key(id)]&&s.gear===id)delete s.gear;
      s.money+=item.sell;
    }else{
      if(!item.price||s.money<item.price||id===124||id===70)return false;
      receive(s,id);
      s.money-=item.price;
    }
    return true;
  }
  // Choose a vacant walkable tile without overwriting stairs, actors or pickups.
  function destination(p,random=Math.random){
    const f=Rescue.floor,r=p.realms.rescue.run,here=p.location.y*f.width+p.location.x;
    const taken=new Set([here,f.goal,...(r.board?.allies||[]).map(a=>a.k)]);
    const choices=[];
    f.tiles.forEach((t,k)=>{if(t===1&&!taken.has(k)&&!f.objects[k])choices.push(k);});
    if(!choices.length)return;
    const k=choices[Math.floor(random()*choices.length)];
    return {...p.location,x:k%f.width,y:Math.floor(k/f.width)};
  }
  function warpSeed(p,random){
    const s=p.realms.rescue;
    if(!s.run||!s.item71||Rescue.floorRules(s.run)?.warpSeeds===false)return;
    const to=destination(p,random);
    if(to){s.item71--;s.run.belly=Math.min(s.run.maxBelly,s.run.belly+5);}
    return to;
  }
  function trawl(s,f){
    const r=s.run;
    let count=0;
    for(const [tile,kind] of Object.entries(f.objects)){
      if(kind==="Money")s.money+=25;
      else if(kind==="Berry"&&Rescue.itemCount(s)<(Rescue.rules(r.zone)?.items??20))s.berries++;
      else continue;
      delete f.objects[tile];r.taken.push(+tile);count++;
    }
    for(const k of Object.keys(f.loot||{}))if(f.tiles[k]&&RescueFloor.collect(s,f,+k))count++;
    return count;
  }
  function useOrb(p,id){
    const s=p.realms.rescue,r=s.run,f=Rescue.floor;
    if(!r||!s[key(id)]||!C.orbIDs.includes(id)||Rescue.floorRules(r)?.orbs===false)return false;
    if(id===213){
      if(r.openRoom)return false;
      r.openRoom=true;RescueFloor.open(f);Rescue.updateTerrain(s);s.item213--;return true;
    }
    if(![187,189,190,192,193,196,197,198].includes(id))return C.orb(s,id);
    if(id===193){
      if(!r.sticky?.length)return false;
      delete r.sticky;
    }else if(id===192){
      let count=trawl(s,f);
      if(f.shop&&!r.thief){
        for(const tile of Object.keys(f.shop.goods))if(RescueFloor.trade(s,f,+tile,"take"))count++;
        if(r.basket?.length)RescueFloor.steal(p,f);
      }
      if(!count)return false;
    }else{
      const ctx=A.scene(s,f,p.location),{list,hero}=ctx;
      const foes=A.targets(f,list,hero,null,{target:0x30});
      if(id===187){
        for(const actor of A.targets(f,list,hero,null,{target:0x31})){
          actor.fx.speed=Math.min(3,(actor.fx.speed||0)+1);
          actor.fx.speedTurns=6;
        }
      }else if(id===190){
        const [dx,dy]=({up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]})[p.location.facing]||[0,1];
        const target=list.find(v=>v.side&&v.x===hero.x+dx&&v.y===hero.y+dy);
        if(!target)return false;
        const x=f.goal%f.width,y=Math.floor(f.goal/f.width);
        const spot=RescueResidents.directions.map(([a,b])=>({x:x+a,y:y+b})).find(pt=>{
          const k=pt.y*f.width+pt.x;
          return [1,2].includes(f.tiles[k])&&!f.objects[k]&&!list.some(v=>v.x===pt.x&&v.y===pt.y);
        });
        if(!spot)return false;
        Object.assign(target,spot);
        C.inflict(target,"Petrified");
      }else{
        if(!foes.length)return false;
        if(id===198){
          for(const v of foes)v.hp=1;
          r.hp=Math.ceil(r.hp/2);
        }else for(const v of foes)C.inflict(v,({189:"Petrified",196:"Sleep",197:"Confused"})[id]);
      }
      A.store(ctx);
    }
    if(RescueProgress.stats(RescueFriends.leader(s),1).abilities.includes("Truant"))r.fx.truant=1;
    s[key(id)]--;
    return true;
  }
  return {legacyCatalog,additional,receive,market,general:D.general,orbs:D.orbs,extras,machines,catalog,label,key,quantity,trade,destination,warpSeed,useOrb};
})();
