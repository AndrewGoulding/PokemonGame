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
  const parts={15:121,25:119,35:120};
  const relics=[...Object.values(parts),122],hms=Array.from({length:8},(_,i)=>224+i);
  const additional=[...new Set([...lootIDs,47,48,49,54,118,...hms,...relics])].filter(id=>id!==105&&!legacyCatalog.includes(id));
  const catalog=[...legacyCatalog,...additional];
  const extras=C.stock.filter(id=>!D.general.includes(id)&&!D.orbs.includes(id)&&id!==70);
  const label=id=>C.items[id].name.replace(/^\x87[NO]/,"");
  const hmId=name=>hms.find(id=>label(id)===name);
  const carried=(s,id,team=RescueFriends.party(s))=>RescueBag.amount(s,id)>0||team.some(n=>RescueBag.held(s,n)===id);
  const owned=(s,id)=>quantity(s,id)>0||s.storage[id]>0||Object.values(s.held).includes(id);
  // Old saves kept these items as permanent story milestones. Zero counters
  // in newer saves are meaningful after loss, storage or assembly.
  function migrate(s,raw){
    for(const id of [...hms,...relics]){
      if(raw?.[key(id)]!=null||!s.story.includes(label(id))||owned(s,id))continue;
      if(id>=119&&id<=121&&s.story.includes("Music Box"))continue;
      RescueBag.reward(s,id,1);
    }
  }
  const quantity=(s,id)=>machines.includes(id)?s.tms.filter(m=>m===C.items[id].move).length:(s[key(id)]||0)+Number(id===46&&!!s.hasBow&&!s.run?.stash?.bow);
  // B24E item record +30 selects the action verb at 080F7B18.
  function verb(id){
    const category=C.items[id].category;
    if(category<2)return "Throw";
    if(id===73||id>=77&&id<=81)return "Ingest";
    if(id===104)return "Peel";
    if(category===2||category===3)return "Eat";
    return category===4?"Equip":"Use";
  }
  function consume(s,id,slot){
    if(!RescueBag.amount(s,id))return false;
    if(machines.includes(id))s.tms.splice(s.tms.indexOf(C.items[id].move),1);
    else if(id===46&&!s[key(id)]){delete s.hasBow;delete s.bowHolder;}
    else s[key(id)]--;
    const row=slot||s.bag?.find(v=>v[0]===id&&!v[2])||s.bag?.find(v=>v[0]===id);
    if(row&&!--row[1]){
      s.bag.splice(s.bag.indexOf(row),1);
      if(row[2]&&s.run?.sticky&&!s.bag.some(v=>v[0]===id&&v[2])){
        s.run.sticky=s.run.sticky.filter(i=>i!==id);
        if(!s.run.sticky.length)delete s.run.sticky;
      }
    }
    if(s.run?.setItem===id&&!RescueBag.amount(s,id))delete s.run.setItem;
    return true;
  }
  function receive(s,id,stuck=false){
    if(machines.includes(id))s.tms.push(C.items[id].move);
    else if(id===46&&!s.hasBow)s.hasBow=true;
    else s[key(id)]++;
    RescueBag.record(s,id,stuck);
  }
  // Translate this campaign's story milestones to B24E scenario boundaries.
  function marketTier(s){
    const chapter=s.cleared.includes(17)?18:s.cleared.some(id=>[13,42,15].includes(id))?15:
      s.story.includes("Fugitives")||s.cleared.some(id=>[8,9,11].includes(id))?11:0;
    return RescueSquare.thresholds.filter(t=>chapter>=t).length;
  }
  const nextSeed=seed=>(Math.imul(1566083941,seed)+1)>>>0;
  function inventory(seed,tier){
    const next=()=>seed=nextSeed(seed);
    function rand(limit){
      next();
      return Math.floor((next()>>>16)*limit/65536);
    }
    function draw(rows){
      const ticket=rand(9999);
      return rows.find(([,w])=>w>=ticket)[0];
    }
    return RescueSquare.tiers[tier].map(({categories,items},shop)=>{
      const list=Array.from({length:shop?4:8},(_,i)=>{
        const id=draw(items[draw(categories)]);
        const [order,min,max]=RescueSquare.itemInfo[id];
        return {id,order,quantity:min?min+rand(max-min):1,slot:i+shop*8};
      });
      return list.sort((a,b)=>a.order-b.order||b.quantity-a.quantity);
    });
  }
  function visitorRoll(s){
    // The two Kecleons use at most 12 slots × 6 draws. Leave the end
    // of the day's 128-draw block for the Square's independent rolls.
    let seed=s.market.seed;
    for(let i=0;i<96;i++)seed=nextSeed(seed);
    return ()=> (seed=nextSeed(seed))/4294967296;
  }
  function refreshMarket(s){
    // Reserve a separate block of draws for each day, independent of
    // purchases and how often either shop was opened before saving.
    let seed=s.market?.seed;
    if(seed==null)seed=crypto.getRandomValues(new Uint32Array(1))[0];
    else for(let i=0;i<128;i++)seed=nextSeed(seed);
    s.market={seed,tier:marketTier(s),sold:0};
  }
  function restoreMarket(s,raw){
    const m=raw?.market;
    if(Number.isInteger(m?.seed)&&Number.isInteger(m.tier)&&m.tier>=0&&m.tier<4)
      s.market={seed:m.seed>>>0,tier:m.tier,sold:m.sold&4095};
    else refreshMarket(s);
  }
  function market(s,shop=0){
    const m=s.market;
    return inventory(m.seed,m.tier)[shop].filter(row=>!(m.sold&(1<<row.slot)));
  }
  function purchase(s,slot,p){
    if(s.run||!Number.isInteger(slot)||slot<0||slot>=12)return false;
    const row=market(s,slot>=8?1:0).find(a=>a.slot===slot);
    if(!row)return false;
    const cost=Barter.buy(p,C.items[row.id].price)*row.quantity;
    if(s.money<cost||!RescueBag.fits(s,row.id,row.quantity))return false;
    for(let i=0;i<row.quantity;i++)receive(s,row.id);
    s.money-=cost;
    s.market.sold|=1<<slot;
    Barter.earn(p,row.quantity,cost);
    return true;
  }
  // B24E IsShoppableItem excludes Poké, the three parts and the Music Box.
  function salePrice([id,qty],p){
    const item=C.items[id];
    return id&&![105,119,120,121,122].includes(id)&&item?.price?Barter.sell(p,item.sell)*qty:0;
  }
  function sellSlots(s,rows,quote,p){
    if(s.run||!rows.length||new Set(rows).size!==rows.length)return false;
    // Validate the entire quote before consuming even one item. Multiple
    // toolbox slots can draw from the same underlying item counter.
    const quantities=new Map(),sales=[];
    let total=0;
    for(const row of rows){
      const [id,qty]=row,price=salePrice(row,p);
      const required=(quantities.get(id)||0)+qty;
      if(!price||!s.bag.includes(row)||required>RescueBag.amount(s,id))return false;
      quantities.set(id,required);
      sales.push([qty,price]);
      total+=price;
    }
    if(total!==quote||s.money+total>RescueBag.maxMoney)return false;
    for(const row of rows.slice()){
      const [id,qty]=row;
      for(let i=0;i<qty;i++)consume(s,id,row);
    }
    RescueBag.credit(s,total);
    for(const [qty,price] of sales)Barter.earn(p,qty,price);
    return true;
  }
  function trade(s,id,sell=false){
    if(s.run||!catalog.includes(id)||relics.includes(id))return false;
    const item=C.items[id];
    if(sell){
      if(!item.sell||!consume(s,id))return false;
      RescueBag.credit(s,item.sell);
    }else{
      if(!item.price||s.money<item.price||id===124||id===70||!RescueBag.fits(s,id))return false;
      receive(s,id);
      s.money-=item.price;
    }
    return true;
  }
  // Choose a vacant walkable tile without overwriting stairs, actors or pickups.
  function destination(p,random=RescueRng.stream(p.realms.rescue.run)){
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
    if(to){consume(s,71);s.run.belly=Math.min(s.run.maxBelly,s.run.belly+5);}
    return to;
  }
  function trawl(s,f,sourceTile){
    const r=s.run;
    let count=0;
    for(const [tile,kind] of Object.entries(f.objects)){
      if(kind==="Money")RescueBag.credit(s,25);
      else if(kind==="Berry"&&RescueBag.fits(s,55))receive(s,55);
      else continue;
      delete f.objects[tile];r.taken.push(+tile);count++;
    }
    for(const k of Object.keys(f.loot||{}))if(+k!==sourceTile&&f.tiles[k]&&RescueFloor.collect(s,f,+k))count++;
    return count;
  }
  // Apply first, then spend exactly the selected copy. A failed effect
  // must leave all three sources intact, even when the toolbox is full.
  function useOrb(p,id,source={}){
    const s=p.realms.rescue,r=s.run,f=Rescue.floor,B=RescueBag;
    if(!r||!catalog.includes(id)||C.items[id].category!==9||Rescue.floorRules(r)?.orbs===false)return false;
    const {owner,slot,ground}=source,k=ground?p.location.y*f.width+p.location.x:undefined;
    if(ground){
      if(RescueFloor.ground(f,k)!==id||f.sticky?.includes(k))return false;
    }else if(owner){
      if(owner!==RescueFriends.leader(s)||B.active(s,owner)!==id)return false;
    }else if(!B.amount(s,id)||B.blocked(s,id)||slot&&(!s.bag.includes(slot)||slot[0]!==id||slot[2]))return false;
    if(id===200&&r.basket?.length)return false;
    const result=id===200||orbEffect(p,id,k);
    if(!result)return false;
    if(ground)RescueFloor.consumeOne(r,f,k);
    else if(owner)B.remove(s,owner);
    else consume(s,id,slot);
    return id===200?Rescue.finishEarly(s):result;
  }
  function orbEffect(p,id,sourceTile){
    const s=p.realms.rescue,r=s.run,f=Rescue.floor;
    if(additional.includes(id))return RescueEffects.orb(p,id);
    if(id===213){
      if(r.openRoom)return false;
      r.openRoom=true;RescueFloor.open(f);Rescue.updateTerrain(s);return true;
    }
    if(![187,189,190,192,193,196,197,198].includes(id))return C.orbEffect(s,id);
    if(id===193){
      if(!r.sticky?.length&&!r.stickyHeld?.length)return false;
      RescueBag.clean(s);
    }else if(id===192){
      let count=trawl(s,f,sourceTile);
      if(f.shop&&!r.thief){
        const before=count;
        for(const tile of Object.keys(f.shop.goods))if(RescueFloor.trade(s,f,+tile,"take"))count++;
        if(count>before)RescueFloor.steal(p,f);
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
        const [dx,dy]=RescueResidents.directions[RescueActions.aim(s,p.location)];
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
    return true;
  }
  return {parts,hms,hmId,relics,carried,owned,migrate,verb,legacyCatalog,additional,consume,receive,inventory,visitorRoll,marketTier,market,restoreMarket,refreshMarket,purchase,general:D.general,orbs:D.orbs,extras,machines,catalog,label,key,quantity,salePrice,sellSlots,trade,destination,warpSeed,useOrb};
})();
